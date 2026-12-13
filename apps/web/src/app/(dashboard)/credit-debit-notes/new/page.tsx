'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, FileX2, Loader2, Save, CheckCircle, AlertTriangle, Tag } from 'lucide-react';
import { fmtRate } from '@/lib/format';
import DynamicKeyModal from '@/components/dynamic-key-modal';

interface ReturnSummaryItem {
  itemId: string;
  productId: string;
  productName: string;
  originalQty: number;
  returnedQty: number;
  availableQty: number;
}

interface InvoiceItem {
  id: string;
  productId: string;
  productName: string;
  productCode?: string | null;
  supplierRef?: string | null;
  quantity: number;
  unitPrice: number;
  unitPriceWithoutIva: number;
  discountPct?: number;
  ivaType: string;
  ivaAmount: number;
  totalUsd: number;
  comboId?: string | null;
  comboName?: string | null;
  comboRole?: 'TRIGGER' | 'REWARD' | null;
  comboApplications?: number | null;
  comboOriginalPriceUsd?: number | null;
}

interface POItem {
  id: string;
  productId: string;
  product: { code: string; name: string; ivaType: string; supplierRef?: string | null };
  quantity: number;
  costUsd: number;
  netCostUsd?: number;
  totalUsd: number;
  receivedQty: number;
}

interface ParentDoc {
  id: string;
  number: string;
  totalUsd: number;
  totalBs: number;
  totalIvaUsd?: number;
  exchangeRate: number;
  igtfUsd?: number;
  customer?: { name: string; rif: string | null } | null;
  supplier?: { name: string; rif: string | null } | null;
  items?: InvoiceItem[];
  poItems?: POItem[];
}

const TYPE_TITLES: Record<string, string> = {
  NCV: 'Nueva Nota de Crédito de Venta',
  NDV: 'Nueva Nota de Débito de Venta',
  NCC: 'Nueva Nota de Crédito de Compra',
  NDC: 'Nueva Nota de Débito de Compra',
};

// Motivos de la devolución de ventas (NCV) — obligatorio elegir uno
const SALES_RETURN_REASONS: { value: string; label: string }[] = [
  { value: 'ASESORIA', label: 'Asesoría' },
  { value: 'CLIENTE', label: 'Cliente' },
  { value: 'FALTANTE_ALMACEN', label: 'Faltante en almacén' },
  { value: 'PRODUCTO_DEFECTUOSO', label: 'Producto defectuoso' },
  { value: 'CAMBIO_NOTA_A_FISCAL', label: 'Cambio de nota a fiscal' },
  { value: 'ERROR_DESPACHO', label: 'Error de despacho' },
];

