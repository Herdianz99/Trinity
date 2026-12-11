import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SpacesService } from '../product-images/spaces.service';
import { StoreExportService } from '../store-export/store-export.service';
import { dataUriToBuffer, processBannerImage } from '../product-images/image-processing';
import { CreateBannerDto } from './dto/create-banner.dto';
import { UpdateBannerDto } from './dto/update-banner.dto';
import { UpdateStorePaymentDto } from './dto/update-store-payment.dto';

@Injectable()
export class StoreCustomizationService {
  constructor(
    private prisma: PrismaService,
    private spaces: SpacesService,
    private storeExport: StoreExportService,
  ) {}

  /** Datos de Pago Movil que muestra el checkout de la tienda. */
  async getPayment() {
    const cfg = await this.prisma.companyConfig.findUnique({
      where: { id: 'singleton' },
      select: { storePagoMovilBank: true, storePagoMovilRif: true, storePagoMovilPhone: true },
    });
    return {
      pagoMovilBank: cfg?.storePagoMovilBank ?? '',
      pagoMovilRif: cfg?.storePagoMovilRif ?? '',
      pagoMovilPhone: cfg?.storePagoMovilPhone ?? '',
    };
  }

  async updatePayment(dto: UpdateStorePaymentDto) {
    const clean = (v?: string) => (v === undefined ? undefined : v.trim() || null);
    const data = {
      storePagoMovilBank: clean(dto.pagoMovilBank),
      storePagoMovilRif: clean(dto.pagoMovilRif),
      storePagoMovilPhone: clean(dto.pagoMovilPhone),
    };
    await this.prisma.companyConfig.upsert({
      where: { id: 'singleton' },
      update: data,
      create: { id: 'singleton', ...data },
    });
    this.storeExport.scheduleExport();
    return this.getPayment();
  }

  /** Lista todos los banners (hero + promo), ordenados para la UI de administración. */
  async findAll() {
    const banners = await this.prisma.storeBanner.findMany({
      orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return banners.map((b) => this.withUrl(b));
  }

  async findOne(id: string) {
    const banner = await this.prisma.storeBanner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundException('Banner no encontrado');
    return this.withUrl(banner);
  }

  async create(dto: CreateBannerDto) {
    const imageOnly = dto.imageOnly ?? false;
    const title = (dto.title ?? '').trim();
    if (!imageOnly && !title) {
      throw new BadRequestException('El título es obligatorio (o activa el modo "Solo imagen").');
    }
    const cleanOpt = (v?: string) => (v === undefined ? undefined : v.trim() || null);
    const banner = await this.prisma.storeBanner.create({
      data: {
        ...dto,
        imageOnly,
        title,
        subtitle: cleanOpt(dto.subtitle),
        tag: cleanOpt(dto.tag),
        linkUrl: cleanOpt(dto.linkUrl),
        linkLabel: cleanOpt(dto.linkLabel),
      },
    });
    this.storeExport.scheduleExport();
    return this.withUrl(banner);
  }

  async update(id: string, dto: UpdateBannerDto) {
    const existing = await this.findOne(id);
    const nextImageOnly = dto.imageOnly !== undefined ? dto.imageOnly : existing.imageOnly;
    const nextTitle = dto.title !== undefined ? dto.title.trim() : existing.title;
    if (!nextImageOnly && !nextTitle) {
      throw new BadRequestException('El título es obligatorio (o activa el modo "Solo imagen").');
    }
    const cleanOpt = (v?: string) => (v === undefined ? undefined : v.trim() || null);
    const banner = await this.prisma.storeBanner.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.title !== undefined ? { title: nextTitle } : {}),
        subtitle: cleanOpt(dto.subtitle),
        tag: cleanOpt(dto.tag),
        linkUrl: cleanOpt(dto.linkUrl),
        linkLabel: cleanOpt(dto.linkLabel),
      },
    });
    this.storeExport.scheduleExport();
    return this.withUrl(banner);
  }

  async remove(id: string) {
    const banner = await this.prisma.storeBanner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundException('Banner no encontrado');
    await this.prisma.storeBanner.delete({ where: { id } });
    if (banner.imageKey) await this.spaces.delete(banner.imageKey).catch(() => undefined);
    this.storeExport.scheduleExport();
    return { message: 'Banner eliminado' };
  }

  /** Sube (o reemplaza) la imagen de fondo del banner. */
  async uploadImage(id: string, dataUri: string) {
    const banner = await this.prisma.storeBanner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundException('Banner no encontrado');

    const raw = dataUriToBuffer(dataUri);
    const { image } = await processBannerImage(raw);

    const stamp = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 8);
    const prefix = (process.env.STORE_SNAPSHOT_PREFIX || 'store').replace(/\/+$/, '');
    const key = `${prefix}/banners/${id}/${stamp}-${rand}.webp`;
    await this.spaces.uploadPublic(key, image, 'image/webp');

    const oldKey = banner.imageKey;
    const updated = await this.prisma.storeBanner.update({
      where: { id },
      data: { imageKey: key },
    });
    // Borra la imagen anterior (si la había) sin bloquear la respuesta.
    if (oldKey && oldKey !== key) await this.spaces.delete(oldKey).catch(() => undefined);

    this.storeExport.scheduleExport();
    return this.withUrl(updated);
  }

  /** Resuelve la key de Spaces a URL de CDN para que la UI muestre la imagen. */
  private withUrl<T extends { imageKey: string | null }>(banner: T): T & { imageUrl: string | null } {
    return { ...banner, imageUrl: banner.imageKey ? this.spaces.cdnUrl(banner.imageKey) : null };
  }
}
