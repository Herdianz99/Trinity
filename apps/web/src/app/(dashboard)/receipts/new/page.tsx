'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { fmtRate } from '@/lib/format';
import MoneyInput from '@/components/money-input';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, Loader2, Save, CreditCard, X, Search, AlertTriangle,
} from 'lucide-react';

interface PendingDoc {
  id: string;
  documentType: string;
  receivableId?: string;
  payableId?: string;
  creditDebitNoteId?: string;
  ivaRetentionId?: string;
  customerIvaRetentionId?: string;
  retentionVoucherId?: string;
  islrRetentionVoucherId?: string;
  customerAdvanceId?: string;
  supplierAdvanceId?: string;
  description: string;
  reference?: string | null;
  date: string;
  dueDate?: string | null;
  amountUsd: number;
  amountBsHistoric: number;
  exchangeRate: number;
  balanceUsd: number;
  status: string;
  sign?: number;
  fromPurchase?: boolean; // CxP: true = viene de factura de compra, false = CxP manual
}

interface PlatformMethod {
  id: string;
  name: string;
  createsReceivable: boolean;
}

interface SelectedDoc extends PendingDoc {
  sign: number;
  amountBsToday: number;
  selectedAmountUsd: number;
}

interface Customer {
  id: string;
  name: string;
  documentType: string | null;
  rif: string | null;
  sellerId?: string | null;
}

interface Supplier {
  id: string;
  name: string;
  rif: string | null;
}

interface PaymentMethodData {
  id: string;
  name: string;
  isDivisa: boolean;
  checkDuplicateRef?: boolean;
  children?: PaymentMethodData[];
}

interface PaymentLine {
  methodId: string;
  methodName: string;
  isDivisa: boolean;
  amountUsd: number;
  amountBs: number;
  reference: string;
  checkDuplicateRef?: boolean;
}

// Un match de referencia duplicada devuelto por el backend.
interface RefDupMatch {
  source: string;
  docNumber: string | null;
  amountUsd: number;
  amountBs: number;
  createdAt: string;
}

