'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ShoppingCart,
  Loader2,
  CheckCircle,
  Ban,
  ExternalLink,
  X,
  BookOpen,
  Shield,
  Calendar,
  Pencil,
  MoreHorizontal,
  Printer,
  FileX2,
  Trash2,
  Paperclip,
  Upload,
  ImageIcon,
  FileText,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ImageZoomLightbox } from '@/components/image-zoom-lightbox';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Supplier {
  id: string;
  name: string;
  rif: string | null;
  isRetentionAgent: boolean;
}

interface Product {
  id: string;
  code: string;
  name: string;
  costUsd: number;
  priceDetal: number;
  priceMayor: number;
  isService: boolean;
  gananciaPct: number;
  gananciaMayorPct: number;
  ivaType: string;
  bregaApplies: boolean;
}

interface PurchaseItem {
  id: string;
  productId: string;
  product: Product;
  quantity: number;
  costUsd: number;
  costBs: number;
  discountPct: number;
  discountUsd: number;
  discountBs: number;
  netCostUsd: number;
  netCostBs: number;
  landedCostUsd: number;
  landedCostBs: number;
  totalUsd: number;
  totalBs: number;
  receivedQty: number;
}

interface PurchaseBill {
  id: string;
  number: string;
  purchaseNumber: number;
  status: 'PENDING' | 'PROCESSED' | 'CANCELLED';
  returnStatus?: 'NONE' | 'PARTIAL' | 'TOTAL';
  supplierId: string;
  supplier: Supplier;
  responsibleId: string | null;
  responsible: { id: string; name: string } | null;
  warehouseId: string | null;
  warehouse: { id: string; name: string } | null;
  invoiceDate: string | null;
  receivedDate: string | null;
  processedAt: string | null;
  currency: string;
  exchangeRate: number;
  isFiscal: boolean;
  serie?: { id: string; name: string; prefix: string; isFiscal: boolean } | null;
  isCredit: boolean;
  creditDays: number;
  supplierSerialNumber: string | null;
  supplierControlNumber: string | null;
  supplierInvoiceNumber: string | null;
  discountGlobalPct: number;
  discountGlobalUsd: number;
  discountGlobalBs: number;
  subtotalUsd: number;
  subtotalBs: number;
  exemptAmountUsd: number;
  exemptAmountBs: number;
  taxableBaseUsd: number;
  taxableBaseBs: number;
  totalIvaUsd: number;
  totalIvaBs: number;
  surchargeUsd: number;
  surchargeDistribution: string;
  totalSurchargeUsd: number;
  totalSurchargeBs: number;
  totalUsd: number;
  totalBs: number;
  totalWithSurchargeUsd: number;
  islrRetentionPct: number | null;
  islrRetentionUsd: number | null;
  islrRetentionBs: number | null;
  retentionVoucherNumber: string | null;
  notes: string | null;
  items: PurchaseItem[];
  retentionVoucherLines: {
    id: string;
    retentionAmountUsd: number;
    retentionAmountBs: number;
    retentionPct: number;
    retentionVoucher: RetentionVoucherInfo;
  }[];
  reception?: {
    id: string;
    number: string;
    status: string;
    arrivedAt: string;
    certifiedAt: string | null;
    enteredAt: string | null;
    issueTypes: string[];
    issueNotes: string | null;
    claimStatus: string;
    claimResolutionNote: string | null;
    receivedBy: { id: string; name: string } | null;
    certifiedBy: { id: string; name: string } | null;
    photos: { id: string; kind: string; mimeType: string; thumbUrl: string; fullUrl: string }[];
  } | null;
  createdAt: string;
}

interface SuggestedPrice {
  productId: string;
  productCode: string;
  productName: string;
  currentCostUsd: number;
  newCostUsd: number;
  currentGananciaPct: number;
  currentGananciaMayorPct: number;
  currentPriceDetal: number;
  suggestedPriceDetal: number;
  currentPriceMayor: number;
  suggestedPriceMayor: number;
  bregaPct: number;
  ivaMultiplier: number;
  ivaType: string;
}

interface Payable {
  id: string;
  amountUsd: number;
  amountBs: number;
  exchangeRate: number;
  retentionUsd: number;
  retentionBs: number;
  islrRetentionUsd: number;
  islrRetentionBs: number;
  netPayableUsd: number;
  netPayableBs: number;
  balanceUsd: number;
  paidAmountUsd: number;
  dueDate: string | null;
  status: string;
  notes: string | null;
  payments: {
    id: string;
    amountUsd: number;
    amountBs: number;
    method: { id: string; name: string } | null;
    reference: string | null;
    createdAt: string;
  }[];
}

interface CreditDebitNote {
  id: string;
  number: string;
  type: string;
  totalUsd: number;
  status: string;
  createdAt: string;
}

interface PaymentMethodOption {
  id: string;
  name: string;
  isDivisa: boolean;
  children?: PaymentMethodOption[];
}

interface PaymentLine {
  methodId: string;
  methodName: string;
  amountUsd: number;
  amountBs: number;
  reference: string;
}

interface RetentionVoucherInfo {
  id: string;
  number: string;
  status: 'PENDING' | 'ISSUED' | 'CANCELLED';
  issueDate: string | null;
  retentionPct: number;
  retentionAmountUsd: number;
  retentionAmountBs: number;
  exchangeRate: number;
  notes: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const IVA_LABELS: Record<string, string> = {
  EXEMPT: '0%',
  REDUCED: '8%',
  GENERAL: '16%',
  SPECIAL: '31%',
};

const STATUS_BADGES: Record<string, string> = {
  PENDING: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  PROCESSED: 'text-green-400 border-green-500/30 bg-green-500/10',
  CANCELLED: 'text-red-400 border-red-500/30 bg-red-500/10',
  PARTIAL_RETURN: 'text-orange-400 border-orange-500/30 bg-orange-500/10',
  RETURNED: 'text-red-400 border-red-500/30 bg-red-500/10',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PROCESSED: 'Procesada',
  CANCELLED: 'Cancelada',
  PARTIAL_RETURN: 'Dev. Parcial',
  RETURNED: 'Devuelta',
};

const PAYABLE_STATUS_BADGES: Record<string, string> = {
  PENDING: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  PARTIAL: 'text-blue-400 border-blue-500/30 bg-blue-500/10',
  PAID: 'text-green-400 border-green-500/30 bg-green-500/10',
  OVERDUE: 'text-red-400 border-red-500/30 bg-red-500/10',
};

const PAYABLE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PARTIAL: 'Parcial',
  PAID: 'Pagado',
  OVERDUE: 'Vencido',
};

const NOTE_TYPE_LABELS: Record<string, string> = {
  NCV: 'NC Venta',
  NDV: 'ND Venta',
  NCC: 'NC Compra',
  NDC: 'ND Compra',
};

const NOTE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Borrador',
  POSTED: 'Confirmada',
  CANCELLED: 'Anulada',
};

const NOTE_STATUS_COLORS: Record<string, string> = {
  DRAFT: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  POSTED: 'text-green-400 border-green-500/30 bg-green-500/10',
  CANCELLED: 'text-red-400 border-red-500/30 bg-red-500/10',
};

// Una compra procesada con NCC de mercancia confirmadas se muestra como devuelta (parcial o total)
function displayStatus(bill: { status: string; returnStatus?: string }): string {
  if (bill.status === 'PROCESSED' && bill.returnStatus === 'TOTAL') return 'RETURNED';
  if (bill.status === 'PROCESSED' && bill.returnStatus === 'PARTIAL') return 'PARTIAL_RETURN';
  return bill.status;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
}

