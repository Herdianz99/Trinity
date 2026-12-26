import { IsString, IsNumber, IsOptional, IsEmail, IsBoolean, ValidateIf, IsInt, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateCompanyConfigDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  companyName?: string;

  // Lista blanca de IP/CIDR del local para el IP-lock ("acceso solo en sitio").
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  allowedIps?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  rif?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  bregaGlobalPct?: number;

  // Porcentaje maximo de descuento por pago en divisa que absorbe el Fondo diferencial (0 = apagado, opt-in).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(90)
  divisaDiscountPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  defaultGananciaPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  defaultGananciaMayorPct?: number;

  // Umbral de alerta de utilidad minima detal (%). 0 = desactivada (opt-in por empresa).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minGananciaAlertPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  defaultWarehouseId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  invoicePrefix?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  quotationValidityDays?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  overdueWarningDays?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  ivaRetentionPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  islrRetentionPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isIGTFContributor?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  igtfPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  allowNegativeStock?: boolean;

  // Opt-in: si true, el POS avisa al elegir un cliente sin direccion (patron del telefono).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  requireCustomerAddress?: boolean;

  // Opt-in: boton "Tomar ubicacion" (GPS) en el formulario de cliente del POS.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  customerLocationInPos?: boolean;

  // Opt-in por empresa: permite quitar el IVA a los articulos en el POS (solo cajas no fiscales).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  allowPosExcludeIva?: boolean;

  // Portal de pedidos para clientes (rol CLIENT).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  clientPortalEnabled?: boolean;

  // Campana de WhatsApp (Ventas > Campana WhatsApp). Opt-in por empresa.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  whatsappCampaignEnabled?: boolean;

  // Gasto de autoconsumo al facturar a una empresa del grupo. Opt-in por empresa.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  groupAutoConsumptionExpense?: boolean;

  // No borrar las facturas en espera a medianoche.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  keepPendingInvoices?: boolean;

  // Interruptor del libro mayor de caja (arqueo lee del CashLedgerEntry). Reversa instantánea.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  useCashLedger?: boolean;

  // Opt-in: habilita la pantalla de despacho verificado por escaneo (/dispatch/scan).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  useScanDispatch?: boolean;

  // Opt-in: habilita el Módulo de Almacén (Auditoría 5S + Reporte de daños). Solo aceros/acerosmayor.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  useAlmacenOps?: boolean;

  // Opt-in: habilita el Módulo de Bancos (libro banco + conciliación). Gatea los enganches automáticos.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  bancosEnabled?: boolean;

  // Opt-in por empresa: habilita el módulo de Combos y promociones emparejadas en el POS.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  combosEnabled?: boolean;

  // Opt-in por empresa: control de recepcion de compras y rendimiento SLA (Almacen <-> Compras).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  purchaseReceptionEnabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  warehouseCertSlaHours?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  purchaseEntrySlaHours?: number;

  // Opt-in por empresa: presupuesto mensual de gastos basado en ventas netas y ganancia del mes anterior.
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  expenseBudgetEnabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  expenseBudgetGrowthPct?: number;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  defaultCustomerId?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  logo?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  stampImage?: string | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  retentionProvidencia?: string;

  // Proximo correlativo (consecutivo) del comprobante de retencion. Permite continuar la
  // numeracion del sistema anterior. El numero final es YYYYMM + este consecutivo (8 digitos).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  retentionNextNumber?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  islrRetentionNextNumber?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  unidadTributaria?: number;

  // Traslados entre empresas socias: si false, no se generan CxC/CxP (solo se mueve mercancia).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  partnerTransferCreatesAccounts?: boolean;

  // Cliente al que se le genera la CxC (empresa que envia). null = caer al socio por nombre.
  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  partnerTransferCustomerId?: string | null;

  // Proveedor al que se le genera la CxP (empresa que recibe). null = caer al socio por nombre.
  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  partnerTransferSupplierId?: string | null;
}