export default function NewReceiptPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = (searchParams.get('type') || 'COLLECTION') as 'COLLECTION' | 'PAYMENT';
  const preselectedReceivableId = searchParams.get('receivableId') || '';
  const preselectedPayableId = searchParams.get('payableId') || '';
  // Modo edicion de un recibo en BORRADOR: /receipts/new?type=...&draftId=<id>
  const editId = searchParams.get('draftId') || '';
  const [editNumber, setEditNumber] = useState('');
  const [editLoaded, setEditLoaded] = useState(!editId);
  const isCollection = type === 'COLLECTION';

  // Source tab for COLLECTION type
  const [sourceTab, setSourceTab] = useState<'customer' | 'platform'>('customer');
  const [platformMethods, setPlatformMethods] = useState<PlatformMethod[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState('');

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Entity selection (combobox)
  const [entityId, setEntityId] = useState('');
  const [entityName, setEntityName] = useState('');
  const [comboQuery, setComboQuery] = useState('');
  const [comboResults, setComboResults] = useState<(Customer | Supplier)[]>([]);
  const [comboOpen, setComboOpen] = useState(false);
  const [comboLoading, setComboLoading] = useState(false);
  // Saldo (por cobrar/pagar) + vencido por entidad, para mostrarlo en el dropdown del buscador.
  const [entityBalances, setEntityBalances] = useState<Record<string, { saldo: number; vencido: number }>>({});
  const comboRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Documents
  const [pendingDocs, setPendingDocs] = useState<PendingDoc[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<SelectedDoc[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  // Ref con la seleccion actual, para excluirla al re-fetchear pendientes (ej. al filtrar)
  // sin borrar lo que el usuario ya paso a la derecha.
  const selectedDocsRef = useRef<SelectedDoc[]>([]);
  // Guard sincronico contra doble-submit: el estado `saving` deshabilita el boton, pero un
  // doble-clic rapido dispara el handler 2 veces ANTES del re-render -> 2 recibos iguales.
  const submittingRef = useRef(false);
  useEffect(() => { selectedDocsRef.current = selectedDocs; }, [selectedDocs]);

  // Exchange rate
  const [todayRate, setTodayRate] = useState<number>(0); // tasa del dia cargada (base/guard)
  const [rate, setRate] = useState<number>(0); // tasa EFECTIVA editable usada en los calculos
  const [rateDate, setRateDate] = useState<string>(new Date().toLocaleDateString('en-CA')); // cobro: fecha de la tasa
  const [rateLoading, setRateLoading] = useState(true);

  // Notes
  const [notes, setNotes] = useState('');
  // Vendedor opcional (solo cobro)
  const [sellers, setSellers] = useState<{ id: string; code: string; name: string }[]>([]);
  const [sellerId, setSellerId] = useState('');

  // Saving
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Payment modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodData[]>([]);
  const [paymentLines, setPaymentLines] = useState<PaymentLine[]>([]);
  const [registerExcess, setRegisterExcess] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Cash session
  const [openSessions, setOpenSessions] = useState<{ id: string; cashRegister: { name: string }; openedBy: { name: string } }[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');

  const fmt = (n: number) => (n ?? 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  useEffect(() => {
    document.title = editId
      ? `Editar ${editNumber || 'Recibo'} | Trinity ERP`
      : `Nuevo Recibo de ${isCollection ? 'Cobro' : 'Pago'} | Trinity ERP`;
  }, [isCollection, editId, editNumber]);

  // Vendedores (solo cobro) para el campo opcional "Vendedor"
  useEffect(() => {
    if (!isCollection) return;
    fetch('/api/proxy/sellers')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSellers(Array.isArray(d) ? d : d.data || []))
      .catch(() => {});
  }, [isCollection]);

  // Fetch today's rate
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/proxy/exchange-rate/today');
        if (res.ok) {
          const data = await res.json();
          setTodayRate(data.rate || 0);
        }
      } catch { /* ignore */ }
      setRateLoading(false);
    })();
  }, []);

  // Inicializar la tasa efectiva con la del dia (solo la primera vez)
  useEffect(() => {
    if (todayRate > 0) setRate((prev) => (prev > 0 ? prev : todayRate));
  }, [todayRate]);

  // Recalcular los Bs "de hoy" de los documentos seleccionados cuando cambia la tasa efectiva
  useEffect(() => {
    if (rate <= 0) return;
    setSelectedDocs((prev) => prev.map((d) => ({
      ...d,
      amountBsToday: Math.round(d.selectedAmountUsd * rate * 100) / 100,
    })));
  }, [rate]);

  // Cobro: traer la tasa registrada para la fecha elegida
  const fetchRateForDate = async (date: string) => {
    try {
      const res = await fetch(`/api/proxy/exchange-rate/by-date?date=${date}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.rate) setRate(data.rate);
      }
    } catch { /* ignore */ }
  };

  // Debounced entity search
  useEffect(() => {
    if (comboQuery.length < 2) {
      setComboResults([]);
      setComboOpen(false);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setComboLoading(true);
      try {
        let results: (Customer | Supplier)[] = [];
        if (isCollection) {
          const res = await fetch(`/api/proxy/customers?search=${encodeURIComponent(comboQuery)}&limit=15`);
          const json = await res.json();
          results = json.data || [];
        } else {
          const res = await fetch('/api/proxy/suppliers?limit=500');
          const json = await res.json();
          const list: Supplier[] = json.data || json || [];
          const q = comboQuery.toLowerCase();
          results = list.filter((s) =>
            s.name.toLowerCase().includes(q) || (s.rif && s.rif.toLowerCase().includes(q))
          ).slice(0, 15);
        }
        setComboResults(results);
        setComboOpen(true);
        // Traer saldo + vencido de las entidades mostradas (batch, no bloquea el listado).
        const ids = results.map((r) => r.id).filter(Boolean);
        if (ids.length > 0) {
          const endpoint = isCollection ? 'receivables' : 'payables';
          fetch(`/api/proxy/${endpoint}/balances?ids=${encodeURIComponent(ids.join(','))}`)
            .then((r) => (r.ok ? r.json() : {}))
            .then((map) => setEntityBalances((prev) => ({ ...prev, ...map })))
            .catch(() => {});
        }
      } catch { /* ignore */ }
      setComboLoading(false);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [comboQuery, isCollection]);

  // Close combobox on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setComboOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Fetch payment methods
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/proxy/payment-methods');
        const json = await res.json();
        setPaymentMethods(json || []);
      } catch { /* ignore */ }
    })();
  }, []);

  // Fetch open cash sessions
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/proxy/cash-sessions?status=OPEN');
        const json = await res.json();
        const sessions = Array.isArray(json) ? json : json.data || [];
        setOpenSessions(sessions);
        if (sessions.length === 1) {
          setSelectedSessionId(sessions[0].id);
        }
      } catch { /* ignore */ }
    })();
  }, []);

  // Fetch platform methods (for COLLECTION tab)
  useEffect(() => {
    if (!isCollection) return;
    (async () => {
      try {
        const res = await fetch('/api/proxy/payment-methods/flat');
        const json = await res.json();
        const filtered = (json || []).filter((m: any) => m.createsReceivable);
        setPlatformMethods(filtered);
      } catch { /* ignore */ }
    })();
  }, [isCollection]);

  // Auto-fetch preselected receivable/payable from query params
  const [preselectionDone, setPreselectionDone] = useState(false);
  useEffect(() => {
    if (preselectionDone || (!preselectedReceivableId && !preselectedPayableId)) return;
    if (!todayRate || rateLoading) return;

    (async () => {
      try {
        if (preselectedReceivableId && isCollection) {
          const res = await fetch(`/api/proxy/receivables/${preselectedReceivableId}`);
          if (!res.ok) return;
          const receivable = await res.json();
          // Set entity (customer) y pre-cargar vendedor asignado en su ficha
          if (receivable.customer) {
            setEntityId(receivable.customer.id);
            setEntityName(receivable.customer.name);
            setComboQuery(receivable.customer.name);
            setSellerId(receivable.customer.sellerId || '');
          } else if (receivable.platformName) {
            setSourceTab('platform');
            setSelectedPlatform(receivable.platformName);
          }
          // Auto-add document to selected (id crudo = el mismo que devuelve el backend en pendientes)
          const doc: PendingDoc = {
            id: receivable.id,
            documentType: 'CxC',
            receivableId: receivable.id,
            description: `Factura ${receivable.invoice?.number || '-'}`,
            reference: receivable.reference,
            date: receivable.createdAt,
            amountUsd: receivable.amountUsd,
            amountBsHistoric: receivable.amountBs,
            exchangeRate: receivable.exchangeRate,
            balanceUsd: receivable.balanceUsd,
            status: receivable.status,
          };
          const sign = 1;
          const amountBsToday = Math.round(doc.balanceUsd * rate * 100) / 100;
          setSelectedDocs([{
            ...doc,
            sign,
            amountBsToday,
            selectedAmountUsd: doc.balanceUsd,
          }]);
        } else if (preselectedPayableId && !isCollection) {
          const res = await fetch(`/api/proxy/payables/${preselectedPayableId}`);
          if (!res.ok) return;
          const payable = await res.json();
          // Set entity (supplier)
          if (payable.supplier) {
            setEntityId(payable.supplier.id);
            setEntityName(payable.supplier.name);
            setComboQuery(payable.supplier.name);
          }
          // Auto-add document to selected (id crudo = el mismo que devuelve el backend en pendientes)
          const doc: PendingDoc = {
            id: payable.id,
            documentType: 'CxP',
            payableId: payable.id,
            description: payable.documentNumber || payable.purchaseOrder?.supplierInvoiceNumber || payable.purchaseOrder?.number || payable.description || '-',
            date: payable.createdAt,
            amountUsd: payable.netPayableUsd,
            amountBsHistoric: payable.amountBs,
            exchangeRate: payable.exchangeRate,
            balanceUsd: payable.balanceUsd,
            status: payable.status,
          };
          const sign = 1;
          const amountBsToday = Math.round(doc.balanceUsd * rate * 100) / 100;
          setSelectedDocs([{
            ...doc,
            sign,
            amountBsToday,
            selectedAmountUsd: doc.balanceUsd,
          }]);
        }
      } catch { /* ignore */ }
      setPreselectionDone(true);
    })();
  }, [preselectedReceivableId, preselectedPayableId, isCollection, todayRate, rateLoading, preselectionDone]);

  // Fetch pending documents when entity/platform/search changes
  const fetchPendingDocs = useCallback(async (search?: string) => {
    const params = new URLSearchParams();

    if (isCollection && sourceTab === 'platform') {
      if (!selectedPlatform) { setPendingDocs([]); return; }
      params.set('platformName', selectedPlatform);
    } else if (isCollection && sourceTab === 'customer') {
      if (!entityId) { setPendingDocs([]); return; }
      params.set('customerId', entityId);
    } else {
      // PAYMENT type
      if (!entityId) { setPendingDocs([]); return; }
      params.set('type', 'PAYMENT');
      params.set('entityId', entityId);
    }

    if (search) params.set('search', search);
    // Editando: que el borrador no oculte sus propios documentos
    if (editId) params.set('excludeReceiptId', editId);

    setLoadingDocs(true);
    try {
      const res = await fetch(`/api/proxy/receipts/pending-documents?${params}`);
      const json = await res.json();
      // Excluir los documentos que el usuario ya paso a la derecha (seleccionados),
      // para que un re-fetch (ej. al filtrar) no los duplique ni pise la seleccion.
      const selIds = new Set(selectedDocsRef.current.map((d) => d.id));
      // New API returns { receivables: [...], notes: [...], payables: [] } for COLLECTION
      // and flat array for PAYMENT
      if (Array.isArray(json)) {
        setPendingDocs(json.filter((d: PendingDoc) => !selIds.has(d.id)));
      } else if (json.receivables) {
        // Merge receivables and notes (NCV/NDV) into a single list
        const allDocs = [...json.receivables, ...(json.notes || []), ...(json.retentions || []), ...(json.advances || [])];
        setPendingDocs(allDocs.filter((d: PendingDoc) => !selIds.has(d.id)));
      } else {
        setPendingDocs([]);
      }
    } catch { /* ignore */ }
    setLoadingDocs(false);
  }, [isCollection, sourceTab, selectedPlatform, entityId, editId]);

  // Editar borrador: cargar el recibo y precargar el formulario (cliente/plataforma/proveedor,
  // vendedor, notas, fecha, tasa y documentos con sus montos). Los documentos se toman de
  // pending-documents (con excludeReceiptId) para tener su saldo ACTUAL.
  useEffect(() => {
    if (!editId || editLoaded || rateLoading) return;
    (async () => {
      try {
        const res = await fetch(`/api/proxy/receipts/${editId}`);
        const r = await res.json();
        if (!res.ok) throw new Error(r.message || 'No se pudo cargar el recibo');
        if (r.status !== 'DRAFT') throw new Error(`El recibo ${r.number} ya no está en borrador y no se puede editar`);
        setEditNumber(r.number);

        const params = new URLSearchParams({ excludeReceiptId: editId });
        if (r.type === 'PAYMENT') {
          params.set('type', 'PAYMENT');
          params.set('entityId', r.supplierId);
        } else if (r.customerId) {
          params.set('customerId', r.customerId);
        } else if (r.platformName) {
          params.set('platformName', r.platformName);
        }
        const docsRes = await fetch(`/api/proxy/receipts/pending-documents?${params}`);
        const json = await docsRes.json();
        const allDocs: PendingDoc[] = Array.isArray(json)
          ? json
          : [...(json.receivables || []), ...(json.notes || []), ...(json.retentions || []), ...(json.advances || [])];

        const effRate = r.exchangeRate || rate;
        const FKS = ['receivableId', 'payableId', 'creditDebitNoteId', 'ivaRetentionId', 'customerIvaRetentionId',
          'retentionVoucherId', 'islrRetentionVoucherId', 'customerAdvanceId', 'supplierAdvanceId'] as const;
        const selected: SelectedDoc[] = [];
        const missing: string[] = [];
        for (const it of r.items || []) {
          if (it.itemType === 'DIFFERENTIAL') continue; // lo recalcula el servidor
          const fk = FKS.find((k) => it[k]);
          const doc = fk ? allDocs.find((d) => d[fk] === it[fk]) : undefined;
          if (!doc) { missing.push(it.description); continue; }
          const amt = Math.min(it.amountUsd, doc.balanceUsd);
          selected.push({ ...doc, sign: it.sign, selectedAmountUsd: amt, amountBsToday: Math.round(amt * effRate * 100) / 100 });
        }

        // Primero la seleccion (y su ref) para que el fetch de pendientes no la duplique
        selectedDocsRef.current = selected;
        setSelectedDocs(selected);
        setRate(effRate);
        if (r.documentDate) setRateDate(String(r.documentDate).slice(0, 10)); // date-only a medianoche UTC
        setNotes(r.notes || '');
        setSellerId(r.sellerId || '');
        if (r.type === 'PAYMENT' || r.customerId) {
          const ent = r.supplier || r.customer;
          setEntityId(ent?.id || r.supplierId || r.customerId);
          setEntityName(ent?.name || '');
        } else if (r.platformName) {
          setSourceTab('platform');
          setSelectedPlatform(r.platformName);
        }
        if (missing.length) {
          setMessage({ type: 'error', text: `Estos documentos ya no están pendientes y se quitaron del recibo: ${missing.join(', ')}` });
        }
      } catch (err: any) {
        setMessage({ type: 'error', text: err.message });
      }
      setEditLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, editLoaded, rateLoading]);

  // Debounced fetch (triggers on entity/platform/search changes)
  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      fetchPendingDocs(searchQuery);
    }, searchQuery ? 300 : 0);
    return () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); };
  }, [fetchPendingDocs, searchQuery]);

  // Move document to selected
  const addDoc = (doc: PendingDoc) => {
    // Use sign from API for notes, otherwise: CxC/CxP = +1, CREDIT_NOTE = -1, DEBIT_NOTE = +1
    const sign = doc.sign ?? (doc.documentType === 'CxC' || doc.documentType === 'CxP' ? 1 : doc.documentType === 'DEBIT_NOTE' ? 1 : -1);
    const amountBsToday = Math.round(doc.balanceUsd * rate * 100) / 100;
    setSelectedDocs((prev) => [...prev, {
      ...doc,
      sign,
      amountBsToday,
      selectedAmountUsd: doc.balanceUsd,
    }]);
    setPendingDocs((prev) => prev.filter((d) => d.id !== doc.id));
  };

  // Move document back to pending
  const removeDoc = (doc: SelectedDoc) => {
    setSelectedDocs((prev) => prev.filter((d) => d.id !== doc.id));
    setPendingDocs((prev) => [...prev, doc]);
  };

  // Update selected amount
  const updateAmount = (docId: string, amount: number) => {
    setSelectedDocs((prev) => prev.map((d) => {
      if (d.id !== docId) return d;
      const clamped = Math.min(amount, d.balanceUsd);
      return {
        ...d,
        selectedAmountUsd: clamped,
        amountBsToday: Math.round(clamped * rate * 100) / 100,
      };
    }));
  };

  // Calculate totals
  const totalUsd = selectedDocs.reduce((sum, d) => sum + d.selectedAmountUsd * d.sign, 0);
  const totalBsHistoric = selectedDocs.reduce((sum, d) => {
    const proportion = d.amountUsd > 0 ? d.selectedAmountUsd / d.amountUsd : 0;
    return sum + d.amountBsHistoric * proportion * d.sign;
  }, 0);
  const totalBsToday = selectedDocs.reduce((sum, d) => sum + d.amountBsToday * d.sign, 0);
  const differentialBs = Math.round((totalBsToday - totalBsHistoric) * 100) / 100;
  const hasDifferential = Math.abs(differentialBs) >= 0.01;

  // Total de la deuda que queda en la lista de pendientes (CxC/CxP). Decrece a medida que se
  // sacan documentos hacia la seleccion, para ver cuanto falta por gestionar.
  const totalDebtUsd = pendingDocs
    .filter((d) => d.documentType === 'CxC' || d.documentType === 'CxP')
    .reduce((s, d) => s + (d.balanceUsd || 0), 0);

  // Pendientes ordenados por fecha de vencimiento (los que vencen primero, arriba). Los que no
  // tienen vencimiento (notas, retenciones) quedan al final.
  const sortedPendingDocs = [...pendingDocs].sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });

  // Save draft
  const saveDraft = async () => {
    if (selectedDocs.length === 0) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const body: any = {
        type,
        itemIds: selectedDocs.map((d) => ({
          receivableId: d.receivableId,
          payableId: d.payableId,
          creditDebitNoteId: d.creditDebitNoteId,
          ivaRetentionId: d.ivaRetentionId,
          customerIvaRetentionId: d.customerIvaRetentionId,
          retentionVoucherId: d.retentionVoucherId,
          islrRetentionVoucherId: d.islrRetentionVoucherId,
          customerAdvanceId: d.customerAdvanceId,
          supplierAdvanceId: d.supplierAdvanceId,
          sign: d.sign,
          amountUsd: d.selectedAmountUsd,
        })),
        notes,
        date: rateDate,
        exchangeRate: rate,
      };
      if (isCollection && sourceTab === 'platform') {
        body.platformName = selectedPlatform;
      } else if (isCollection) {
        body.customerId = entityId;
      } else {
        body.supplierId = entityId;
      }
      if (isCollection && sellerId) body.sellerId = sellerId;
      // Editando un borrador: se actualiza ESE recibo (mismo numero), no se crea otro
      const res = await fetch(editId ? `/api/proxy/receipts/${editId}` : '/api/proxy/receipts', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || (editId ? 'Error al guardar el recibo' : 'Error al crear recibo'));
      setMessage({ type: 'success', text: editId ? `Recibo ${json.number} actualizado (borrador)` : `Recibo ${json.number} creado en borrador` });
      setTimeout(() => router.push(`/receipts/${json.id}`), 1500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
    setSaving(false);
    submittingRef.current = false;
  };

  // Open payment modal
  const openPayModal = async () => {
    if (selectedDocs.length === 0) return;
    if (submittingRef.current) return;
    // Reusar el borrador ya creado para esta seleccion: si el cajero abre el modal, lo cierra
    // y lo vuelve a abrir, NO se crea otro recibo (evita duplicados). El borrador se invalida
    // solo si cambia la seleccion (ver efecto mas abajo).
    if (draftId) {
      const netAbsUsd = Math.abs(Math.round(totalUsd * 100) / 100);
      setPaymentLines([{
        methodId: '', methodName: '', isDivisa: false,
        amountUsd: netAbsUsd, amountBs: Math.round(netAbsUsd * rate * 100) / 100, reference: '',
      }]);
      setRegisterExcess(false);
      setPayModalOpen(true);
      return;
    }
    submittingRef.current = true;
    setSaving(true);
    setMessage(null);
    try {
      // First save as draft
      const body: any = {
        type,
        itemIds: selectedDocs.map((d) => ({
          receivableId: d.receivableId,
          payableId: d.payableId,
          creditDebitNoteId: d.creditDebitNoteId,
          ivaRetentionId: d.ivaRetentionId,
          customerIvaRetentionId: d.customerIvaRetentionId,
          retentionVoucherId: d.retentionVoucherId,
          islrRetentionVoucherId: d.islrRetentionVoucherId,
          customerAdvanceId: d.customerAdvanceId,
          supplierAdvanceId: d.supplierAdvanceId,
          sign: d.sign,
          amountUsd: d.selectedAmountUsd,
        })),
        notes,
        date: rateDate,
        exchangeRate: rate,
      };
      if (isCollection && sourceTab === 'platform') {
        body.platformName = selectedPlatform;
      } else if (isCollection) {
        body.customerId = entityId;
      } else {
        body.supplierId = entityId;
      }
      if (isCollection && sellerId) body.sellerId = sellerId;
      // Editando un borrador: se actualiza ESE recibo (mismo numero), no se crea otro
      const res = await fetch(editId ? `/api/proxy/receipts/${editId}` : '/api/proxy/receipts', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Error al crear recibo');

      // Cruce a cero: los documentos se compensan (factura ↔ su nota) y no hay nada que
      // cobrar/pagar. Se procesa directo sin modal ni pago (no toca caja).
      const netAbsUsd = Math.abs(Math.round(totalUsd * 100) / 100);
      if (netAbsUsd < 0.01) {
        const postRes = await fetch(`/api/proxy/receipts/${json.id}/post`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payments: [], cashSessionId: selectedSessionId || undefined }),
        });
        const postJson = await postRes.json();
        if (!postRes.ok) throw new Error(postJson.message || 'Error al procesar recibo');
        setMessage({ type: 'success', text: `Recibo ${json.number} procesado (cruce a cero)` });
        setTimeout(() => router.push(`/receipts/${json.id}`), 1500);
        return;
      }

      // Store draft ID for processing
      setDraftId(json.id);
      setDraftNumber(json.number);

      // Pre-fill payment with net amount
      setPaymentLines([{
        methodId: '',
        methodName: '',
        isDivisa: false,
        amountUsd: netAbsUsd,
        amountBs: Math.round(netAbsUsd * rate * 100) / 100,
        reference: '',
      }]);
      setRegisterExcess(false);
      setPayModalOpen(true);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
    setSaving(false);
    submittingRef.current = false;
  };

  const [draftId, setDraftId] = useState('');
  const [draftNumber, setDraftNumber] = useState('');

  // Si cambia la seleccion/monto/tasa con el modal cerrado, se descarta el borrador reutilizable
  // (draftId) para que al reabrir el modal se cree uno nuevo y correcto. Evita reusar un borrador
  // desactualizado y evita duplicados por reabrir el modal sin cambios.
  const draftKey = JSON.stringify({
    t: type,
    docs: selectedDocs.map((d) => [
      d.receivableId, d.payableId, d.creditDebitNoteId, d.ivaRetentionId, d.customerIvaRetentionId,
      d.retentionVoucherId, d.islrRetentionVoucherId, d.customerAdvanceId, d.supplierAdvanceId,
      d.selectedAmountUsd, d.sign,
    ]),
    e: entityId, st: sourceTab, pl: selectedPlatform, sl: sellerId, n: notes, r: rate, rd: rateDate,
  });
  useEffect(() => {
    if (!payModalOpen && draftId) { setDraftId(''); setDraftNumber(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  // Process receipt
  const processReceipt = async () => {
    if (!draftId) return;
    if (submittingRef.current) return; // evita doble posteo por doble-clic
    const validLines = paymentLines.filter((l) => l.methodId && l.amountUsd > 0);
    if (validLines.length === 0) return;

    // Sobrepago: exige marcar el checkbox para dejar el excedente como anticipo.
    const netAbsUsd = Math.abs(Math.round(totalUsd * 100) / 100);
    const paidUsd = Math.round(validLines.reduce((s, l) => s + l.amountUsd, 0) * 100) / 100;
    const excessUsd = Math.round((paidUsd - netAbsUsd) * 100) / 100;
    if (excessUsd > 0.01 && !registerExcess) {
      setMessage({ type: 'error', text: `Los pagos superan el saldo por $${excessUsd.toFixed(2)}. Marca "registrar excedente como anticipo" o corrige el monto.` });
      return;
    }

    submittingRef.current = true;
    setProcessing(true);
    try {
      const res = await fetch(`/api/proxy/receipts/${draftId}/post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payments: validLines.map((l) => ({
            methodId: l.methodId,
            amountUsd: l.amountUsd,
            amountBs: l.amountBs,
            reference: l.reference || undefined,
          })),
          cashSessionId: selectedSessionId || undefined,
          registerExcessAsAdvance: excessUsd > 0.01 ? registerExcess : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Error al procesar recibo');
      setPayModalOpen(false);
      setMessage({ type: 'success', text: `Recibo ${draftNumber} procesado exitosamente` });
      setTimeout(() => router.push(`/receipts/${draftId}`), 1500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
      submittingRef.current = false; // permite reintentar si fallo
    }
    setProcessing(false);
  };

  // Payment line helpers
  const addPaymentLine = () => {
    setPaymentLines((prev) => {
      const netAbsUsd = Math.abs(Math.round(totalUsd * 100) / 100);
      const usedUsd = prev.reduce((s, l) => s + l.amountUsd, 0);
      const remainingUsd = Math.max(0, Math.round((netAbsUsd - usedUsd) * 100) / 100);
      const remainingBs = Math.round(remainingUsd * rate * 100) / 100;
      return [...prev, { methodId: '', methodName: '', isDivisa: false, amountUsd: remainingUsd, amountBs: remainingBs, reference: '' }];
    });
  };

  const removePaymentLine = (index: number) => {
    setPaymentLines((prev) => prev.filter((_, i) => i !== index));
  };

  const updatePaymentLine = (index: number, field: string, value: any) => {
    setPaymentLines((prev) => prev.map((line, i) => {
      if (i !== index) return line;
      const updated = { ...line, [field]: value };
      if (field === 'methodId') {
        // Find method details
        const findMethod = (methods: PaymentMethodData[]): PaymentMethodData | undefined => {
          for (const m of methods) {
            if (m.id === value) return m;
            if (m.children) {
              const found = findMethod(m.children);
              if (found) return found;
            }
          }
        };
        const method = findMethod(paymentMethods);
        if (method) {
          updated.methodName = method.name;
          updated.isDivisa = method.isDivisa;
          updated.checkDuplicateRef = method.checkDuplicateRef;
          if (method.isDivisa) {
            updated.amountBs = Math.round(updated.amountUsd * rate * 100) / 100;
          }
        }
      }
      if (field === 'amountUsd' && updated.isDivisa) {
        updated.amountBs = Math.round(Number(value) * rate * 100) / 100;
      }
      if (field === 'amountBs' && !updated.isDivisa) {
        updated.amountUsd = todayRate > 0 ? Math.round(Number(value) / rate * 100) / 100 : 0;
      }
      return updated;
    }));
  };

  const flatMethods = paymentMethods.flatMap((m) =>
    m.children && m.children.length > 0
      ? m.children.filter((c) => c.id)
      : [m]
  );

  // --- Chequeo de referencia duplicada (Pago Movil/transferencia): alerta si esa referencia
  // ya se cobro en los ultimos dias (posible cobro doble). Solo para metodos marcados. No bloquea.
  const [refDupCache, setRefDupCache] = useState<Record<string, RefDupMatch[]>>({});
  const [refDupChecking, setRefDupChecking] = useState<Record<string, boolean>>({});
  const normRef = (s: string) => (s || '').replace(/\s+/g, '').toUpperCase();
  const refDupKey = (methodId: string, reference: string) => `${methodId}|${normRef(reference)}`;

  async function checkRefDuplicate(methodId: string, reference: string) {
    const norm = normRef(reference);
    if (!methodId || !norm) return;
    const key = refDupKey(methodId, reference);
    // No se cachea "vacio": entre cobros la BD cambia, hay que reconsultar en cada blur.
    if (refDupChecking[key]) return;
    setRefDupChecking((s) => ({ ...s, [key]: true }));
    try {
      const res = await fetch(`/api/proxy/payment-methods/check-reference?methodId=${encodeURIComponent(methodId)}&reference=${encodeURIComponent(reference)}`);
      const data = res.ok ? await res.json() : { matches: [] };
      setRefDupCache((s) => ({ ...s, [key]: data.matches || [] }));
    } catch {
      setRefDupCache((s) => ({ ...s, [key]: [] }));
    } finally {
      setRefDupChecking((s) => { const n = { ...s }; delete n[key]; return n; });
    }
  }

  // Select entity from combobox
  const selectEntity = (entity: Customer | Supplier) => {
    // Cambiar de entidad reinicia la seleccion (los docs de la derecha eran de la anterior).
    // El fetch de pendientes ya NO limpia la seleccion, por eso se hace aqui.
    setSelectedDocs([]);
    setEntityId(entity.id);
    setEntityName(entity.name);
    setComboQuery(entity.name);
    setComboOpen(false);
    // En recibos de cobro, pre-selecciona el vendedor asignado en la ficha del cliente
    // (si no tiene, limpia para no arrastrar el del cliente anterior; editable manualmente).
    if (isCollection) {
      setSellerId((entity as Customer).sellerId || '');
    }
  };

  // Clear entity selection
  const clearEntity = () => {
    setEntityId('');
    setEntityName('');
    setComboQuery('');
    setComboResults([]);
    setPendingDocs([]);
    setSelectedDocs([]);
    if (isCollection) setSellerId('');
  };

  if (rateLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="animate-spin text-green-400" size={32} />
      </div>
    );
  }

  if (!todayRate) {
    return (
      <div className="text-center py-32 space-y-4">
        <p className="text-red-400 text-lg font-medium">No hay tasa de cambio registrada para hoy</p>
        <p className="text-slate-400">Registre la tasa antes de crear recibos</p>
        <button onClick={() => router.push('/config')} className="px-4 py-2 bg-slate-700 text-white rounded-lg">
          Ir a configuracion
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-lg border border-slate-600 text-slate-400 hover:text-white hover:border-slate-500 transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">
            {editId
              ? <>Editar {isCollection ? 'Recibo de Cobro' : 'Recibo de Pago'} <span className="font-mono text-slate-300">{editNumber}</span> <span className="ml-1 align-middle px-2 py-0.5 rounded-full text-xs font-medium border bg-amber-500/15 text-amber-400 border-amber-500/30">Borrador</span></>
              : <>Nuevo {isCollection ? 'Recibo de Cobro' : 'Recibo de Pago'}</>}
          </h1>
          <div className="text-slate-400 mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <span>Fecha:</span>
              <input
                type="date"
                value={rateDate}
                onChange={(e) => { setRateDate(e.target.value); fetchRateForDate(e.target.value); }}
                className="bg-slate-700 border border-slate-600 text-slate-200 rounded-lg px-2 py-1 text-sm"
              />
            </label>
            <label className="flex items-center gap-2">
              <span>Tasa:</span>
              <MoneyInput
                value={rate || 0}
                onValueChange={(n) => setRate(n)}
                className="w-28 bg-slate-700 border border-slate-600 text-white font-mono rounded-lg px-2 py-1 text-sm"
              />
              <span className="text-slate-500">Bs/$</span>
            </label>
            {todayRate > 0 && Math.abs(rate - todayRate) > 0.0001 && (
              <span className="text-[11px] text-amber-400">Tasa de hoy: {fmtRate(todayRate)}</span>
            )}
            {isCollection && (
              <label className="flex items-center gap-2">
                <span>Vendedor:</span>
                <select
                  value={sellerId}
                  onChange={(e) => setSellerId(e.target.value)}
                  className="bg-slate-700 border border-slate-600 text-slate-200 rounded-lg px-2 py-1 text-sm"
                >
                  <option value="">Sin vendedor</option>
                  {sellers.map((s) => (
                    <option key={s.id} value={s.id}>{s.code ? `${s.code} — ${s.name}` : s.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </div>

      {message && (
        <div className={`p-3 rounded-lg border ${message.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
          {message.text}
        </div>
      )}

      {/* Section 1: Entity selector */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
        {/* Tabs for COLLECTION type */}
        {isCollection && (
          <div className="flex gap-1 mb-4 p-1 bg-slate-900/50 rounded-lg w-fit">
            <button
              onClick={() => { setSourceTab('customer'); setSelectedPlatform(''); setPendingDocs([]); setSelectedDocs([]); setSearchQuery(''); }}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                sourceTab === 'customer' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cliente
            </button>
            <button
              onClick={() => { setSourceTab('platform'); clearEntity(); setSearchQuery(''); }}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                sourceTab === 'platform' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Plataforma financiera
            </button>
          </div>
        )}

        {/* Customer/Supplier combobox (shown for PAYMENT or COLLECTION+customer tab) */}
        {(sourceTab === 'customer' || !isCollection) && (
          <>
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-3">
              {isCollection ? 'Cliente' : 'Proveedor'}
            </h2>
            <div ref={comboRef} className="relative">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={entityId ? entityName : comboQuery}
                  onChange={(e) => {
                    if (entityId) {
                      clearEntity();
                      setComboQuery(e.target.value);
                    } else {
                      setComboQuery(e.target.value);
                    }
                  }}
                  onFocus={() => { if (comboResults.length > 0 && !entityId) setComboOpen(true); }}
                  placeholder={`Buscar ${isCollection ? 'cliente' : 'proveedor'} por nombre o RIF...`}
                  className={`w-full bg-slate-700 border text-white rounded-lg pl-9 pr-10 py-2.5 text-sm transition-colors ${
                    entityId ? 'border-green-500/50 bg-green-500/5' : 'border-slate-600'
                  }`}
                  readOnly={!!entityId}
                />
                {entityId ? (
                  <button
                    onClick={clearEntity}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                  >
                    <X size={16} />
                  </button>
                ) : comboLoading ? (
                  <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 animate-spin" />
                ) : null}
              </div>

              {/* Dropdown results */}
              {comboOpen && comboResults.length > 0 && (
                <div className="absolute z-20 mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                  {comboResults.map((entity) => {
                    const doc = 'documentType' in entity ? (entity as Customer).documentType : null;
                    const bal = entityBalances[entity.id];
                    return (
                      <button
                        key={entity.id}
                        onClick={() => selectEntity(entity)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-700/60 transition-colors border-b border-slate-700/30 last:border-0"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white truncate">{entity.name}</p>
                          <p className="text-xs text-slate-400">
                            {doc ? `${doc} ` : ''}{entity.rif || ''}
                          </p>
                        </div>
                        {bal && (
                          <div className="flex-shrink-0 text-right font-mono">
                            <p className={`text-xs font-medium ${bal.saldo > 0 ? 'text-amber-400' : 'text-slate-500'}`}>
                              Saldo: ${fmt(bal.saldo)}
                            </p>
                            {bal.vencido > 0 && (
                              <p className="text-[11px] text-red-400">Vencido: ${fmt(bal.vencido)}</p>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              {comboOpen && comboQuery.length >= 2 && comboResults.length === 0 && !comboLoading && (
                <div className="absolute z-20 mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg shadow-xl px-3 py-4 text-center text-sm text-slate-500">
                  No se encontraron resultados
                </div>
              )}
            </div>
          </>
        )}

        {/* Platform dropdown (shown for COLLECTION+platform tab) */}
        {isCollection && sourceTab === 'platform' && (
          <>
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-3">
              Plataforma
            </h2>
            <select
              value={selectedPlatform}
              onChange={(e) => { setSelectedPlatform(e.target.value); setSelectedDocs([]); setSearchQuery(''); }}
              className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2.5 text-sm"
            >
              <option value="">-- Seleccionar plataforma --</option>
              {platformMethods.map((m) => (
                <option key={m.id} value={m.name}>{m.name}</option>
              ))}
            </select>
          </>
        )}
      </div>

      {/* Section 2: Document selection */}
      {(entityId || (isCollection && sourceTab === 'platform' && selectedPlatform)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Pending documents */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-300">Documentos pendientes</h3>
                  <p className="text-xs text-slate-500">{pendingDocs.length} disponible{pendingDocs.length !== 1 ? 's' : ''}</p>
                </div>
              </div>
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por N. factura o N. orden..."
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>
            {loadingDocs ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-slate-400" size={24} />
              </div>
            ) : pendingDocs.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-sm">
                No hay documentos pendientes
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-800">
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left px-3 py-2 text-slate-500">Tipo</th>
                      <th className="text-left px-3 py-2 text-slate-500">Documento</th>
                      <th className="text-left px-3 py-2 text-slate-500 hidden sm:table-cell">Fecha</th>
                      <th className="text-left px-3 py-2 text-slate-500 hidden sm:table-cell">Vence</th>
                      <th className="text-right px-3 py-2 text-slate-500">USD</th>
                      <th className="text-right px-3 py-2 text-slate-500">Bs hist.</th>
                      <th className="text-right px-3 py-2 text-slate-500">Saldo</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedPendingDocs.map((doc) => (
                      <tr
                        key={doc.id}
                        className={`border-b border-slate-700/20 hover:bg-slate-700/20 transition-colors ${
                          doc.documentType === 'CxC' ? 'bg-green-500/5'
                          : (doc.documentType === 'IVA_RETENTION' || doc.documentType === 'SALES_IVA_RETENTION' || doc.documentType === 'PURCHASE_IVA_RETENTION' || doc.documentType === 'PURCHASE_ISLR_RETENTION') ? 'bg-purple-500/5'
                          : (doc.documentType === 'CUSTOMER_ADVANCE' || doc.documentType === 'SUPPLIER_ADVANCE') ? 'bg-teal-500/5'
                          : 'bg-red-500/5'
                        }`}
                      >
                        <td className="px-3 py-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            doc.documentType === 'CxC'
                              ? 'bg-green-500/20 text-green-400'
                              : (doc.documentType === 'IVA_RETENTION' || doc.documentType === 'SALES_IVA_RETENTION' || doc.documentType === 'PURCHASE_IVA_RETENTION' || doc.documentType === 'PURCHASE_ISLR_RETENTION')
                              ? 'bg-purple-500/20 text-purple-400'
                              : (doc.documentType === 'CUSTOMER_ADVANCE' || doc.documentType === 'SUPPLIER_ADVANCE')
                              ? 'bg-teal-500/20 text-teal-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}>
                            {(doc.documentType === 'IVA_RETENTION' || doc.documentType === 'SALES_IVA_RETENTION' || doc.documentType === 'PURCHASE_IVA_RETENTION') ? 'Ret. IVA'
                             : doc.documentType === 'PURCHASE_ISLR_RETENTION' ? 'Ret. ISLR'
                             : (doc.documentType === 'CUSTOMER_ADVANCE' || doc.documentType === 'SUPPLIER_ADVANCE') ? 'Anticipo'
                             : doc.documentType === 'CxP' ? (doc.fromPurchase ? 'F. Compra' : 'CxP')
                             : doc.documentType}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span className="text-slate-300 font-mono">{doc.description}</span>
                          {doc.reference && (
                            <span className="block text-[10px] text-slate-500">Ref: {doc.reference}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-400 hidden sm:table-cell whitespace-nowrap">{doc.date ? new Date(doc.date).toLocaleDateString('es-VE') : '—'}</td>
                        <td className={`px-3 py-2 hidden sm:table-cell whitespace-nowrap ${doc.dueDate && new Date(doc.dueDate) < new Date(new Date().toDateString()) ? 'text-red-400 font-medium' : 'text-slate-400'}`}>{doc.dueDate ? new Date(doc.dueDate).toLocaleDateString('es-VE') : '—'}</td>
                        <td className="px-3 py-2 text-right text-white font-mono">${fmt(doc.amountUsd)}</td>
                        <td className="px-3 py-2 text-right text-slate-400 font-mono">{fmt(doc.amountBsHistoric)}</td>
                        <td className="px-3 py-2 text-right text-amber-400 font-mono">${fmt(doc.balanceUsd)}</td>
                        <td className="px-3 py-2 text-center">
                          <button
                            onClick={() => addDoc(doc)}
                            className="p-1 hover:bg-green-500/20 rounded text-green-400 hover:text-green-300 transition-colors"
                          >
                            <ArrowRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {/* Total de la deuda con esta entidad */}
            <div className="px-4 py-3 border-t border-slate-700/50 flex items-center justify-between bg-slate-900/40">
              <span className="text-xs text-slate-400 uppercase tracking-wider">
                Total de la deuda {isCollection ? '(por cobrar)' : '(por pagar)'}
              </span>
              <span className="text-base font-bold text-amber-400 font-mono">${fmt(totalDebtUsd)}</span>
            </div>
          </div>

          {/* Right: Selected documents */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50">
              <h3 className="text-sm font-semibold text-slate-300">Documentos a cancelar</h3>
              <p className="text-xs text-slate-500">{selectedDocs.length} seleccionado{selectedDocs.length !== 1 ? 's' : ''}</p>
            </div>
            {selectedDocs.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-sm">
                Seleccione documentos de la lista izquierda
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-800">
                    <tr className="border-b border-slate-700/50">
                      <th className="px-3 py-2"></th>
                      <th className="text-left px-3 py-2 text-slate-500">Documento</th>
                      <th className="text-right px-3 py-2 text-slate-500">Monto USD</th>
                      <th className="text-right px-3 py-2 text-slate-500">Bs hist.</th>
                      <th className="text-right px-3 py-2 text-slate-500">Bs hoy</th>
                      <th className="text-center px-3 py-2 text-slate-500">Signo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDocs.map((doc) => (
                      <tr
                        key={doc.id}
                        className={`border-b border-slate-700/20 ${
                          doc.sign === 1 ? 'bg-green-500/5' : 'bg-red-500/5'
                        }`}
                      >
                        <td className="px-3 py-2">
                          <button
                            onClick={() => removeDoc(doc)}
                            className="p-1 hover:bg-red-500/20 rounded text-red-400 hover:text-red-300 transition-colors"
                          >
                            <ArrowLeft size={14} />
                          </button>
                        </td>
                        <td className="px-3 py-2 text-slate-300 font-mono">
                          {doc.description}
                          {doc.reference && (
                            <span className="block text-[10px] text-slate-500">Ref: {doc.reference}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <MoneyInput
                            value={doc.selectedAmountUsd}
                            onValueChange={(n) => updateAmount(doc.id, n)}
                            className="w-20 bg-slate-700 border border-slate-600 text-white text-right rounded px-1.5 py-0.5 text-xs font-mono"
                          />
                        </td>
                        <td className="px-3 py-2 text-right text-slate-400 font-mono">
                          {fmt(doc.amountBsHistoric * (doc.selectedAmountUsd / doc.amountUsd || 0))}
                        </td>
                        <td className="px-3 py-2 text-right text-white font-mono">{fmt(doc.amountBsToday)}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`text-xs font-bold ${doc.sign === 1 ? 'text-green-400' : 'text-red-400'}`}>
                            {doc.sign === 1 ? '+' : '-'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 3: Summary */}
      {selectedDocs.length > 0 && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Resumen</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: Totals */}
            <div className="space-y-3 font-mono text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Total USD:</span>
                <span className="text-white font-medium">${fmt(Math.abs(totalUsd))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Bs historico:</span>
                <span className="text-slate-300">{fmt(Math.abs(totalBsHistoric))} Bs</span>
              </div>
              <div className="border-t border-slate-700/50 pt-3 flex justify-between">
                <span className="text-slate-400">Tasa del dia:</span>
                <span className="text-white">{fmtRate(rate)} Bs/$</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Bs a tasa hoy:</span>
                <span className="text-white">{fmt(Math.abs(totalBsToday))} Bs</span>
              </div>
              {hasDifferential && (
                <div className={`flex justify-between px-3 py-2 rounded-lg ${
                  differentialBs > 0 ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-green-500/10 border border-green-500/20'
                }`}>
                  <span className={differentialBs > 0 ? 'text-amber-400' : 'text-green-400'}>
                    Diferencial cambiario:
                  </span>
                  <span className={`font-medium ${differentialBs > 0 ? 'text-amber-400' : 'text-green-400'}`}>
                    {differentialBs > 0 ? '+' : ''}{fmt(differentialBs)} Bs
                  </span>
                </div>
              )}
              <div className="border-t border-slate-700/50 pt-3 flex justify-between text-base">
                <span className="text-white font-semibold">SALDO NETO:</span>
                <span className="text-white font-bold">${fmt(Math.abs(totalUsd))}</span>
              </div>
            </div>

            {/* Right: Action indicator */}
            <div className="flex flex-col items-center justify-center">
              <div className={`px-6 py-4 rounded-xl border-2 text-center ${
                totalUsd >= 0
                  ? 'border-green-500/40 bg-green-500/10'
                  : 'border-red-500/40 bg-red-500/10'
              }`}>
                <p className={`text-lg font-bold ${totalUsd >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {isCollection
                    ? (totalUsd >= 0 ? 'SE COBRA AL CLIENTE' : 'SE DEVUELVE AL CLIENTE')
                    : (totalUsd >= 0 ? 'SE PAGA AL PROVEEDOR' : 'EL PROVEEDOR DEBE')
                  }
                </p>
                <p className="text-2xl font-bold text-white mt-1 font-mono">
                  ${fmt(Math.abs(totalUsd))}
                </p>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-slate-500">Notas</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full mt-1 bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm"
              placeholder="Notas opcionales..."
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={saveDraft}
              disabled={saving || !editLoaded}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
              {editId ? 'Guardar cambios' : 'Guardar borrador'}
            </button>
            <button
              onClick={openPayModal}
              disabled={saving || !editLoaded}
              className={`flex items-center gap-2 px-5 py-2.5 text-white rounded-lg font-medium transition-colors disabled:opacity-50 ${
                isCollection
                  ? 'bg-green-600 hover:bg-green-500'
                  : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              {saving ? <Loader2 className="animate-spin" size={16} /> : <CreditCard size={16} />}
              Procesar recibo
            </button>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
              <h3 className="text-lg font-semibold text-white">
                {isCollection ? 'Cobrar recibo' : 'Pagar recibo'} {draftNumber}
              </h3>
              <button onClick={() => setPayModalOpen(false)} className="text-slate-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Summary in modal */}
              <div className="bg-slate-700/50 rounded-lg p-3 space-y-1 font-mono text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Saldo neto:</span>
                  <span className="text-white font-bold">${fmt(Math.abs(totalUsd))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tasa:</span>
                  <span className="text-slate-300">{fmtRate(rate)} Bs/$</span>
                </div>
              </div>

              {isCollection && totalUsd < 0 && (
                <p className="text-xs text-amber-400">
                  Total negativo: este recibo registra una salida de dinero (reintegro al cliente).
                  Los pagos indican cómo se devuelve el dinero; si seleccionas sesión de caja, se registrará el egreso.
                </p>
              )}

              {/* Cash session selector */}
              {openSessions.length > 0 && (
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Sesion de caja</label>
                  <select
                    value={selectedSessionId}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="w-full bg-slate-700 border border-slate-600 text-slate-200 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Sin caja --</option>
                    {openSessions.map((s) => (
                      <option key={s.id} value={s.id}>{s.cashRegister.name} — {s.openedBy.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Payment lines */}
              {paymentLines.map((line, idx) => (
                <div key={idx} className="bg-slate-700/30 border border-slate-600/50 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">Pago {idx + 1}</span>
                    {paymentLines.length > 1 && (
                      <button onClick={() => removePaymentLine(idx)} className="text-red-400 hover:text-red-300">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <select
                    value={line.methodId}
                    onChange={(e) => updatePaymentLine(idx, 'methodId', e.target.value)}
                    className="w-full bg-slate-700 border border-slate-600 text-slate-200 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">Seleccionar metodo</option>
                    {flatMethods.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500">USD</label>
                      <MoneyInput
                        value={line.amountUsd}
                        onValueChange={(n) => updatePaymentLine(idx, 'amountUsd', n)}
                        className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500">Bs</label>
                      <MoneyInput
                        value={line.amountBs}
                        onValueChange={(n) => updatePaymentLine(idx, 'amountBs', n)}
                        className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={line.reference}
                    onChange={(e) => updatePaymentLine(idx, 'reference', e.target.value)}
                    onBlur={() => line.checkDuplicateRef && checkRefDuplicate(line.methodId, line.reference)}
                    placeholder="Referencia (opcional)"
                    className="w-full bg-slate-700 border border-slate-600 text-white rounded-lg px-3 py-2 text-sm"
                  />
                  {/* Alerta de referencia ya registrada (posible cobro doble). Informativa. */}
                  {line.checkDuplicateRef && (() => {
                    const matches = refDupCache[refDupKey(line.methodId, line.reference)];
                    if (!matches || matches.length === 0) return null;
                    return (
                      <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1.5">
                        <p className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                          <AlertTriangle size={12} /> Referencia ya registrada{matches.length > 1 ? ` (${matches.length} veces)` : ''}
                        </p>
                        {matches.slice(0, 3).map((m, i) => (
                          <p key={i} className="text-[11px] text-amber-300/90">
                            {m.source}{m.docNumber ? ` ${m.docNumber}` : ''} · Bs {(m.amountBs || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {new Date(m.createdAt).toLocaleString('es-VE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        ))}
                        <p className="text-[10px] text-amber-300/70 mt-0.5">Verifica que no sea el mismo pago antes de continuar.</p>
                      </div>
                    );
                  })()}
                </div>
              ))}

              <button
                onClick={addPaymentLine}
                className="w-full text-sm text-slate-400 hover:text-white py-2 border border-dashed border-slate-600 rounded-lg hover:border-slate-400 transition-colors"
              >
                + Agregar otro metodo de pago
              </button>

              {/* Total payments */}
              <div className="bg-slate-700/50 rounded-lg p-3 font-mono text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Total pagos:</span>
                  <span className="text-white">${fmt(paymentLines.reduce((s, l) => s + l.amountUsd, 0))}</span>
                </div>
              </div>

              {/* Sobrepago -> anticipo. Aparece solo si los pagos exceden el saldo. */}
              {(() => {
                const netAbs = Math.abs(Math.round(totalUsd * 100) / 100);
                const paid = Math.round(paymentLines.reduce((s, l) => s + (l.amountUsd || 0), 0) * 100) / 100;
                const excess = Math.round((paid - netAbs) * 100) / 100;
                if (excess <= 0.01) return null;
                return (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                    <div className="flex justify-between text-sm font-mono">
                      <span className="text-amber-300">Excedente:</span>
                      <span className="text-amber-300 font-bold">${fmt(excess)}</span>
                    </div>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={registerExcess}
                        onChange={(e) => setRegisterExcess(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-slate-600 bg-slate-700 text-amber-500"
                      />
                      <span className="text-xs text-amber-200">
                        Registrar excedente como <b>anticipo {isCollection ? 'a favor del cliente' : 'al proveedor'}</b> (${fmt(excess)}). Quedara pendiente para aplicar mas adelante.
                      </span>
                    </label>
                  </div>
                );
              })()}

              <button
                onClick={processReceipt}
                disabled={processing || paymentLines.every((l) => !l.methodId)}
                className={`w-full flex items-center justify-center gap-2 py-3 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 ${
                  isCollection ? 'bg-green-600 hover:bg-green-500' : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                {processing ? <Loader2 className="animate-spin" size={18} /> : <CreditCard size={18} />}
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