function fmt(n: number): string {
  return n.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Costos UNITARIOS: hasta 6 decimales (sin ceros de relleno) para articulos de costo muy bajo.
function fmtCost(n: number): string {
  return n.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function PurchaseBillDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  // Main state
  const [bill, setBill] = useState<PurchaseBill | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState('info');

  // Process modal
  const [processModal, setProcessModal] = useState(false);
  const [suggestedPrices, setSuggestedPrices] = useState<SuggestedPrice[]>([]);
  const [priceEdits, setPriceEdits] = useState<Record<string, { gananciaPct: number; gananciaMayorPct: number; priceDetal: number; priceMayor: number }>>({});
  // Texto crudo de los inputs editables (Gan.% y P. Nuevo Detal) mientras el usuario escribe.
  // Necesario para poder teclear el punto decimal: con type=number, "30." se sanitiza a "" y borraba lo escrito.
  const [rawEdits, setRawEdits] = useState<Record<string, { gananciaPct?: string; priceDetal?: string }>>({});
  const [processing, setProcessing] = useState(false);

  // Lazy-loaded tab data
  const [payables, setPayables] = useState<Payable[]>([]);
  const [payablesLoading, setPayablesLoading] = useState(false);
  const [payablesFetched, setPayablesFetched] = useState(false);

  const [notes, setNotes] = useState<CreditDebitNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesFetched, setNotesFetched] = useState(false);

  // Retention voucher actions
  const [issuingRetention, setIssuingRetention] = useState(false);
  const [issueRetentionModal, setIssueRetentionModal] = useState(false);
  const [issueRetentionDate, setIssueRetentionDate] = useState('');

  // Cash payment state
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [paymentLines, setPaymentLines] = useState<PaymentLine[]>([]);

  // ---- Fetch bill ----
  const fetchBill = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/proxy/purchases/${id}`);
      if (!res.ok) throw new Error('Factura de compra no encontrada');
      const data = await res.json();
      setBill(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  // ---- Fetch payables (lazy) ----
  const fetchPayables = useCallback(async () => {
    if (payablesFetched) return;
    setPayablesLoading(true);
    try {
      const res = await fetch(`/api/proxy/payables?purchaseOrderId=${id}`);
      if (res.ok) {
        const data = await res.json();
        const rows = data.data || data;
        setPayables(Array.isArray(rows) ? rows : []);
      }
    } catch { /* ignore */ } finally {
      setPayablesLoading(false);
      setPayablesFetched(true);
    }
  }, [id, payablesFetched]);

  // ---- Fetch credit/debit notes (lazy) ----
  const fetchNotes = useCallback(async () => {
    if (notesFetched) return;
    setNotesLoading(true);
    try {
      const res = await fetch(`/api/proxy/credit-debit-notes?purchaseOrderId=${id}&limit=50`);
      if (res.ok) {
        const data = await res.json();
        setNotes(data.data || []);
      }
    } catch { /* ignore */ } finally {
      setNotesLoading(false);
      setNotesFetched(true);
    }
  }, [id, notesFetched]);

  // ---- Initial load ----
  useEffect(() => {
    fetchBill();
  }, [fetchBill]);

  // ---- Document title ----
  useEffect(() => {
    if (bill) {
      document.title = `${bill.number} - ${bill.supplier.name} | Trinity ERP`;
    }
  }, [bill]);

  // ---- Load payment methods for PENDING cash purchases ----
  useEffect(() => {
    if (!bill || bill.status !== 'PENDING' || bill.isCredit) return;
    (async () => {
      try {
        // 'flat' = metodos seleccionables (los hijos, no el grupo padre), igual que el POS.
        const pmRes = await fetch('/api/proxy/payment-methods/flat');
        if (pmRes.ok) {
          const pmData = await pmRes.json();
          const methods = (Array.isArray(pmData) ? pmData : pmData.data || [])
            .filter((m: PaymentMethodOption) => m.id !== 'pm_saldo_favor');
          setPaymentMethods(methods);
        }
      } catch { /* ignore */ }
      // Initialize with one empty payment line
      setPaymentLines([{ methodId: '', methodName: '', amountUsd: 0, amountBs: 0, reference: '' }]);
    })();
  }, [bill]);

  // ---- Lazy tab loading ----
  useEffect(() => {
    if (activeTab === 'cxp' && bill) fetchPayables();
    if (activeTab === 'notas' && bill) fetchNotes();
  }, [activeTab, bill, fetchPayables, fetchNotes]);

  // ---- Retention voucher (derived from lines) ----
  const retentionLine = bill?.retentionVoucherLines?.find(
    (l) => l.retentionVoucher.status !== 'CANCELLED',
  ) || bill?.retentionVoucherLines?.[0] || null;
  const retentionVoucher = retentionLine?.retentionVoucher || null;

  async function handleIssueRetention() {
    if (!retentionVoucher || !issueRetentionDate) return;
    setIssuingRetention(true);
    try {
      const res = await fetch(`/api/proxy/retention-vouchers/${retentionVoucher.id}/issue`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueDate: issueRetentionDate }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al emitir comprobante');
      }
      setIssueRetentionModal(false);
      setMessage({ type: 'success', text: 'Comprobante de retención emitido correctamente' });
      fetchBill();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setIssuingRetention(false);
    }
  }

  async function handleCancelRetention() {
    if (!retentionVoucher) return;
    if (!confirm('¿Anular este comprobante de retención?')) return;
    try {
      const res = await fetch(`/api/proxy/retention-vouchers/${retentionVoucher.id}/cancel`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al anular comprobante');
      }
      setMessage({ type: 'success', text: 'Comprobante de retención anulado' });
      fetchBill();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  // ---- Process action ----
  async function handleOpenProcess() {
    if (!bill) return;
    // Validate cash payments before opening process modal
    if (!bill.isCredit) {
      const validPayments = paymentLines.filter((l) => l.methodId && l.amountUsd > 0);
      if (validPayments.length === 0) {
        setMessage({ type: 'error', text: 'Agrega al menos un metodo de pago antes de procesar' });
        return;
      }
      const totalPaid = validPayments.reduce((s, l) => s + l.amountUsd, 0);
      if (totalPaid < bill.totalUsd - 0.01) {
        setMessage({
          type: 'error',
          text: `Monto pagado ($${totalPaid.toFixed(2)}) es menor al total ($${bill.totalUsd.toFixed(2)})`,
        });
        return;
      }
    }
    setProcessing(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/proxy/purchases/${id}/suggested-prices`);
      if (res.ok) {
        const prices: SuggestedPrice[] = await res.json();
        setSuggestedPrices(prices);
        const edits: Record<string, { gananciaPct: number; gananciaMayorPct: number; priceDetal: number; priceMayor: number }> = {};
        for (const p of prices) {
          edits[p.productId] = {
            gananciaPct: p.currentGananciaPct,
            gananciaMayorPct: p.currentGananciaMayorPct,
            priceDetal: p.suggestedPriceDetal,
            priceMayor: p.suggestedPriceMayor,
          };
        }
        setPriceEdits(edits);
      } else {
        setSuggestedPrices([]);
        setPriceEdits({});
      }
      setRawEdits({});

      setProcessModal(true);
    } catch {
      setSuggestedPrices([]);
      setPriceEdits({});
      setRawEdits({});
      setProcessModal(true);
    } finally {
      setProcessing(false);
    }
  }

  // Solo digitos y un punto decimal, para poder teclear "30.5" sin que se borre.
  function sanitizeDecimal(s: string): string {
    s = s.replace(/[^0-9.]/g, '');
    const dot = s.indexOf('.');
    if (dot !== -1) {
      s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '');
    }
    return s;
  }

  function editsFor(sp: SuggestedPrice) {
    return (
      priceEdits[sp.productId] || {
        gananciaPct: sp.currentGananciaPct,
        gananciaMayorPct: sp.currentGananciaMayorPct,
        priceDetal: sp.suggestedPriceDetal,
        priceMayor: sp.suggestedPriceMayor,
      }
    );
  }

  // Usuario edita la Ganancia %: recalcula el P. Nuevo Detal (guarda el texto crudo para el punto decimal).
  function handleGananciaInput(productId: string, rawInput: string) {
    const sp = suggestedPrices.find((p) => p.productId === productId);
    if (!sp) return;
    const raw = sanitizeDecimal(rawInput);
    const g = parseFloat(raw) || 0;
    const base = sp.newCostUsd * (1 + sp.bregaPct / 100) * sp.ivaMultiplier;
    const newPrice = Math.round(base * (1 + g / 100) * 100) / 100;
    const prev = editsFor(sp);
    setPriceEdits({ ...priceEdits, [productId]: { ...prev, gananciaPct: g, priceDetal: newPrice } });
    setRawEdits({ ...rawEdits, [productId]: { ...rawEdits[productId], gananciaPct: raw, priceDetal: String(newPrice) } });
  }

  // Usuario edita el P. Nuevo Detal: recalcula la Ganancia % (guarda el texto crudo para el punto decimal).
  function handlePriceInput(productId: string, rawInput: string) {
    const sp = suggestedPrices.find((p) => p.productId === productId);
    if (!sp) return;
    const raw = sanitizeDecimal(rawInput);
    const price = parseFloat(raw) || 0;
    const base = sp.newCostUsd * (1 + sp.bregaPct / 100) * sp.ivaMultiplier;
    const ganancia = base > 0 ? ((price / base) - 1) * 100 : 0;
    const gRounded = Math.round(ganancia * 100) / 100;
    const prev = editsFor(sp);
    setPriceEdits({ ...priceEdits, [productId]: { ...prev, priceDetal: price, gananciaPct: gRounded } });
    setRawEdits({ ...rawEdits, [productId]: { ...rawEdits[productId], priceDetal: raw, gananciaPct: String(gRounded) } });
  }

  // ---- Cash payment helpers ----
  function handlePaymentLineChange(
    index: number,
    field: keyof PaymentLine,
    value: string | number,
  ) {
    setPaymentLines((prev) => {
      const next = [...prev];
      const line = { ...next[index] };
      if (field === 'methodId') {
        line.methodId = value as string;
        line.methodName = paymentMethods.find((m) => m.id === value)?.name || '';
      } else if (field === 'amountUsd') {
        line.amountUsd = value as number;
        line.amountBs = Math.round((value as number) * (bill?.exchangeRate || 1) * 100) / 100;
      } else if (field === 'amountBs') {
        line.amountBs = value as number;
        line.amountUsd = Math.round((value as number) / (bill?.exchangeRate || 1) * 100) / 100;
      } else if (field === 'reference') {
        line.reference = value as string;
      }
      next[index] = line;
      return next;
    });
  }

  function addPaymentLine() {
    setPaymentLines((prev) => [
      ...prev,
      { methodId: '', methodName: '', amountUsd: 0, amountBs: 0, reference: '' },
    ]);
  }

  function removePaymentLine(index: number) {
    setPaymentLines((prev) => prev.filter((_, i) => i !== index));
  }

  function autoFillFirstPaymentLine() {
    if (!bill || paymentLines.length === 0) return;
    const totalUsd = bill.totalUsd;
    const otherLinesTotal = paymentLines.slice(1).reduce((s, l) => s + l.amountUsd, 0);
    const remaining = Math.round((totalUsd - otherLinesTotal) * 100) / 100;
    setPaymentLines((prev) => {
      const next = [...prev];
      next[0] = {
        ...next[0],
        amountUsd: remaining > 0 ? remaining : 0,
        amountBs: Math.round((remaining > 0 ? remaining : 0) * (bill.exchangeRate || 1) * 100) / 100,
      };
      return next;
    });
  }

  async function handleProcessWithPrices() {
    setProcessing(true);
    setMessage(null);
    try {
      const priceUpdates = Object.entries(priceEdits).map(([productId, data]) => ({
        productId,
        gananciaPct: data.gananciaPct,
        gananciaMayorPct: data.gananciaMayorPct,
      }));
      const body: Record<string, unknown> = { priceUpdates };
      if (bill && !bill.isCredit) {
        body.payments = paymentLines
          .filter((l) => l.methodId && l.amountUsd > 0)
          .map((l) => ({
            methodId: l.methodId,
            amountUsd: l.amountUsd,
            amountBs: l.amountBs,
            reference: l.reference || undefined,
          }));
      }
      const res = await fetch(`/api/proxy/purchases/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Error al procesar');
      }
      setProcessModal(false);
      setMessage({ type: 'success', text: 'Factura procesada exitosamente' });
      // Reset lazy-loaded data so it refetches
      setPayablesFetched(false);
      setNotesFetched(false);
      fetchBill();
    } catch (e: any) {
      setMessage({ type: 'error', text: e.message });
    } finally {
      setProcessing(false);
    }
  }

  async function handleProcessWithoutPrices() {
    setProcessing(true);
    setMessage(null);
    try {
      const body: Record<string, unknown> = {};
      if (bill && !bill.isCredit) {
        body.payments = paymentLines
          .filter((l) => l.methodId && l.amountUsd > 0)
          .map((l) => ({
            methodId: l.methodId,
            amountUsd: l.amountUsd,
            amountBs: l.amountBs,
            reference: l.reference || undefined,
          }));
      }
      const res = await fetch(`/api/proxy/purchases/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Error al procesar');
      }
      setProcessModal(false);
      setMessage({ type: 'success', text: 'Factura procesada exitosamente' });
      setPayablesFetched(false);
      setNotesFetched(false);
      fetchBill();
    } catch (e: any) {
      setMessage({ type: 'error', text: e.message });
    } finally {
      setProcessing(false);
    }
  }

  // ---- Delete action ----
  async function handleDelete() {
    if (!confirm('¿Eliminar esta factura de compra? Esta acción no se puede deshacer.')) return;
    try {
      const res = await fetch(`/api/proxy/purchases/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Error al eliminar');
      }
      router.push('/purchases');
    } catch (e: any) {
      setMessage({ type: 'error', text: e.message });
    }
  }

  // ---- Loading / Error states ----
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="animate-spin text-green-500" size={32} />
      </div>
    );
  }

  if (error || !bill) {
    return (
      <div className="text-center py-20">
        <p className="text-red-400 mb-4">{error || 'Factura de compra no encontrada'}</p>
        <button onClick={() => router.push('/purchases')} className="btn-secondary">
          Volver a facturas de compra
        </button>
      </div>
    );
  }

  // ---- Derived computations ----
  const isRetentionAgent = bill.supplier.isRetentionAgent;

  // ---- Render ----
  return (
    <div>
      {/* ═══ Header ═══ */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/purchases')}
            className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
            <ShoppingCart className="text-green-400" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">
              Factura {bill.number}
            </h1>
            <p className="text-slate-400 text-sm">{bill.supplier.name}</p>
          </div>
          <span className={`text-xs px-2.5 py-1 rounded-full border ${STATUS_BADGES[displayStatus(bill)]}`}>
            {STATUS_LABELS[displayStatus(bill)]}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {bill.status === 'PENDING' && (
            <>
              <button
                onClick={() => router.push(`/purchases/${id}/edit`)}
                className="text-sm px-3 py-1.5 rounded-lg border border-blue-500/20 text-blue-400 hover:bg-blue-500/10 transition-colors flex items-center gap-1.5"
              >
                <Pencil size={14} /> Editar
              </button>
              <button
                onClick={handleOpenProcess}
                disabled={processing}
                className="btn-primary text-sm flex items-center gap-1.5"
              >
                {processing ? (
                  <Loader2 className="animate-spin" size={14} />
                ) : (
                  <CheckCircle size={14} />
                )}
                Procesar
              </button>
              <button
                onClick={handleDelete}
                className="text-sm px-3 py-1.5 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-colors flex items-center gap-1.5"
              >
                <Trash2 size={14} /> Eliminar
              </button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="btn-secondary text-sm flex items-center gap-1.5">
                <MoreHorizontal size={16} /> Más acciones
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 text-slate-200 min-w-[220px]">
              <DropdownMenuItem
                onClick={() => window.open(`/api/proxy/purchases/${bill.id}/pdf`, '_blank')}
                className="cursor-pointer text-slate-200 focus:bg-slate-700 focus:text-white gap-2"
              >
                <Printer size={14} /> Imprimir PDF
              </DropdownMenuItem>
              {bill.status === 'PROCESSED' && (
                <DropdownMenuItem
                  onClick={() => router.push('/fiscal/libro-compras')}
                  className="cursor-pointer text-slate-200 focus:bg-slate-700 focus:text-white gap-2"
                >
                  <BookOpen size={14} /> Ver en libro de compras
                </DropdownMenuItem>
              )}
              {bill.status === 'PROCESSED' && bill.isCredit && (
                <>
                  <DropdownMenuItem
                    onClick={() => router.push(`/credit-debit-notes/new?type=NCC&origin=MERCHANDISE&purchaseOrderId=${bill.id}`)}
                    className="cursor-pointer text-orange-300 focus:bg-orange-500/15 focus:text-orange-200 gap-2"
                  >
                    <FileX2 size={14} /> Devolver mercancía
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => router.push(`/credit-debit-notes/new?type=NCC&origin=MANUAL&purchaseOrderId=${bill.id}`)}
                    className="cursor-pointer text-slate-200 focus:bg-slate-700 focus:text-white gap-2"
                  >
                    <FileX2 size={14} /> Nota de crédito (NC Compra)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => router.push(`/credit-debit-notes/new?type=NDC&origin=MANUAL&purchaseOrderId=${bill.id}`)}
                    className="cursor-pointer text-slate-200 focus:bg-slate-700 focus:text-white gap-2"
                  >
                    <FileX2 size={14} /> Nota de débito (ND Compra)
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ═══ Message ═══ */}
      {message && (
        <div
          className={`mb-4 px-4 py-3 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-500/10 text-green-400 border-green-500/20'
              : 'bg-red-500/10 text-red-400 border-red-500/20'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* ═══ Tabs ═══ */}
      <Tabs defaultValue="info" onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="info">Informacion General</TabsTrigger>
          <TabsTrigger value="cxp">Cuenta por pagar</TabsTrigger>
          <TabsTrigger value="notas">Notas Cr/Db</TabsTrigger>
          <TabsTrigger value="archivos">Archivos</TabsTrigger>
        </TabsList>

        {/* ═══════════════════════════════════════════════════════ */}
        {/* TAB 1: Informacion General                              */}
        {/* ═══════════════════════════════════════════════════════ */}
        <TabsContent value="info">
          {/* Info grid */}
          <div className="card p-6 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:[grid-template-columns:1fr_2fr_1fr_1fr] gap-x-6">
              {/* Col 1: Numeros del proveedor (stacked) */}
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">N. Serie proveedor</p>
                  <p className="text-white font-mono">{bill.supplierSerialNumber || '--'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">N. Control fiscal</p>
                  <p className="text-white font-mono">{bill.supplierControlNumber || '--'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">N. Factura proveedor</p>
                  <p className="text-white font-mono">{bill.supplierInvoiceNumber || '--'}</p>
                </div>
              </div>

              {/* Col 2: Proveedor + Almacen + Responsable (stacked) */}
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Proveedor</p>
                  <p className="text-white font-medium">{bill.supplier.name}</p>
                  {bill.supplier.rif && (
                    <p className="text-slate-400 text-xs font-mono">{bill.supplier.rif}</p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Almacen</p>
                  <p className="text-white">{bill.warehouse?.name || '--'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Responsable</p>
                  <p className="text-white">{bill.responsible?.name || '--'}</p>
                </div>
              </div>

              {/* Col 3: Divisa + Fecha factura + Forma de pago (stacked) */}
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Divisa</p>
                  <p className="text-white">{bill.currency || 'USD'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Fecha factura</p>
                  <p className="text-white font-mono">
                    {bill.invoiceDate ? fmtDate(bill.invoiceDate) : '--'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Forma de pago</p>
                  <p className="text-white">
                    {bill.isCredit ? (
                      <span>
                        Credito{' '}
                        <span className="text-blue-400 text-xs font-medium">
                          ({bill.creditDays} dias)
                        </span>
                      </span>
                    ) : (
                      'Contado'
                    )}
                  </p>
                </div>
              </div>

              {/* Col 4: Factor cambiario + Fecha recepcion + Fiscal (stacked) */}
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Factor cambiario</p>
                  <p className="text-white font-mono">{bill.exchangeRate?.toFixed(4)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Fecha recepcion</p>
                  <p className="text-white font-mono">
                    {bill.receivedDate ? fmtDate(bill.receivedDate) : '--'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Serie</p>
                  {bill.serie ? (
                    <div className="flex items-center gap-1.5">
                      <p className="text-white">{bill.serie.name}</p>
                      {bill.serie.isFiscal ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30">Fiscal</span>
                      ) : (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-500/15 text-slate-400 border border-slate-500/30">No Fiscal</span>
                      )}
                    </div>
                  ) : (
                    <p className="text-slate-400">Sin serie</p>
                  )}
                </div>
              </div>
            </div>

            {bill.notes && (
              <div className="mt-5 pt-4 border-t border-slate-700/50">
                <p className="text-xs text-slate-500 uppercase mb-1">Observaciones</p>
                <p className="text-slate-300 text-sm">{bill.notes}</p>
              </div>
            )}

            {bill.reception && (
              <div className="mt-5 pt-4 border-t border-slate-700/50">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Recepción física {bill.reception.number}
                    </span>
                    {bill.reception.claimStatus === 'OPEN' && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        Reclamo abierto ({bill.reception.issueTypes.join(', ')})
                      </span>
                    )}
                    {bill.reception.claimStatus === 'RESOLVED' && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Reclamo resuelto
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push('/purchases/receptions')}
                    className="text-xs text-emerald-400 hover:text-emerald-300 underline"
                  >
                    Ver en Control de recepción
                  </button>
                </div>
                <div className="text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    Llegó: <strong className="text-slate-200">{new Date(bill.reception.arrivedAt).toLocaleString('es-VE')}</strong> ({bill.reception.receivedBy?.name || 'Almacén'})
                  </span>
                  {bill.reception.certifiedAt && (
                    <span>
                      Certificó: <strong className="text-slate-200">{new Date(bill.reception.certifiedAt).toLocaleString('es-VE')}</strong> ({bill.reception.certifiedBy?.name || 'Almacén'})
                    </span>
                  )}
                </div>
                {bill.reception.issueNotes && (
                  <p className="mt-1.5 text-xs text-amber-300">
                    Novedad: {bill.reception.issueNotes}
                  </p>
                )}
                {bill.reception.photos.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {bill.reception.photos.map((p) =>
                      p.mimeType === 'application/pdf' ? (
                        <a
                          key={p.id}
                          href={p.fullUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-rose-300 hover:border-emerald-400"
                        >
                          <FileText size={14} /> PDF recepción
                        </a>
                      ) : (
                        <a
                          key={p.id}
                          href={p.fullUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="h-14 w-14 rounded-lg overflow-hidden border border-slate-700 hover:border-emerald-400"
                          title={p.kind === 'ISSUE' ? 'Foto evidencia novedad' : 'Foto factura física'}
                        >
                          <img src={p.thumbUrl} alt="Foto recepción" className="h-full w-full object-cover" />
                        </a>
                      ),
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Items table */}
          <div className="card overflow-hidden mb-4">
            <div className="px-6 py-3 border-b border-slate-700/50">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Articulos
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700/50 bg-slate-800/30">
                    <th className="text-left px-3 py-3 text-slate-400 font-medium w-20">Ref. Art.</th>
                    <th className="text-left px-3 py-3 text-slate-400 font-medium min-w-[200px]">Articulo</th>
                    <th className="text-right px-3 py-3 text-slate-400 font-medium w-24">Cantidad</th>
                    <th className="text-right px-3 py-3 text-slate-400 font-medium w-28">
                      {bill.currency === 'BS' ? 'Precio Bs' : 'Precio USD'}
                    </th>
                    <th className="text-right px-3 py-3 text-slate-400 font-medium w-20">% Dto.</th>
                    {bill.surchargeUsd > 0 && (
                      <th className="text-right px-3 py-3 text-amber-400 font-medium w-28" title="Costo unitario con el recargo repartido (afecta el precio de venta, no la factura)">
                        Costo c/recargo
                      </th>
                    )}
                    <th className="text-right px-3 py-3 text-slate-400 font-medium w-28">
                      {bill.currency === 'BS' ? 'Importe Bs' : 'Importe USD'}
                    </th>
                    <th className="text-center px-3 py-3 text-slate-400 font-medium w-16">% IVA</th>
                    <th className="text-right px-3 py-3 text-slate-400 font-medium w-28">
                      {bill.currency === 'BS' ? 'Importe USD' : 'Importe Bs'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-700/30">
                      <td className="px-3 py-2.5">
                        <span className="font-mono text-xs text-green-400">
                          {item.product.code}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-white text-sm">{item.product.name}</span>
                          {item.product.isService && (
                            <span className="shrink-0 px-1.5 py-0.5 bg-amber-500/20 text-amber-400 text-[10px] rounded font-bold">
                              SERVICIO
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                        {item.quantity}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                        {bill.currency === 'BS' ? `Bs ${fmtCost(item.costBs)}` : `$${fmtCost(item.costUsd)}`}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-400">
                        {item.discountPct > 0 ? `${item.discountPct}%` : '--'}
                      </td>
                      {bill.surchargeUsd > 0 && (
                        <td className="px-3 py-2.5 text-right font-mono text-amber-400">
                          {item.product.isService
                            ? '--'
                            : bill.currency === 'BS' ? `Bs ${fmtCost(item.landedCostBs)}` : `$${fmtCost(item.landedCostUsd)}`}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right font-mono text-white">
                        {bill.currency === 'BS' ? `Bs ${fmt(item.totalBs)}` : `$${fmt(item.totalUsd)}`}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`text-xs font-mono px-2 py-0.5 rounded-full border ${
                            item.product.ivaType === 'EXEMPT'
                              ? 'text-slate-400 border-slate-600 bg-slate-800'
                              : item.product.ivaType === 'REDUCED'
                              ? 'text-blue-400 border-blue-500/30 bg-blue-500/10'
                              : item.product.ivaType === 'SPECIAL'
                              ? 'text-purple-400 border-purple-500/30 bg-purple-500/10'
                              : 'text-green-400 border-green-500/30 bg-green-500/10'
                          }`}
                        >
                          {IVA_LABELS[item.product.ivaType] || '16%'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-400">
                        {bill.currency === 'BS' ? `$${fmt(item.totalUsd)}` : `Bs ${fmt(item.totalBs)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fiscal totals footer */}
          <div className="card p-6 space-y-4">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Totales Fiscales
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Subtotal {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-white font-mono text-lg">
                  {bill.currency === 'BS' ? `Bs ${fmt(bill.subtotalBs)}` : `$${fmt(bill.subtotalUsd)}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">% Dto. global</p>
                <p className="text-white font-mono">
                  {bill.discountGlobalPct > 0 ? (
                    <span>
                      {bill.discountGlobalPct}%{' '}
                      <span className="text-red-400">
                        -{bill.currency === 'BS' ? `Bs ${fmt(bill.discountGlobalBs)}` : `$${fmt(bill.discountGlobalUsd)}`}
                      </span>
                    </span>
                  ) : (
                    '--'
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Sub-Total c/Dto {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-white font-mono text-lg">
                  {bill.currency === 'BS'
                    ? `Bs ${fmt(bill.subtotalBs - bill.discountGlobalBs)}`
                    : `$${fmt(bill.subtotalUsd - bill.discountGlobalUsd)}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Monto Exento {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-slate-300 font-mono">
                  {bill.currency === 'BS' ? `Bs ${fmt(bill.exemptAmountBs)}` : `$${fmt(bill.exemptAmountUsd)}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Base IVA {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-white font-mono">
                  {bill.currency === 'BS' ? `Bs ${fmt(bill.taxableBaseBs)}` : `$${fmt(bill.taxableBaseUsd)}`}
                </p>
              </div>
            </div>

            <div className="border-t border-slate-700/50 pt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Total IVA {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-amber-400 font-mono">
                  {bill.currency === 'BS' ? `Bs ${fmt(bill.totalIvaBs)}` : `$${fmt(bill.totalIvaUsd)}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Recargo {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-cyan-400 font-mono">
                  {bill.currency === 'BS'
                    ? (bill.totalSurchargeBs > 0 ? `Bs ${fmt(bill.totalSurchargeBs)}` : '--')
                    : (bill.totalSurchargeUsd > 0 ? `$${fmt(bill.totalSurchargeUsd)}` : '--')}
                </p>
                {bill.surchargeUsd > 0 && (
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {bill.surchargeDistribution === 'EQUAL' ? 'Equitativo' : 'Proporcional'} · va al costo, no al total
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Total {bill.currency === 'BS' ? 'Bs' : '$'}
                </p>
                <p className="text-green-400 font-mono text-xl font-bold">
                  {bill.currency === 'BS' ? `Bs ${fmt(bill.totalBs)}` : `$${fmt(bill.totalUsd)}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  Total {bill.currency === 'BS' ? '$' : 'Bs'}
                </p>
                <p className="text-blue-400 font-mono text-lg">
                  {bill.currency === 'BS' ? `$${fmt(bill.totalUsd)}` : `Bs ${fmt(bill.totalBs)}`}
                </p>
              </div>
              <div></div>
            </div>

            {/* Retention Voucher */}
            {retentionVoucher && (
              <div className="border-t border-purple-500/20 pt-4">
                <div className="bg-purple-500/5 border border-purple-500/20 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Shield size={14} className="text-purple-400" />
                      <h4 className="text-xs font-semibold text-purple-400 uppercase tracking-wider">
                        Comprobante de Retención IVA
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      {retentionVoucher.status === 'PENDING' && (
                        <button
                          onClick={() => {
                            setIssueRetentionDate(new Date().toISOString().substring(0, 10));
                            setIssueRetentionModal(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                        >
                          <CheckCircle size={12} />
                          Emitir
                        </button>
                      )}
                      {retentionVoucher.status === 'ISSUED' && (
                        <button
                          onClick={handleCancelRetention}
                          className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-1.5 transition-colors"
                        >
                          <Ban size={12} />
                          Anular
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                    <div>
                      <p className="text-xs text-slate-500 mb-1">N° Comprobante</p>
                      <a href={`/purchases/retentions/${retentionVoucher.id}`}
                        className="text-white font-mono font-bold hover:text-purple-300 transition-colors">
                        {retentionVoucher.number}
                      </a>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Monto retenido $</p>
                      <p className="text-purple-400 font-mono font-bold">
                        -${fmt(retentionLine!.retentionAmountUsd)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Monto retenido Bs</p>
                      <p className="text-purple-400 font-mono">
                        -Bs {fmt(retentionLine!.retentionAmountBs)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Fecha emisión</p>
                      <p className="text-white font-mono text-sm">
                        {retentionVoucher.issueDate
                          ? fmtDate(retentionVoucher.issueDate)
                          : '--'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Estado</p>
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                        retentionVoucher.status === 'ISSUED'
                          ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                          : retentionVoucher.status === 'CANCELLED'
                            ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      }`}>
                        {retentionVoucher.status === 'ISSUED'
                          ? 'Emitido'
                          : retentionVoucher.status === 'CANCELLED'
                            ? 'Anulado'
                            : 'Pendiente'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Cash payment section for PENDING */}
          {bill.status === 'PENDING' && !bill.isCredit && paymentMethods.length > 0 && (
            <div className="card p-6 mt-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
                  Pago de Contado
                </h3>
                <div className="text-sm">
                  <span className="text-slate-400">Total a pagar: </span>
                  <span className="text-green-400 font-mono font-bold">
                    ${fmt(bill.totalUsd)}
                  </span>
                  <span className="text-slate-500 ml-2 font-mono text-xs">
                    Bs {fmt(bill.totalBs)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {paymentLines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_120px_120px_140px_32px] gap-2 items-end">
                    <div>
                      {idx === 0 && (
                        <label className="block text-[10px] text-slate-400 mb-0.5">Metodo</label>
                      )}
                      <select
                        value={line.methodId}
                        onChange={(e) => {
                          handlePaymentLineChange(idx, 'methodId', e.target.value);
                          if (idx === 0 && paymentLines.length === 1 && e.target.value) {
                            autoFillFirstPaymentLine();
                          }
                        }}
                        className="input-field !py-1.5 text-sm"
                      >
                        <option value="">Seleccionar...</option>
                        {paymentMethods.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      {idx === 0 && (
                        <label className="block text-[10px] text-slate-400 mb-0.5">Monto $</label>
                      )}
                      <input
                        type="number"
                        step="0.01"
                        value={line.amountUsd || ''}
                        onChange={(e) => handlePaymentLineChange(idx, 'amountUsd', Number(e.target.value))}
                        className="input-field !py-1.5 text-sm text-right font-mono"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      {idx === 0 && (
                        <label className="block text-[10px] text-slate-400 mb-0.5">Monto Bs</label>
                      )}
                      <input
                        type="number"
                        step="0.01"
                        value={line.amountBs || ''}
                        onChange={(e) => handlePaymentLineChange(idx, 'amountBs', Number(e.target.value))}
                        className="input-field !py-1.5 text-sm text-right font-mono"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      {idx === 0 && (
                        <label className="block text-[10px] text-slate-400 mb-0.5">Referencia</label>
                      )}
                      <input
                        type="text"
                        value={line.reference}
                        onChange={(e) => handlePaymentLineChange(idx, 'reference', e.target.value)}
                        className="input-field !py-1.5 text-sm"
                        placeholder="Ref..."
                      />
                    </div>
                    <div>
                      {idx > 0 ? (
                        <button
                          type="button"
                          onClick={() => removePaymentLine(idx)}
                          className="p-1.5 rounded hover:bg-red-500/20 text-red-400"
                        >
                          <X size={14} />
                        </button>
                      ) : (
                        <div className="w-8" />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between mt-3">
                <button
                  type="button"
                  onClick={addPaymentLine}
                  className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
                >
                  + Agregar metodo
                </button>
                <div className="text-sm">
                  <span className="text-slate-400">Pagado: </span>
                  <span
                    className={`font-mono font-bold ${
                      paymentLines.reduce((s, l) => s + l.amountUsd, 0) >= bill.totalUsd - 0.01
                        ? 'text-green-400'
                        : 'text-red-400'
                    }`}
                  >
                    ${fmt(paymentLines.reduce((s, l) => s + l.amountUsd, 0))}
                  </span>
                </div>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════ */}
        {/* TAB 2: Cuenta por pagar                                */}
        {/* ═══════════════════════════════════════════════════════ */}
        <TabsContent value="cxp">
          <PayableTab
            bill={bill}
            payables={payables}
            loading={payablesLoading}
          />
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════ */}
        {/* TAB 3: Notas Cr/Db                                     */}
        {/* ═══════════════════════════════════════════════════════ */}
        <TabsContent value="notas">
          <NotesTab notes={notes} loading={notesLoading} />
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════ */}
        {/* TAB 4: Archivos (foto/escaneo de la factura del proveedor) */}
        {/* ═══════════════════════════════════════════════════════ */}
        <TabsContent value="archivos">
          <PurchaseAttachmentsTab purchaseId={id} />
        </TabsContent>
      </Tabs>

      {/* ═══ Process Modal ═══ */}
      {processModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 px-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setProcessModal(false)}
          />
          <div className="relative bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[85vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-slate-800 border-b border-slate-700/50 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Procesar Factura {bill.number}
                </h2>
                <p className="text-sm text-slate-400">
                  Revisa y ajusta los precios de venta antes de procesar
                </p>
              </div>
              <button
                onClick={() => setProcessModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {suggestedPrices.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No hay productos (no servicio) para actualizar precios
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700/50">
                        <th className="text-left px-2 py-2 text-slate-400 font-medium text-xs">Codigo</th>
                        <th className="text-left px-2 py-2 text-slate-400 font-medium text-xs">Producto</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs">Costo ant.</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs">P. Actual Detal</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs">Costo nuevo</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs" title="Brecha aplicada al costo (solo si el producto lleva brecha)">Brecha</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs">Gan.% Detal</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs" title="Precio de venta sin IVA">Sin IVA</th>
                        <th className="text-right px-2 py-2 text-slate-400 font-medium text-xs">P. Nuevo Detal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suggestedPrices.map((sp) => {
                        const edits = priceEdits[sp.productId] || {
                          gananciaPct: sp.currentGananciaPct,
                          gananciaMayorPct: sp.currentGananciaMayorPct,
                          priceDetal: sp.suggestedPriceDetal,
                          priceMayor: sp.suggestedPriceMayor,
                        };
                        const costUp = sp.newCostUsd > sp.currentCostUsd;
                        const costDown = sp.newCostUsd < sp.currentCostUsd;
                        return (
                          <tr key={sp.productId} className="border-b border-slate-700/30">
                            <td className="px-2 py-2 font-mono text-green-400 text-xs">
                              {sp.productCode}
                            </td>
                            <td className="px-2 py-2 text-white text-xs">{sp.productName}</td>
                            <td className="px-2 py-2 text-right font-mono text-slate-400 text-xs">
                              ${sp.currentCostUsd.toFixed(2)}
                            </td>
                            <td className="px-2 py-2 text-right font-mono text-slate-400 text-xs">
                              ${sp.currentPriceDetal.toFixed(2)}
                            </td>
                            <td
                              className={`px-2 py-2 text-right font-mono text-xs font-bold ${
                                costUp ? 'text-red-400' : costDown ? 'text-green-400' : 'text-white'
                              }`}
                            >
                              ${sp.newCostUsd.toFixed(2)}
                            </td>
                            {/* Brecha (solo lectura): % aplicado al costo. La formula es
                                Costo x (1+Brecha) x (1+Ganancia) x (1+IVA) */}
                            <td className="px-2 py-2 text-right font-mono text-slate-300 text-xs" title="Brecha aplicada al costo">
                              {sp.bregaPct > 0 ? `${sp.bregaPct}%` : '—'}
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={rawEdits[sp.productId]?.gananciaPct ?? String(edits.gananciaPct)}
                                onChange={(e) => handleGananciaInput(sp.productId, e.target.value)}
                                className="input-field !py-0.5 text-xs w-16 text-right font-mono"
                              />
                            </td>
                            {/* Sin IVA (solo lectura): precio de venta sin el IVA */}
                            <td className="px-2 py-2 text-right font-mono text-slate-300 text-xs" title="Precio de venta sin IVA">
                              ${(sp.ivaMultiplier > 0 ? edits.priceDetal / sp.ivaMultiplier : 0).toFixed(2)}
                            </td>
                            <td className={`px-2 py-2 text-right font-mono text-xs font-bold ${
                              edits.priceDetal > sp.currentPriceDetal ? 'text-red-400' : edits.priceDetal < sp.currentPriceDetal ? 'text-green-400' : 'text-white'
                            }`}>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={rawEdits[sp.productId]?.priceDetal ?? String(edits.priceDetal)}
                                onChange={(e) => handlePriceInput(sp.productId, e.target.value)}
                                className="input-field !py-0.5 text-xs w-20 text-right font-mono"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 mt-4 border-t border-slate-700/50">
                <button
                  type="button"
                  onClick={() => setProcessModal(false)}
                  className="text-sm text-slate-400 hover:text-white transition-colors px-3 py-2"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleProcessWithoutPrices}
                  disabled={processing}
                  className="btn-secondary !py-2.5 text-sm flex items-center gap-2"
                >
                  {processing && <Loader2 className="animate-spin" size={16} />}
                  Procesar sin cambiar precios
                </button>
                <button
                  type="button"
                  onClick={handleProcessWithPrices}
                  disabled={processing}
                  className="btn-primary !py-2.5 text-sm flex items-center gap-2"
                >
                  {processing ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : (
                    <CheckCircle size={16} />
                  )}
                  Procesar con estos precios
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Issue Retention Modal ═══ */}
      {issueRetentionModal && retentionVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIssueRetentionModal(false)} />
          <div className="relative bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Shield size={20} className="text-purple-400" />
              <h3 className="text-lg font-semibold text-slate-100">Emitir Comprobante de Retención</h3>
            </div>

            <div className="bg-slate-900/60 border border-slate-700/50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Comprobante:</span>
                <span className="text-white font-mono font-bold">{retentionVoucher.number}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Monto USD:</span>
                <span className="text-purple-400 font-mono">${fmt(retentionLine?.retentionAmountUsd || 0)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Monto Bs:</span>
                <span className="text-purple-400 font-mono">Bs {fmt(retentionLine?.retentionAmountBs || 0)}</span>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1.5 block">Fecha de emisión *</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 text-slate-500" size={14} />
                <input
                  type="date"
                  value={issueRetentionDate}
                  onChange={e => setIssueRetentionDate(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIssueRetentionModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleIssueRetention}
                disabled={issuingRetention || !issueRetentionDate}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm flex items-center gap-2 disabled:opacity-50"
              >
                {issuingRetention ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle size={16} />}
                Emitir comprobante
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Payable Tab
// ---------------------------------------------------------------------------

function PayableTab({
  bill,
  payables,
  loading,
}: {
  bill: PurchaseBill;
  payables: Payable[];
  loading: boolean;
}) {
  const router = useRouter();

  if (bill.status !== 'PROCESSED') {
    return (
      <div className="card p-12 text-center text-slate-500">
        {bill.status === 'PENDING'
          ? 'La cuenta por pagar se generará al procesar la factura'
          : 'Factura cancelada -- no hay cuenta por pagar'}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-green-500" size={24} />
      </div>
    );
  }

  if (payables.length === 0) {
    return (
      <div className="card p-12 text-center text-slate-500">
        No hay cuenta por pagar vinculada
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {payables.map((p) => (
        <div key={p.id} className="card p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Monto total</p>
              <p className="text-white font-mono font-bold">${fmt(p.amountUsd)}</p>
              <p className="text-slate-400 font-mono text-xs">Bs {fmt(p.amountBs)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Retenciones</p>
              {p.retentionUsd > 0 ? (
                <p className="text-purple-400 font-mono">-${fmt(p.retentionUsd)}</p>
              ) : (
                <p className="text-slate-500 font-mono">--</p>
              )}
              {p.islrRetentionUsd > 0 && (
                <p className="text-orange-400 font-mono text-xs">ISLR -${fmt(p.islrRetentionUsd)}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Neto a pagar</p>
              <p className="text-white font-mono font-bold">${fmt(p.netPayableUsd)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Saldo pendiente</p>
              <p className="text-amber-400 font-mono font-bold">${fmt(p.balanceUsd)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Fecha vencimiento</p>
              <p className="text-white">{p.dueDate ? fmtDate(p.dueDate) : '--'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Estado</p>
              <span className={`text-xs px-2 py-0.5 rounded-full border ${PAYABLE_STATUS_BADGES[p.status] || ''}`}>
                {PAYABLE_STATUS_LABELS[p.status] || p.status}
              </span>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase mb-1">Pagado</p>
              <p className="text-slate-300 font-mono">${fmt(p.paidAmountUsd)}</p>
            </div>
            <div></div>
          </div>

          {/* Payments history */}
          {p.payments && p.payments.length > 0 && (
            <div className="border-t border-slate-700/50 pt-4 mt-2">
              <p className="text-xs text-slate-500 uppercase mb-2">Pagos registrados</p>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700/50">
                    <th className="text-left px-3 py-2 text-slate-400 font-medium text-xs">Fecha</th>
                    <th className="text-right px-3 py-2 text-slate-400 font-medium text-xs">Monto USD</th>
                    <th className="text-right px-3 py-2 text-slate-400 font-medium text-xs">Monto Bs</th>
                    <th className="text-left px-3 py-2 text-slate-400 font-medium text-xs">Metodo</th>
                    <th className="text-left px-3 py-2 text-slate-400 font-medium text-xs">Referencia</th>
                  </tr>
                </thead>
                <tbody>
                  {p.payments.map((pay) => (
                    <tr key={pay.id} className="border-b border-slate-700/30">
                      <td className="px-3 py-2 text-slate-300 text-xs">{fmtDate(pay.createdAt)}</td>
                      <td className="px-3 py-2 text-right font-mono text-white">${fmt(pay.amountUsd)}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-300">Bs {fmt(pay.amountBs)}</td>
                      <td className="px-3 py-2 text-slate-300">{pay.method?.name || '--'}</td>
                      <td className="px-3 py-2 text-slate-400 text-xs">{pay.reference || '--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4">
            <button
              onClick={() => router.push(`/payables/${p.id}`)}
              className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              Ver cuenta por pagar <ExternalLink size={12} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Credit/Debit Notes Tab
// ---------------------------------------------------------------------------

function NotesTab({
  notes,
  loading,
}: {
  notes: CreditDebitNote[];
  loading: boolean;
}) {
  const router = useRouter();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-green-500" size={24} />
      </div>
    );
  }

  if (notes.length === 0) {
    return (
      <div className="card p-12 text-center text-slate-500">
        No hay notas de credito/debito vinculadas
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-700/50">
            <th className="text-left px-4 py-3 text-slate-400 font-medium">Numero</th>
            <th className="text-left px-4 py-3 text-slate-400 font-medium">Tipo</th>
            <th className="text-left px-4 py-3 text-slate-400 font-medium hidden sm:table-cell">Fecha</th>
            <th className="text-right px-4 py-3 text-slate-400 font-medium">Total USD</th>
            <th className="text-center px-4 py-3 text-slate-400 font-medium">Estado</th>
            <th className="text-center px-4 py-3 text-slate-400 font-medium w-16"></th>
          </tr>
        </thead>
        <tbody>
          {notes.map((n) => (
            <tr key={n.id} className="border-b border-slate-700/30">
              <td className="px-4 py-3 text-white font-mono">{n.number}</td>
              <td className="px-4 py-3 text-slate-300">
                {NOTE_TYPE_LABELS[n.type] || n.type}
              </td>
              <td className="px-4 py-3 text-slate-400 text-xs hidden sm:table-cell">
                {fmtDate(n.createdAt)}
              </td>
              <td className="px-4 py-3 text-right font-mono text-white">
                ${fmt(n.totalUsd)}
              </td>
              <td className="px-4 py-3 text-center">
                <span className={`text-xs px-2 py-0.5 rounded-full border ${NOTE_STATUS_COLORS[n.status] || ''}`}>
                  {NOTE_STATUS_LABELS[n.status] || n.status}
                </span>
              </td>
              <td className="px-4 py-3 text-center">
                <button
                  onClick={() => router.push(`/credit-debit-notes/${n.id}`)}
                  className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 mx-auto"
                >
                  Ver <ExternalLink size={10} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Archivos: foto/escaneo de la factura física del proveedor
// ---------------------------------------------------------------------------

// Comprime la imagen en el navegador antes de subir (mismo enfoque que incidencias):
// createImageBitmap respeta EXIF, se redimensiona a maxDim y se exporta como JPEG.
// Esto ya baja mucho el peso; el servidor luego la re-comprime a WebP.
async function compressPurchaseImage(file: File, maxDim = 2000, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let { width, height } = bitmap;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', quality);
}

interface PurchaseAttachment {
  id: string;
  thumbUrl: string;
  fullUrl: string;
  mimeType?: string;
  bytes: number;
  createdAt: string;
  uploadedBy?: { name: string } | null;
}

// Lee un archivo (ej. PDF) como data URI base64 sin procesarlo.
function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

function PurchaseAttachmentsTab({ purchaseId }: { purchaseId: string }) {
  const [items, setItems] = useState<PurchaseAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const [lightbox, setLightbox] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/proxy/purchases/${purchaseId}/attachments`);
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch { /* ignore */ }
    setLoading(false);
  }, [purchaseId]);

  useEffect(() => { load(); }, [load]);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isPdf = file.type === 'application/pdf';
    const isImage = file.type.startsWith('image/');
    if (!isPdf && !isImage) { setErr('El archivo debe ser una imagen o un PDF'); return; }
    // El PDF viaja sin comprimir (límite del API); la imagen se re-comprime en el navegador.
    if (isPdf && file.size > 10 * 1024 * 1024) { setErr('El PDF no debe superar 10 MB'); return; }
    if (isImage && file.size > 25 * 1024 * 1024) { setErr('La imagen no debe superar 25 MB'); return; }
    setErr('');
    setUploading(true);
    try {
      // Las imágenes se comprimen en el navegador; los PDF se envían tal cual.
      const photo = isPdf ? await fileToDataUri(file) : await compressPurchaseImage(file);
      const res = await fetch(`/api/proxy/purchases/${purchaseId}/attachments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message || 'No se pudo subir el archivo');
      }
      await load();
    } catch (e: any) {
      setErr(e.message || 'No se pudo procesar el archivo');
    } finally {
      setUploading(false);
    }
  };

  const onDelete = async (attId: string) => {
    if (!confirm('¿Eliminar este archivo? Esta acción no se puede deshacer.')) return;
    try {
      const res = await fetch(`/api/proxy/purchases/${purchaseId}/attachments/${attId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setItems(prev => prev.filter(i => i.id !== attId));
    } catch {
      setErr('No se pudo eliminar el archivo');
    }
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div>
          <h3 className="text-white font-medium flex items-center gap-2">
            <Paperclip size={16} className="text-green-400" /> Factura física del proveedor
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Sube una foto, escaneo o PDF de la factura para no tener que buscar el papel.
            {items.length > 0 && ` · ${items.length} ${items.length === 1 ? 'archivo' : 'archivos'}`}
          </p>
        </div>
        <label className={`btn-secondary text-sm flex items-center gap-1.5 cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {uploading ? 'Subiendo…' : 'Subir archivo'}
          <input type="file" accept="image/*,application/pdf" onChange={onPick} className="hidden" disabled={uploading} />
        </label>
      </div>

      {err && (
        <div className="mb-4 p-3 rounded-lg border bg-red-500/10 border-red-500/20 text-red-400 text-sm">{err}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-green-500" size={24} /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-slate-500 flex flex-col items-center gap-2">
          <ImageIcon size={32} className="text-slate-600" />
          <span>No hay archivos guardados para esta factura de compra.</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {items.map(a => {
            const isPdf = a.mimeType === 'application/pdf' || a.fullUrl.toLowerCase().endsWith('.pdf');
            return (
              <div key={a.id} className="group relative rounded-lg overflow-hidden border border-slate-700 bg-slate-900/40">
                {isPdf ? (
                  <a href={a.fullUrl} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center gap-2 w-full aspect-square bg-slate-900/60 hover:bg-slate-800/60 transition-colors" title="Abrir PDF en pestaña nueva">
                    <FileText size={40} className="text-red-400" />
                    <span className="text-[11px] text-slate-400 font-medium">PDF</span>
                  </a>
                ) : (
                  <button onClick={() => setLightbox(a.fullUrl)} className="block w-full aspect-square" title="Ver en grande">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.thumbUrl} alt="Adjunto de factura de compra" className="w-full h-full object-cover" />
                  </button>
                )}
                <button
                  onClick={() => onDelete(a.id)}
                  className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-black/60 text-red-300 hover:bg-red-600 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Eliminar"
                >
                  <Trash2 size={14} />
                </button>
                <div className="px-2 py-1.5 text-[10px] text-slate-500">
                  {new Date(a.createdAt).toLocaleDateString('es-VE')}
                  {a.uploadedBy?.name ? ` · ${a.uploadedBy.name}` : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox con zoom (rueda, botones +/-, arrastrar, doble clic, pellizco) */}
      {lightbox && (
        <ImageZoomLightbox url={lightbox} alt="Factura de compra" onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}
