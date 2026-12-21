export type ReceptionStatus =
  | 'IN_REVIEW'
  | 'CERTIFIED_OK'
  | 'CERTIFIED_ISSUE'
  | 'ENTERED'
  | 'CANCELLED';

export type ClaimStatus = 'NONE' | 'OPEN' | 'RESOLVED';
export type SlaStatus = 'OK' | 'WARNING' | 'CRITICAL' | 'OVERDUE';

export interface ReceptionPhoto {
  id: string;
  kind: 'INVOICE' | 'ISSUE';
  mimeType: string;
  bytes: number;
  thumbUrl: string;
  fullUrl: string;
  createdAt: string;
  uploadedBy?: { id: string; name: string } | null;
}

export interface ReceptionMetrics {
  warehouseHours: number;
  warehouseSlaStatus: SlaStatus;
  warehouseMetSla: boolean;
  purchaseHours: number | null;
  purchaseSlaStatus: SlaStatus | null;
  purchaseMetSla: boolean | null;
  totalHours: number | null;
  remainingHours: number | null;
}

export interface PurchaseReception {
  id: string;
  number: string;
  status: ReceptionStatus;
  supplierId: string;
  supplier: { id: string; name: string; rif?: string | null };
  supplierInvoiceNumber: string | null;
  packagesCount: number | null;
  arrivalNotes: string | null;
  arrivedAt: string;
  receivedBy: { id: string; name: string };
  certifiedAt: string | null;
  certifiedBy: { id: string; name: string } | null;
  issueTypes: string[];
  issueNotes: string | null;
  claimStatus: ClaimStatus;
  claimResolvedAt: string | null;
  claimResolvedBy: { id: string; name: string } | null;
  claimResolutionNote: string | null;
  purchaseOrderId: string | null;
  purchaseOrder: {
    id: string;
    number: string;
    status: string;
    supplierInvoiceNumber: string | null;
    totalUsd: number;
    processedAt: string | null;
  } | null;
  enteredAt: string | null;
  enteredBy: { id: string; name: string } | null;
  cancelledAt: string | null;
  cancelledBy: { id: string; name: string } | null;
  cancelReason: string | null;
  photos: ReceptionPhoto[];
  metrics: ReceptionMetrics;
  supplierLeadDays?: number | null;
}

export interface SupplierOption {
  id: string;
  name: string;
  rif?: string | null;
}

export const ISSUE_TYPE_OPTIONS = [
  { key: 'FALTANTE', label: 'Faltante' },
  { key: 'DANADO', label: 'Dañado / Roto' },
  { key: 'SOBRANTE', label: 'Sobrante' },
  { key: 'TROCADO', label: 'Artículo trocado' },
  { key: 'OTRO', label: 'Otro' },
] as const;

export const ISSUE_TYPE_LABELS: Record<string, string> = {
  FALTANTE: 'Faltante',
  DANADO: 'Dañado',
  SOBRANTE: 'Sobrante',
  TROCADO: 'Trocado',
  OTRO: 'Otro',
};

export const STATUS_META: Record<
  ReceptionStatus,
  { label: string; badgeClass: string }
> = {
  IN_REVIEW: {
    label: 'En revisión',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  CERTIFIED_OK: {
    label: 'Certificada OK',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  CERTIFIED_ISSUE: {
    label: 'Con novedad',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  ENTERED: {
    label: 'Ingresada',
    badgeClass: 'bg-green-500/15 text-green-300 border-green-500/30',
  },
  CANCELLED: {
    label: 'Anulada',
    badgeClass: 'bg-slate-700/60 text-slate-400 border-slate-600/50',
  },
};

export const SLA_STYLE: Record<SlaStatus, string> = {
  OK: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  WARNING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CRITICAL: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  OVERDUE: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export function formatHours(h: number | null | undefined): string {
  if (h === null || h === undefined) return '—';
  return `${h.toFixed(1)}h`;
}

export function formatRemaining(remainingHours: number | null): string {
  if (remainingHours === null) return '—';
  if (remainingHours < 0) return `Vencida +${Math.abs(remainingHours).toFixed(1)}h`;
  return `Quedan ${remainingHours.toFixed(1)}h`;
}

export function formatDateTimeCaracas(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function localYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function fileToCompressedDataUri(file: File): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'application/pdf' || !file.type.startsWith('image/')) {
    return raw;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxSide = 1800;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(raw);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(raw);
    img.src = raw;
  });
}
