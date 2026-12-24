import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEmployeeThreadDto } from './dto/create-employee-thread.dto';
import { CreateHrThreadDto } from './dto/create-hr-thread.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { QueryThreadsDto } from './dto/query-threads.dto';
import {
  nextHrInboxCode,
  sanitizeSubject,
  sanitizeMessageBody,
  nextStatusOnEmployeeReply,
  nextStatusOnHrReply,
  summarizeHrInboxThreads,
} from './hr-inbox.rules';

@Injectable()
export class HrInboxService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resuelve el employeeId del usuario conectado. Lanza 403 si no tiene ficha de empleado.
   */
  private async resolveEmployeeId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { employeeId: true },
    });
    if (!user?.employeeId) {
      throw new ForbiddenException('Tu usuario no está vinculado a un empleado.');
    }
    return user.employeeId;
  }

  /**
   * Genera correlativo BZN-0001 de forma segura dentro de la transaccion activa.
   */
  private async generateCodeTx(tx: Prisma.TransactionClient): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(214091)`;
    const last = await tx.hrInboxThread.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { code: true },
    });
    return nextHrInboxCode(last?.code);
  }

  private safeSanitizeSubject(raw: string): string {
    try {
      return sanitizeSubject(raw);
    } catch (e: any) {
      throw new BadRequestException(e?.message || 'Asunto inválido');
    }
  }

  private safeSanitizeBody(raw: string): string {
    try {
      return sanitizeMessageBody(raw);
    } catch (e: any) {
      throw new BadRequestException(e?.message || 'Mensaje inválido');
    }
  }

  // ============================================
  // EMPLEADO (/hr-inbox/me/*) — Scoped por JWT
  // ============================================

  async listForEmployee(userId: string) {
    const employeeId = await this.resolveEmployeeId(userId);
    const threads = await this.prisma.hrInboxThread.findMany({
      where: { employeeId },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            senderType: true,
            body: true,
            createdAt: true,
          },
        },
        _count: { select: { messages: true } },
      },
    });

    return threads.map((t) => ({
      id: t.id,
      code: t.code,
      category: t.category,
      subject: t.subject,
      status: t.status,
      lastMessageAt: t.lastMessageAt,
      employeeUnreadCount: t.employeeUnreadCount,
      closedAt: t.closedAt,
      createdAt: t.createdAt,
      messageCount: t._count.messages,
      lastMessage: t.messages[0] ?? null,
    }));
  }

  async createByEmployee(userId: string, dto: CreateEmployeeThreadDto) {
    const employeeId = await this.resolveEmployeeId(userId);
    const subject = this.safeSanitizeSubject(dto.subject);
    const body = this.safeSanitizeBody(dto.body);
    const category = dto.category ?? 'SUGERENCIA';
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const code = await this.generateCodeTx(tx);
      return tx.hrInboxThread.create({
        data: {
          code,
          employeeId,
          category,
          subject,
          status: 'OPEN',
          lastMessageAt: now,
          hrUnreadCount: 1,
          employeeUnreadCount: 0,
          messages: {
            create: {
              senderType: 'EMPLOYEE',
              senderUserId: userId,
              body,
              createdAt: now,
            },
          },
        },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            include: { senderUser: { select: { id: true, name: true, role: true } } },
          },
        },
      });
    });
  }

  async detailForEmployee(userId: string, threadId: string) {
    const employeeId = await this.resolveEmployeeId(userId);
    const thread = await this.prisma.hrInboxThread.findUnique({
      where: { id: threadId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            senderType: true,
            body: true,
            createdAt: true,
            senderUser: { select: { name: true } },
          },
        },
      },
    });

    if (!thread || thread.employeeId !== employeeId) {
      throw new NotFoundException('Conversación no encontrada.');
    }

    if (thread.employeeUnreadCount > 0) {
      await this.prisma.hrInboxThread.update({
        where: { id: thread.id },
        data: { employeeUnreadCount: 0 },
      });
    }

    return {
      id: thread.id,
      code: thread.code,
      category: thread.category,
      subject: thread.subject,
      status: thread.status,
      lastMessageAt: thread.lastMessageAt,
      employeeUnreadCount: 0,
      closedAt: thread.closedAt,
      createdAt: thread.createdAt,
      messages: thread.messages.map((m) => ({
        id: m.id,
        senderType: m.senderType,
        senderName: m.senderType === 'HR' ? 'Recursos Humanos' : m.senderUser?.name || 'Tú',
        body: m.body,
        createdAt: m.createdAt,
      })),
    };
  }

  async replyByEmployee(userId: string, threadId: string, dto: CreateMessageDto) {
    const employeeId = await this.resolveEmployeeId(userId);
    const body = this.safeSanitizeBody(dto.body);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const thread = await tx.hrInboxThread.findUnique({
        where: { id: threadId },
        select: { id: true, employeeId: true, status: true },
      });
      if (!thread || thread.employeeId !== employeeId) {
        throw new NotFoundException('Conversación no encontrada.');
      }

      const nextStatus = nextStatusOnEmployeeReply(thread.status);
      const message = await tx.hrInboxMessage.create({
        data: {
          threadId: thread.id,
          senderType: 'EMPLOYEE',
          senderUserId: userId,
          body,
          createdAt: now,
        },
      });

      await tx.hrInboxThread.update({
        where: { id: thread.id },
        data: {
          status: nextStatus,
          ...(nextStatus !== 'CLOSED' ? { closedAt: null, closedById: null } : {}),
          lastMessageAt: now,
          hrUnreadCount: { increment: 1 },
          employeeUnreadCount: 0,
        },
      });

      return {
        id: message.id,
        senderType: message.senderType,
        senderName: 'Tú',
        body: message.body,
        createdAt: message.createdAt,
        threadStatus: nextStatus,
      };
    });
  }

  // ============================================
  // RRHH / ADMIN (/hr-inbox/admin/*) — Bloqueado para SUPERVISOR
  // ============================================

  async unreadCountForHr() {
    const count = await this.prisma.hrInboxThread.count({
      where: { hrUnreadCount: { gt: 0 } },
    });
    return { count };
  }

  async listEmployeesForHr() {
    const rows = await this.prisma.employee.findMany({
      where: { isActive: true },
      select: {
        id: true,
        code: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
        position: { select: { name: true } },
        customer: { select: { name: true } },
        user: { select: { id: true } },
      },
      orderBy: { customer: { name: 'asc' } },
    });

    return rows.map((e) => ({
      id: e.id,
      code: e.code,
      name: e.customer?.name || 'Sin nombre',
      departmentId: e.departmentId,
      departmentName: e.department?.name || null,
      positionName: e.position?.name || null,
      hasPortalUser: Boolean(e.user?.id),
    }));
  }

  async listForHr(query: QueryThreadsDto) {
    const allRows = await this.prisma.hrInboxThread.findMany({
      orderBy: { lastMessageAt: 'desc' },
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            departmentId: true,
            department: { select: { id: true, name: true } },
            position: { select: { name: true } },
            customer: { select: { name: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, senderType: true, body: true, createdAt: true },
        },
        _count: { select: { messages: true } },
      },
    });

    const summary = summarizeHrInboxThreads(
      allRows.map((r) => ({ status: r.status, hrUnreadCount: r.hrUnreadCount })),
    );

    const deptMap = new Map<string, { id: string; name: string; count: number }>();
    for (const r of allRows) {
      if (r.employee.department?.id && r.employee.department?.name) {
        const prev = deptMap.get(r.employee.department.id);
        if (prev) prev.count++;
        else {
          deptMap.set(r.employee.department.id, {
            id: r.employee.department.id,
            name: r.employee.department.name,
            count: 1,
          });
        }
      }
    }

    const q = (query.search || '').trim().toLowerCase();
    const unreadOnly = query.unreadOnly === 'true';

    const filtered = allRows.filter((r) => {
      if (query.status && query.status !== 'ALL' && r.status !== query.status) return false;
      if (query.category && query.category !== 'ALL' && r.category !== query.category) return false;
      if (query.departmentId && r.employee.departmentId !== query.departmentId) return false;
      if (unreadOnly && r.hrUnreadCount <= 0) return false;
      if (q) {
        const hay = `${r.code} ${r.subject} ${r.employee.customer?.name || ''} ${r.employee.code || ''} ${r.employee.department?.name || ''} ${r.employee.position?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return {
      summary,
      departments: Array.from(deptMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'es')),
      data: filtered.map((r) => ({
        id: r.id,
        code: r.code,
        category: r.category,
        subject: r.subject,
        status: r.status,
        lastMessageAt: r.lastMessageAt,
        hrUnreadCount: r.hrUnreadCount,
        employeeUnreadCount: r.employeeUnreadCount,
        closedAt: r.closedAt,
        createdAt: r.createdAt,
        messageCount: r._count.messages,
        lastMessage: r.messages[0] ?? null,
        employee: {
          id: r.employee.id,
          code: r.employee.code,
          name: r.employee.customer?.name || 'Sin nombre',
          departmentName: r.employee.department?.name || null,
          positionName: r.employee.position?.name || null,
        },
      })),
    };
  }

  async createByHr(hrUserId: string, dto: CreateHrThreadDto) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: dto.employeeId },
      select: { id: true, isActive: true },
    });
    if (!employee) throw new NotFoundException('Empleado no encontrado.');

    const subject = this.safeSanitizeSubject(dto.subject);
    const body = this.safeSanitizeBody(dto.body);
    const category = dto.category ?? 'CONSULTA';
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const code = await this.generateCodeTx(tx);
      return tx.hrInboxThread.create({
        data: {
          code,
          employeeId: employee.id,
          category,
          subject,
          status: 'OPEN',
          lastMessageAt: now,
          employeeUnreadCount: 1,
          hrUnreadCount: 0,
          messages: {
            create: {
              senderType: 'HR',
              senderUserId: hrUserId,
              body,
              createdAt: now,
            },
          },
        },
        select: { id: true, code: true },
      });
    });
  }

  async detailForHr(threadId: string) {
    const thread = await this.prisma.hrInboxThread.findUnique({
      where: { id: threadId },
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            department: { select: { name: true } },
            position: { select: { name: true } },
            customer: { select: { name: true, phone: true } },
          },
        },
        closedBy: { select: { id: true, name: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            senderType: true,
            body: true,
            createdAt: true,
            senderUser: { select: { id: true, name: true, role: true } },
          },
        },
      },
    });

    if (!thread) throw new NotFoundException('Conversación no encontrada.');

    if (thread.hrUnreadCount > 0) {
      await this.prisma.hrInboxThread.update({
        where: { id: thread.id },
        data: { hrUnreadCount: 0 },
      });
    }

    return {
      id: thread.id,
      code: thread.code,
      category: thread.category,
      subject: thread.subject,
      status: thread.status,
      lastMessageAt: thread.lastMessageAt,
      hrUnreadCount: 0,
      employeeUnreadCount: thread.employeeUnreadCount,
      closedAt: thread.closedAt,
      closedByName: thread.closedBy?.name || null,
      createdAt: thread.createdAt,
      employee: {
        id: thread.employee.id,
        code: thread.employee.code,
        name: thread.employee.customer?.name || 'Sin nombre',
        phone: thread.employee.customer?.phone || null,
        departmentName: thread.employee.department?.name || null,
        positionName: thread.employee.position?.name || null,
      },
      messages: thread.messages.map((m) => ({
        id: m.id,
        senderType: m.senderType,
        senderName: m.senderUser?.name || (m.senderType === 'HR' ? 'RRHH' : 'Empleado'),
        body: m.body,
        createdAt: m.createdAt,
      })),
    };
  }

  async replyByHr(hrUserId: string, threadId: string, dto: CreateMessageDto) {
    const body = this.safeSanitizeBody(dto.body);
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const thread = await tx.hrInboxThread.findUnique({
        where: { id: threadId },
        select: { id: true, status: true },
      });
      if (!thread) throw new NotFoundException('Conversación no encontrada.');

      const nextStatus = nextStatusOnHrReply(thread.status);
      const message = await tx.hrInboxMessage.create({
        data: {
          threadId: thread.id,
          senderType: 'HR',
          senderUserId: hrUserId,
          body,
          createdAt: now,
        },
        include: { senderUser: { select: { name: true } } },
      });

      await tx.hrInboxThread.update({
        where: { id: thread.id },
        data: {
          status: nextStatus,
          closedAt: null,
          closedById: null,
          lastMessageAt: now,
          employeeUnreadCount: { increment: 1 },
          hrUnreadCount: 0,
        },
      });

      return {
        id: message.id,
        senderType: message.senderType,
        senderName: message.senderUser?.name || 'RRHH',
        body: message.body,
        createdAt: message.createdAt,
        threadStatus: nextStatus,
      };
    });
  }

  async updateStatus(hrUserId: string, threadId: string, dto: UpdateStatusDto) {
    const existing = await this.prisma.hrInboxThread.findUnique({
      where: { id: threadId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Conversación no encontrada.');

    const isClosing = dto.status === 'CLOSED';
    return this.prisma.hrInboxThread.update({
      where: { id: threadId },
      data: {
        status: dto.status,
        closedAt: isClosing ? new Date() : null,
        closedById: isClosing ? hrUserId : null,
      },
      select: {
        id: true,
        status: true,
        closedAt: true,
      },
    });
  }
}