export default function NewCreditDebitNotePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const noteType = searchParams.get('type') || 'NCV';
  const invoiceId = searchParams.get('invoiceId') || '';
  const purchaseOrderId = searchParams.get('purchaseOrderId') || '';
  const originParam = searchParams.get('origin') as 'MERCHANDISE' | 'MANUAL' | null;

  const [parentDoc, setParentDoc] = useState<ParentDoc | null>(null);
  const [origin, setOrigin] = useState<'MERCHANDISE' | 'MANUAL'>(originParam || 'MERCHANDISE');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // MERCHANDISE state
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [returnSummary, setReturnSummary] = useState<ReturnSummaryItem[]>([]);
  // Devolucion completa (autorellena las cantidades) vs parcial (se escriben a mano, default).
  const [returnMode, setReturnMode] = useState<'partial' | 'full'>('partial');

  // MANUAL state
  const [manualMode, setManualMode] = useState<'fixed' | 'pct'>('fixed');
  const [manualAmountUsd, setManualAmountUsd] = useState<number>(0);
  const [manualPct, setManualPct] = useState<number>(0);

  const [notes, setNotes] = useState('');
  const [motivo, setMotivo] = useState('');
  const [exchangeRate, setExchangeRate] = useState(0);
  const [noteDate, setNoteDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [supplierDocNumber, setSupplierDocNumber] = useState('');
  const [comboAuthModal, setComboAuthModal] = useState<{
    open: boolean;
    andPost: boolean;
    message: string;
  }>({ open: false, andPost: false, message: '' });

  const isSale = ['NCV', 'NDV'].includes(noteType);
  // El motivo (lista de motivos de devolución) solo aplica a la DEVOLUCIÓN de mercancía;
  // en la nota de crédito por MONTO (origin MANUAL) no se pide (queda Observaciones libre).
  const isSalesReturn = noteType === 'NCV' && origin === 'MERCHANDISE'; // la devolución de ventas exige motivo

  const fetchParentDoc = useCallback(async () => {
    setLoading(true);
    try {
      if (isSale && invoiceId) {
        const [invRes, summaryRes] = await Promise.all([
          fetch(`/api/proxy/invoices/${invoiceId}`),
          fetch(`/api/proxy/credit-debit-notes/invoice-return-summary/${invoiceId}`),
        ]);
        if (!invRes.ok) throw new Error('Factura no encontrada');
        const inv = await invRes.json();
        setParentDoc({
          id: inv.id,
          number: inv.number,
          totalUsd: inv.totalUsd,
          totalBs: inv.totalBs,
          exchangeRate: inv.exchangeRate,
          igtfUsd: inv.igtfUsd || 0,
          customer: inv.customer,
          items: inv.items,
        });
        if (summaryRes.ok) {
          setReturnSummary(await summaryRes.json());
        }
      } else if (!isSale && purchaseOrderId) {
        const [poRes, summaryRes] = await Promise.all([
          fetch(`/api/proxy/purchases/${purchaseOrderId}`),
          fetch(`/api/proxy/credit-debit-notes/purchase-return-summary/${purchaseOrderId}`),
        ]);
        if (!poRes.ok) throw new Error('Factura de compra no encontrada');
        const po = await poRes.json();
        setParentDoc({
          id: po.id,
          number: po.number,
          totalUsd: po.totalUsd,
          totalBs: po.totalBs || 0,
          totalIvaUsd: po.totalIvaUsd || 0,
          exchangeRate: po.exchangeRate || 0,
          supplier: po.supplier,
          poItems: po.items,
        });
        if (summaryRes.ok) {
          setReturnSummary(await summaryRes.json());
        }
      }
      // Fetch today's exchange rate
      const rateRes = await fetch('/api/proxy/exchange-rate/today');
      if (rateRes.ok) {
        const rateData = await rateRes.json();
        setExchangeRate(rateData.rate || 0);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [invoiceId, purchaseOrderId, isSale]);

  useEffect(() => { document.title = `${TYPE_TITLES[noteType] || 'Nueva Nota'} | Trinity ERP`; }, [noteType]);

  useEffect(() => { fetchParentDoc(); }, [fetchParentDoc]);

  // NDV/NDC are always manual
  useEffect(() => {
    if (['NDV', 'NDC'].includes(noteType)) {
      setOrigin('MANUAL');
    }
  }, [noteType]);

  // IGTF: force full return when invoice has IGTF and origin is MERCHANDISE
  const isIgtfFullReturn = isSale && origin === 'MERCHANDISE' && (parentDoc?.igtfUsd ?? 0) > 0;

  // Devolucion completa: por eleccion del usuario (returnMode) o forzada por IGTF. Bloquea
  // las cantidades y las autorellena con lo disponible de cada linea.
  const isFullReturn = origin === 'MERCHANDISE' && (returnMode === 'full' || isIgtfFullReturn);

  useEffect(() => {
    if (!isFullReturn) return;
    const list: Array<{ id: string; quantity: number }> | undefined = isSale
      ? parentDoc?.items
      : parentDoc?.poItems;
    if (!list) return;
    const allItems: Record<string, number> = {};
    list.forEach((item) => {
      const summary = returnSummary.find((s) => s.itemId === item.id);
      const availableQty = summary ? summary.availableQty : item.quantity;
      if (availableQty > 0) {
        allItems[item.id] = availableQty;
      }
    });
    setSelectedItems(allItems);
  }, [isFullReturn, isSale, parentDoc, returnSummary]);

  const fmt = (n: number) => n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Calculate totals for merchandise
  const getIvaRate = (type: string) => {
    switch (type) {
      case 'GENERAL': return 0.16;
      case 'REDUCED': return 0.08;
      case 'SPECIAL': return 0.31;
      default: return 0;
    }
  };

  const merchandiseTotal = (() => {
    let subtotal = 0;
    let iva = 0;

    if (isSale && parentDoc?.items) {
      parentDoc.items.forEach((item) => {
        const qty = selectedItems[item.id] || 0;
        if (qty > 0) {
          // Se devuelve lo que el cliente pagó: aplicar el descuento de la línea (igual que el backend).
          const baseUnitPrice = item.unitPriceWithoutIva || item.unitPrice / (1 + getIvaRate(item.ivaType));
          const unitPrice = baseUnitPrice * (1 - (item.discountPct || 0) / 100);
          const lineSubtotal = unitPrice * qty;
          const lineIva = lineSubtotal * getIvaRate(item.ivaType);
          subtotal += lineSubtotal;
          iva += lineIva;
        }
      });
    } else if (!isSale && parentDoc?.poItems) {
      // Igual que el backend: costo NETO pagado (con descuento), y el IVA solo si la
      // compra original llevo IVA (si la compra fue sin IVA, la devolucion tampoco).
      const purchaseHadIva = (parentDoc.totalIvaUsd || 0) > 0;
      parentDoc.poItems.forEach((item) => {
        const qty = selectedItems[item.id] || 0;
        if (qty > 0) {
          const unitPrice = (item.netCostUsd ?? 0) > 0 ? (item.netCostUsd as number) : item.costUsd;
          const lineSubtotal = unitPrice * qty;
          const lineIva = purchaseHadIva ? lineSubtotal * getIvaRate(item.product.ivaType) : 0;
          subtotal += lineSubtotal;
          iva += lineIva;
        }
      });
    }
    return { subtotal, iva, total: subtotal + iva };
  })();

  const manualTotal = (() => {
    if (manualMode === 'fixed') return manualAmountUsd;
    if (parentDoc) return parentDoc.totalUsd * (manualPct / 100);
    return 0;
  })();

  const currentTotal = origin === 'MERCHANDISE' ? merchandiseTotal.total : manualTotal;

  // Detección preventiva en cliente: si el usuario seleccionó devolver unidades de un TRIGGER
  // y dejó unidades REWARD disponibles del mismo combo sin seleccionar, advertir y ofrecer
  // incluirlos en 1 clic.
  const comboReturnWarnings = (() => {
    if (!isSalesReturn || !parentDoc?.items?.length) return [];
    const byCombo: Record<string, InvoiceItem[]> = {};
    for (const item of parentDoc.items) {
      if (!item.comboId || !item.comboRole) continue;
      if (!byCombo[item.comboId]) byCombo[item.comboId] = [];
      byCombo[item.comboId].push(item);
    }

    const getAvailable = (item: InvoiceItem) => {
      const summary = returnSummary.find((s) => s.itemId === item.id);
      return summary ? summary.availableQty : item.quantity;
    };

    const warnings: Array<{
      comboId: string;
      comboName: string;
      excessRewardQty: number;
      savingsUsd: number;
    }> = [];

    for (const [comboId, group] of Object.entries(byCombo)) {
      const triggers = group.filter((i) => i.comboRole === 'TRIGGER');
      const rewards = group.filter((i) => i.comboRole === 'REWARD');
      if (triggers.length === 0 || rewards.length === 0) continue;

      const selectedTriggerQty = triggers.reduce((s, i) => s + (selectedItems[i.id] || 0), 0);
      if (selectedTriggerQty <= 0) continue;

      const unselectedRewards = rewards
        .map((item) => {
          const avail = getAvailable(item);
          const sel = selectedItems[item.id] || 0;
          const remQty = Math.max(0, Math.round((avail - sel) * 100) / 100);
          const ivaRate = getIvaRate(item.ivaType);
          const baseUnit = item.unitPriceWithoutIva || item.unitPrice / (1 + ivaRate);
          const unitWithIva = baseUnit * (1 - (item.discountPct || 0) / 100) * (1 + ivaRate);
          const unitSavings = Math.max(0, (item.comboOriginalPriceUsd ?? unitWithIva) - unitWithIva);
          return { item, remQty, unitSavings };
        })
        .filter((r) => r.remQty > 0.0001);

      const totalRemReward = unselectedRewards.reduce((s, r) => s + r.remQty, 0);
      if (totalRemReward <= 0.0001) continue;

      const apps = group.find((i) => (i.comboApplications ?? 0) > 0)?.comboApplications || 1;
      const origTrig = triggers.reduce((s, i) => s + i.quantity, 0);
      const origRew = rewards.reduce((s, i) => s + i.quantity, 0);
      const remTrig = triggers.reduce(
        (s, i) => s + Math.max(0, getAvailable(i) - (selectedItems[i.id] || 0)),
        0,
      );
      const trigPerApp = origTrig > 0 ? origTrig / apps : 1;
      const remApps = Math.floor(remTrig / trigPerApp + 1e-9);
      const rewPerApp = origRew > 0 ? origRew / apps : 1;
      const maxAllowedRew = Math.round(remApps * rewPerApp * 100) / 100;

      if (totalRemReward > maxAllowedRew + 0.0001) {
        const excessRewardQty = Math.round((totalRemReward - maxAllowedRew) * 100) / 100;
        let left = excessRewardQty;
        let savingsUsd = 0;
        for (const r of unselectedRewards) {
          if (left <= 0) break;
          const take = Math.min(r.remQty, left);
          savingsUsd += take * r.unitSavings;
          left = Math.round((left - take) * 100) / 100;
        }
        warnings.push({
          comboId,
          comboName: group[0].comboName || 'Combo',
          excessRewardQty,
          savingsUsd: Math.round(savingsUsd * 100) / 100,
        });
      }
    }

    return warnings;
  })();

  function includeComboRewards(comboId: string) {
    if (!parentDoc?.items) return;
    setSelectedItems((prev) => {
      const next = { ...prev };
      for (const item of parentDoc.items!) {
        if (item.comboId === comboId && item.comboRole === 'REWARD') {
          const summary = returnSummary.find((s) => s.itemId === item.id);
          const availableQty = summary ? summary.availableQty : item.quantity;
          if (availableQty > 0) {
            next[item.id] = availableQty;
          }
        }
      }
      return next;
    });
  }

  async function handleSubmit(andPost: boolean, comboReturnAuthorized = false) {
    // Recordatorio (no bloqueante) si es nota de compra y falta el N° del proveedor
    if (!isSale && !supplierDocNumber.trim()) {
      const ok = window.confirm(
        'No has colocado el "N° de la nota del proveedor". Esa columna quedará vacía en el libro de compras.\n\n¿Seguro que deseas generar la nota sin ese número? Podrás agregarlo después desde el detalle de la nota.'
      );
      if (!ok) return;
    }
    // Motivo obligatorio en la devolución de ventas (NCV)
    if (isSalesReturn && !motivo) {
      setError('Debe seleccionar el motivo de la devolución');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const items = origin === 'MERCHANDISE'
        ? Object.entries(selectedItems)
            .filter(([, qty]) => qty > 0)
            .map(([id, qty]) => ({ invoiceItemId: id, quantity: qty }))
        : undefined;

      const body: any = {
        type: noteType,
        origin,
        invoiceId: isSale ? invoiceId : undefined,
        purchaseOrderId: !isSale ? purchaseOrderId : undefined,
        items,
        manualAmountUsd: origin === 'MANUAL' && manualMode === 'fixed' ? manualAmountUsd : undefined,
        manualPct: origin === 'MANUAL' && manualMode === 'pct' ? manualPct : undefined,
        notes: notes || undefined,
        motivo: isSalesReturn ? motivo : undefined,
        date: noteDate || undefined,
        supplierDocNumber: !isSale && supplierDocNumber.trim() ? supplierDocNumber.trim() : undefined,
        comboReturnAuthorized: comboReturnAuthorized || undefined,
      };

      const res = await fetch('/api/proxy/credit-debit-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (err.code === 'COMBO_PARTIAL_RETURN' && !comboReturnAuthorized) {
          setComboAuthModal({
            open: true,
            andPost,
            message: err.message || 'Esta devolución rompe un combo y requiere autorización con clave dinámica.',
          });
          return;
        }
        throw new Error(err.message || 'Error al crear la nota');
      }
      const created = await res.json();

      if (andPost) {
        const postRes = await fetch(`/api/proxy/credit-debit-notes/${created.id}/post`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!postRes.ok) {
          const err = await postRes.json().catch(() => ({}));
          throw new Error(err.message || 'Error al confirmar la nota');
        }
      }

      router.push(`/credit-debit-notes/${created.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-green-500" size={32} /></div>;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft size={20} />
        </button>
        <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
          <FileX2 className="text-green-400" size={22} />
        </div>
        <h1 className="text-2xl font-bold text-white">{TYPE_TITLES[noteType] || 'Nueva Nota'}</h1>
      </div>

      {error && (
        <div className="p-3 rounded-lg border bg-red-500/10 border-red-500/20 text-red-400 text-sm">{error}</div>
      )}

      {/* Parent doc info */}
      {parentDoc && (
        <div className="card p-5">
          <h3 className="text-xs text-slate-500 uppercase mb-3">Documento Origen</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Número</p>
              <p className="text-white font-mono">{parentDoc.number}</p>
            </div>
            <div>
              <p className="text-slate-500">{isSale ? 'Cliente' : 'Proveedor'}</p>
              <p className="text-white">{parentDoc.customer?.name || parentDoc.supplier?.name || '—'}</p>
            </div>
            <div>
              <p className="text-slate-500">Total USD</p>
              <p className="text-white font-mono">$ {fmt(parentDoc.totalUsd)}</p>
            </div>
            <div>
              <p className="text-slate-500">Tasa hoy</p>
              <p className="text-white font-mono">Bs {fmtRate(exchangeRate)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Origin tabs - only show if no origin param forces a specific mode */}
      {['NCV', 'NCC'].includes(noteType) && !originParam && (
        <div className="flex gap-2">
          <button
            onClick={() => setOrigin('MERCHANDISE')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${origin === 'MERCHANDISE' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'}`}
          >
            Devolución de mercancía
          </button>
          <button
            onClick={() => setOrigin('MANUAL')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${origin === 'MANUAL' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'}`}
          >
            Ajuste manual
          </button>
        </div>
      )}

      {/* NDV/NDC are always manual - handled by useEffect below */}

      {/* IGTF full return alert */}
      {isIgtfFullReturn && (
        <div className="flex items-center gap-3 p-4 rounded-lg border bg-red-500/10 border-red-500/30 text-red-400">
          <AlertTriangle size={20} className="shrink-0" />
          <p className="text-sm font-medium">
            Esta factura tiene IGTF ($ {fmt(parentDoc?.igtfUsd ?? 0)}). La devolución debe ser completa — se deben incluir todos los productos en sus cantidades originales.
          </p>
        </div>
      )}

      {/* Alerta preventiva por devolución parcial que rompe un combo */}
      {comboReturnWarnings.length > 0 && (
        <div className="space-y-2">
          {comboReturnWarnings.map((w) => (
            <div
              key={w.comboId}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border bg-red-500/10 border-red-500/30 text-red-300"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle size={20} className="shrink-0 text-red-400 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-red-300">
                    Esta devolución rompe el combo &ldquo;{w.comboName}&rdquo;
                  </p>
                  <p className="text-xs text-red-400/90 mt-0.5">
                    Quedan {w.excessRewardQty} und. promocional(es) sin devolver (diferencia $ {fmt(w.savingsUsd)}). Incluye los artículos del combo o autoriza con clave dinámica al guardar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => includeComboRewards(w.comboId)}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-xs font-medium transition-colors"
              >
                Incluir artículos del combo
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Devolver completa vs parcial (solo mercancia) */}
      {origin === 'MERCHANDISE' && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400 mr-1">Devolución:</span>
          <button
            onClick={() => setReturnMode('partial')}
            disabled={isIgtfFullReturn}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${returnMode === 'partial' && !isIgtfFullReturn ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'}`}
          >
            Parcial
          </button>
          <button
            onClick={() => setReturnMode('full')}
            disabled={isIgtfFullReturn}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${isFullReturn ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'}`}
          >
            Completa
          </button>
          {isFullReturn && (
            <span className="text-xs text-slate-500">Se devuelven todas las cantidades disponibles.</span>
          )}
        </div>
      )}

      {/* MERCHANDISE tab */}
      {origin === 'MERCHANDISE' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50 bg-slate-800/30">
                <th className="text-left px-4 py-3 text-slate-400 font-medium">Código / Ref. Prov</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium">Producto</th>
                <th className="text-right px-4 py-3 text-slate-400 font-medium">Cant. Original</th>
                <th className="text-center px-4 py-3 text-slate-400 font-medium">Estado</th>
                <th className="text-right px-4 py-3 text-slate-400 font-medium">Cant. a devolver</th>
                <th className="text-right px-4 py-3 text-slate-400 font-medium">Total USD</th>
              </tr>
            </thead>
            <tbody>
              {isSale && parentDoc?.items?.map((item) => {
                const qty = selectedItems[item.id] || 0;
                // Precio con el descuento de la línea aplicado = lo que se le devuelve al cliente.
                const baseUnitPrice = item.unitPriceWithoutIva || item.unitPrice / (1 + getIvaRate(item.ivaType));
                const unitPrice = baseUnitPrice * (1 - (item.discountPct || 0) / 100);
                const lineTotal = unitPrice * qty * (1 + getIvaRate(item.ivaType));
                const summary = returnSummary.find((s) => s.itemId === item.id);
                const availableQty = summary ? summary.availableQty : item.quantity;
                const returnedQty = summary ? summary.returnedQty : 0;
                const isFullyReturned = availableQty <= 0;
                const isPartial = returnedQty > 0 && !isFullyReturned;
                return (
                  <tr key={item.id} className={`border-b border-slate-700/30 ${isFullyReturned ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="text-white font-mono">{item.productCode || '—'}</p>
                      <p className="text-xs text-slate-500 font-mono">{item.supplierRef || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-white">
                      <div>{item.productName}</div>
                      {item.comboId && item.comboRole === 'TRIGGER' && (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400">
                            <Tag size={11} />
                            Detonante: {item.comboName || 'Combo'}
                          </span>
                        </div>
                      )}
                      {item.comboId && item.comboRole === 'REWARD' && (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                            <Tag size={11} />
                            Combo: {item.comboName || 'Combo'}
                          </span>
                          {item.comboOriginalPriceUsd != null && (
                            <span className="text-[11px] font-mono text-slate-400">
                              <span className="line-through text-slate-500">$ {fmt(item.comboOriginalPriceUsd)}</span>
                              {' → '}
                              <span className="text-emerald-400">$ {fmt(unitPrice * (1 + getIvaRate(item.ivaType)))}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300">{item.quantity}</td>
                    <td className="px-4 py-3 text-center">
                      {isFullyReturned ? (
                        <span className="text-xs px-2 py-0.5 rounded-full border border-red-500/30 bg-red-500/10 text-red-400">Devuelto completamente</span>
                      ) : isPartial ? (
                        <span className="text-xs px-2 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">Parcial ({returnedQty}/{item.quantity})</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isFullyReturned ? (
                        <span className="text-xs text-slate-500">—</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          max={availableQty}
                          value={qty || ''}
                          onChange={(e) => setSelectedItems((prev) => ({ ...prev, [item.id]: Math.min(Number(e.target.value) || 0, availableQty) }))}
                          className="input-field w-20 text-right"
                          readOnly={isFullReturn}
                          disabled={isFullReturn}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-white font-mono">$ {fmt(lineTotal)}</td>
                  </tr>
                );
              })}
              {!isSale && parentDoc?.poItems?.map((item) => {
                const qty = selectedItems[item.id] || 0;
                // Total de linea con el costo NETO pagado y el IVA solo si la compra lo llevo
                const poHadIva = (parentDoc?.totalIvaUsd || 0) > 0;
                const netUnit = (item.netCostUsd ?? 0) > 0 ? (item.netCostUsd as number) : item.costUsd;
                const lineTotal = netUnit * qty * (1 + (poHadIva ? getIvaRate(item.product.ivaType) : 0));
                const summary = returnSummary.find((s) => s.itemId === item.id);
                const availableQty = summary ? summary.availableQty : item.quantity;
                const returnedQty = summary ? summary.returnedQty : 0;
                const isFullyReturned = availableQty <= 0;
                const isPartial = returnedQty > 0 && !isFullyReturned;
                return (
                  <tr key={item.id} className={`border-b border-slate-700/30 ${isFullyReturned ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="text-white font-mono">{item.product.code || '—'}</p>
                      <p className="text-xs text-slate-500 font-mono">{item.product.supplierRef || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-white">{item.product.name}</td>
                    <td className="px-4 py-3 text-right text-slate-300">{item.quantity}</td>
                    <td className="px-4 py-3 text-center">
                      {isFullyReturned ? (
                        <span className="text-xs px-2 py-0.5 rounded-full border border-red-500/30 bg-red-500/10 text-red-400">Devuelto completamente</span>
                      ) : isPartial ? (
                        <span className="text-xs px-2 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">Parcial ({returnedQty}/{item.quantity})</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isFullyReturned ? (
                        <span className="text-xs text-slate-500">—</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          max={availableQty}
                          value={qty || ''}
                          onChange={(e) => setSelectedItems((prev) => ({ ...prev, [item.id]: Math.min(Number(e.target.value) || 0, availableQty) }))}
                          className="input-field w-20 text-right"
                          readOnly={isFullReturn}
                          disabled={isFullReturn}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-white font-mono">$ {fmt(lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* MANUAL tab */}
      {origin === 'MANUAL' && (
        <div className="card p-5 space-y-4">
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={manualMode === 'fixed'} onChange={() => setManualMode('fixed')} className="text-green-500" />
              <span className="text-sm text-slate-300">Monto fijo</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={manualMode === 'pct'} onChange={() => setManualMode('pct')} className="text-green-500" />
              <span className="text-sm text-slate-300">Porcentaje</span>
            </label>
          </div>

          {manualMode === 'fixed' ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Monto USD</label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={manualAmountUsd || ''}
                  onChange={(e) => setManualAmountUsd(Number(e.target.value) || 0)}
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Equivalente Bs</label>
                <p className="text-white font-mono mt-2">Bs {fmt(manualAmountUsd * exchangeRate)}</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Porcentaje %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={manualPct || ''}
                  onChange={(e) => setManualPct(Number(e.target.value) || 0)}
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Monto calculado USD</label>
                <p className="text-white font-mono mt-2">$ {fmt(manualTotal)}</p>
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Equivalente Bs</label>
                <p className="text-white font-mono mt-2">Bs {fmt(manualTotal * exchangeRate)}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Date + Notes */}
      <div className="card p-5 space-y-4">
        <div>
          <label className="text-xs text-slate-500 block mb-1">Fecha del documento</label>
          <input
            type="date"
            value={noteDate}
            onChange={(e) => setNoteDate(e.target.value)}
            className="input-field w-full sm:w-56"
          />
          <p className="text-[11px] text-slate-500 mt-1">Rige la fecha en el libro fiscal y la tasa de cambio aplicada.</p>
        </div>
        {!isSale && (
          <div>
            <label className="text-xs text-slate-500 block mb-1">N° de la nota del proveedor</label>
            <input
              type="text"
              value={supplierDocNumber}
              onChange={(e) => setSupplierDocNumber(e.target.value)}
              className="input-field w-full sm:w-72"
              placeholder="N° de la NC/ND que entregó el proveedor"
            />
            <p className="text-[11px] text-slate-500 mt-1">Es el número que aparece en la nota del proveedor; va al libro de compras (columna Nota Déb./Créd.).</p>
          </div>
        )}
        {isSalesReturn && (
          <div>
            <label className="text-xs text-slate-500 block mb-1">
              Motivo de la devolución <span className="text-red-400">*</span>
            </label>
            <select
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className={`input-field w-full sm:w-72 ${!motivo ? '!border-red-500/60' : ''}`}
            >
              <option value="">Selecciona un motivo...</option>
              {SALES_RETURN_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">Obligatorio: indica por qué se hace la devolución.</p>
          </div>
        )}
        <div>
          <label className="text-xs text-slate-500 block mb-1">Observaciones</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="input-field w-full"
            placeholder="Motivo de la nota..."
          />
        </div>
      </div>

      {/* Summary footer */}
      <div className="card p-5">
        <div className="flex items-center justify-between">
          <div className="grid grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-slate-500">Subtotal USD</p>
              <p className="text-white font-mono text-lg">$ {fmt(origin === 'MERCHANDISE' ? merchandiseTotal.subtotal : (currentTotal * 0.86))}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">IVA USD</p>
              <p className="text-white font-mono text-lg">$ {fmt(origin === 'MERCHANDISE' ? merchandiseTotal.iva : (currentTotal * 0.14))}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total USD</p>
              <p className="text-green-400 font-mono text-xl font-bold">$ {fmt(currentTotal)}</p>
              <p className="text-slate-500 font-mono text-xs">Bs {fmt(currentTotal * exchangeRate)}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleSubmit(false)}
              disabled={saving || currentTotal <= 0}
              className="btn-secondary flex items-center gap-2 disabled:opacity-40"
            >
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
              Guardar borrador
            </button>
            <button
              onClick={() => handleSubmit(true)}
              disabled={saving || currentTotal <= 0}
              className="btn-primary flex items-center gap-2 disabled:opacity-40"
            >
              {saving ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle size={16} />}
              Crear y confirmar
            </button>
          </div>
        </div>
      </div>
      <DynamicKeyModal
        isOpen={comboAuthModal.open}
        onClose={() => setComboAuthModal((prev) => ({ ...prev, open: false }))}
        onAuthorized={() => {
          const shouldPost = comboAuthModal.andPost;
          setComboAuthModal({ open: false, andPost: false, message: '' });
          handleSubmit(shouldPost, true);
        }}
        permission="OVERRIDE_COMBO_RETURN"
        title="Autorizar devolución parcial de combo"
        description={
          comboAuthModal.message ||
          'Esta devolución rompe un combo promocional. Ingresa la clave de supervisor para autorizarla.'
        }
        entityType="Invoice"
        entityId={invoiceId || undefined}
        action={`Devolución parcial de combo en factura ${parentDoc?.number || invoiceId}`}
      />
    </div>
  );
}
