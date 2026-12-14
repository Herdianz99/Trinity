'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, UserCheck, Save, Loader2, ChevronLeft, ChevronRight,
  ExternalLink, DollarSign, X, Search, LogOut,
  Award, Clock, AlertTriangle, CalendarClock, UserPlus,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import SeniatModal from '@/components/seniat-modal';
import CustomerPortalAccess from '@/components/customer-portal-access';
import CustomerLocationField from '@/components/customer-location-field';

interface Customer {
  id: string; code: string | null; name: string; documentType: string; rif: string | null;
  phone: string | null; email: string | null; address: string | null;
  creditLimit: number; creditDays: number; isActive: boolean;
  minOrderUsd?: number;
  latitude?: number | null; longitude?: number | null; locationAccuracyM?: number | null; locationUpdatedAt?: string | null;
  isGroupCompany?: boolean;
  isEmployee?: boolean;
  isCrucesServicios?: boolean;
  creditAuthorizedBy?: string | null;
  creditReviewedAt?: string | null;
  createdBy?: { id: string; name: string } | null;
  createdAt?: string;
  pendingDebt: number; availableCredit: number;
  invoices: { id: string; number: string; status: string; totalUsd: number; totalBs: number; createdAt: string }[];
}
interface Receivable {
  id: string; amountUsd: number; balanceUsd: number; dueDate: string | null;
  status: string; invoice: { id: string; number: string };
}
interface CreditAnalysis {
  rating: 'SIN_HISTORIAL' | 'EN_MORA' | 'EXCELENTE' | 'BUENO' | 'REGULAR' | 'LENTO';
  creditDays: number;
  totalCount: number; paidCount: number; pendingCount: number; overdueCount: number;
  onTimeCount: number; lateCount: number;
  onTimeRate: number | null;
  avgDaysToPay: number | null; avgDaysLate: number | null; maxDaysLate: number | null;
  currentOverdueUsd: number; currentMaxOverdueDays: number;
  totalCreditUsd: number; totalPaidUsd: number;
}
interface CxCData {
  totalDebt: number; totalOverdue: number; availableCredit: number;
  analysis?: CreditAnalysis;
  receivables: Receivable[];
}

const INV_BADGES: Record<string, string> = {
  PENDING: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  PAID: 'text-green-400 border-green-500/30 bg-green-500/10',
  PARTIAL_RETURN: 'text-orange-400 border-orange-500/30 bg-orange-500/10',
  RETURNED: 'text-red-400 border-red-500/30 bg-red-500/10',
  CANCELLED: 'text-slate-400 border-slate-500/30 bg-slate-500/10',
};

const INV_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PAID: 'Pagada',
  PARTIAL_RETURN: 'Dev. Parcial',
  RETURNED: 'Devuelta',
  CANCELLED: 'Cancelada',
};

const RATING_META: Record<string, { label: string; desc: string; box: string; text: string; badge: string }> = {
  EXCELENTE: { label: 'Excelente pagador', desc: 'Salda a tiempo de forma consistente.', box: 'border-emerald-500/30 bg-emerald-500/10', text: 'text-emerald-400', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  BUENO:     { label: 'Buen pagador',      desc: 'Cumple casi siempre con los plazos.', box: 'border-green-500/30 bg-green-500/10', text: 'text-green-400', badge: 'bg-green-500/20 text-green-300 border-green-500/30' },
  REGULAR:   { label: 'Pagador regular',   desc: 'Se atrasa con cierta frecuencia.', box: 'border-amber-500/30 bg-amber-500/10', text: 'text-amber-400', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  LENTO:     { label: 'Pagador lento',     desc: 'Suele pagar despues del vencimiento.', box: 'border-orange-500/30 bg-orange-500/10', text: 'text-orange-400', badge: 'bg-orange-500/20 text-orange-300 border-orange-500/30' },
  EN_MORA:   { label: 'En mora',           desc: 'Tiene saldo vencido por mas de 30 dias.', box: 'border-red-500/30 bg-red-500/10', text: 'text-red-400', badge: 'bg-red-500/20 text-red-300 border-red-500/30' },
  SIN_HISTORIAL: { label: 'Sin historial de credito', desc: 'Aun no tiene ventas a credito saldadas para evaluar.', box: 'border-slate-600/40 bg-slate-800/40', text: 'text-slate-300', badge: 'bg-slate-600/30 text-slate-300 border-slate-600/40' },
};

function Stat({ label, value, tone = 'text-white' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-slate-700/50 bg-slate-800/30 px-3 py-2.5">
      <p className="text-[11px] text-slate-500 leading-tight mb-1">{label}</p>
      <p className={`text-base font-bold font-mono ${tone}`}>{value}</p>
    </div>
  );
}

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [cxc, setCxc] = useState<CxCData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Active tab + lazy loading
  const [activeTab, setActiveTab] = useState('info');

  // Form
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Vendedores para "Vendedor asignado" (los pedidos del portal del cliente llevan ese vendedor).
  const [sellers, setSellers] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    fetch('/api/proxy/sellers?isActive=true')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSellers(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  // Invoices pagination (server-side)
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invPage, setInvPage] = useState(1);
  const [invTotalPages, setInvTotalPages] = useState(0);
  const [invLoading, setInvLoading] = useState(false);

  // CxC pagination (client-side)
  const [cxcPage, setCxcPage] = useState(1);
  const [cxcLoading, setCxcLoading] = useState(false);

  // SENIAT lookup
  const [seniatOpen, setSeniatOpen] = useState(false);

  // Duplicate RIF warning
  const [rifWarning, setRifWarning] = useState('');

  // Permiso para editar el credito (MANAGE_CUSTOMER_CREDIT o ADMIN)
  const [canEditCredit, setCanEditCredit] = useState(false);
  // Solo ADMIN puede editar el cliente por defecto (contado).
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    fetch('/api/proxy/auth/me').then(r => r.json()).then(u => {
      setCanEditCredit(u.role === 'ADMIN' || (u.permissions || []).includes('MANAGE_CUSTOMER_CREDIT'));
      setIsAdmin(u.role === 'ADMIN');
    }).catch(() => {});
  }, []);

  function handleSeniatResult(data: { name: string; documentType: string; documentNumber: string }) {
    setForm((f: any) => ({
      ...f,
      name: data.name,
      documentType: data.documentType || f.documentType,
      rif: data.documentNumber || f.rif,
    }));
    setSaveMsg({ type: 'success', text: 'Datos importados del SENIAT correctamente' });
  }

  // Pay receivable
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('TRANSFERENCIA');
  const [payRef, setPayRef] = useState('');
  const [processingPay, setProcessingPay] = useState(false);

  const fetchCustomer = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/proxy/customers/${id}`);
      if (!res.ok) throw new Error('Cliente no encontrado');
      const data = await res.json();
      setCustomer(data);
      setForm({
        name: data.name, documentType: data.documentType || 'V',
        rif: data.rif || '', phone: data.phone || '', email: data.email || '',
        address: data.address || '', creditLimit: data.creditLimit, creditDays: data.creditDays,
        isGroupCompany: data.isGroupCompany ?? false,
        isEmployee: data.isEmployee ?? false,
        isCrucesServicios: data.isCrucesServicios ?? false,
        creditAuthorizedBy: data.creditAuthorizedBy || '',
        sellerId: data.sellerId || '',
        minOrderUsd: data.minOrderUsd ?? 0,
        latitude: data.latitude ?? null, longitude: data.longitude ?? null, locationAccuracyM: data.locationAccuracyM ?? null,
      });
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }, [id]);

  const fetchInvoices = useCallback(async () => {
    setInvLoading(true);
    try {
      const res = await fetch(`/api/proxy/invoices?customerId=${id}&page=${invPage}&limit=20`);
      if (res.ok) {
        const data = await res.json();
        setInvoices(data.data || []);
        setInvTotalPages(data.totalPages || Math.ceil((data.total || 0) / 20));
      }
    } catch { /* ignore */ } finally { setInvLoading(false); }
  }, [id, invPage]);

  const fetchCxc = useCallback(async () => {
    setCxcLoading(true);
    try {
      const res = await fetch(`/api/proxy/receivables/customer/${id}`);
      if (res.ok) setCxc(await res.json());
    } catch { /* ignore */ } finally { setCxcLoading(false); }
  }, [id]);

  useEffect(() => { fetchCustomer(); }, [fetchCustomer]);

  useEffect(() => {
    if (customer) document.title = `${customer.code ? customer.code + ' - ' : ''}${customer.name} | Trinity ERP`;
  }, [customer]);

  // Lazy load: invoices when sales tab is active
  useEffect(() => {
    if (activeTab === 'sales') fetchInvoices();
  }, [activeTab, invPage, fetchInvoices]);

  // Lazy load: CxC when cxc tab is active
  useEffect(() => {
    if (activeTab === 'cxc') fetchCxc();
  }, [activeTab, fetchCxc]);

  // Check for duplicate RIF on edit
  useEffect(() => {
    const rif = form.rif?.replace(/[-\s]/g, '') || '';
    if (rif.length < 5) { setRifWarning(''); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/proxy/customers?search=${encodeURIComponent(rif)}&limit=5&isActive=true`);
        const data = await res.json();
        const match = (data.data || []).find((c: any) =>
          c.id !== id && c.rif && c.rif.replace(/[-\s]/g, '').toUpperCase() === rif.toUpperCase()
          && c.documentType === (form.documentType || 'V')
        );
        setRifWarning(match ? `Ya existe otro cliente con este documento: ${match.name}` : '');
      } catch { setRifWarning(''); }
    }, 500);
    return () => clearTimeout(t);
  }, [form.rif, form.documentType, id]);

  async function handleSave(e?: React.FormEvent): Promise<boolean> {
    if (e) e.preventDefault();
    if (!String(form.rif || '').trim()) {
      setSaveMsg({ type: 'error', text: 'El RIF / Documento del cliente es obligatorio' }); return false;
    }
    if (canEditCredit) {
      if (Number(form.creditLimit) > 0 && (!Number(form.creditDays) || Number(form.creditDays) <= 0)) {
        setSaveMsg({ type: 'error', text: 'Con limite de credito, los dias de credito son obligatorios' }); return false;
      }
      if (Number(form.creditLimit) > 0 && !String(form.creditAuthorizedBy || '').trim()) {
        setSaveMsg({ type: 'error', text: 'Con limite de credito, "Autorizado por" es obligatorio' }); return false;
      }
    }
    setSaving(true); setSaveMsg(null);
    try {
      const payload: any = { ...form, sellerId: form.sellerId || null, minOrderUsd: Number(form.minOrderUsd) || 0 };
      if (canEditCredit) {
        payload.creditLimit = Number(form.creditLimit);
        payload.creditDays = Number(form.creditDays);
        payload.creditAuthorizedBy = String(form.creditAuthorizedBy || '').trim() || null;
      } else {
        // Sin permiso de credito, no enviar campos de credito para que pueda editar el resto de la ficha.
        delete payload.creditLimit;
        delete payload.creditDays;
        delete payload.creditAuthorizedBy;
      }
      const res = await fetch(`/api/proxy/customers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveMsg({ type: 'success', text: 'Cliente actualizado' });
        fetchCustomer();
        return true;
      } else {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error');
      }
    } catch (err: any) { setSaveMsg({ type: 'error', text: err.message }); return false; } finally { setSaving(false); }
  }

  async function handleSaveAndExit() {
    const ok = await handleSave();
    if (ok) router.push('/sales/customers');
  }

  async function handlePay() {
    if (!payingId) return;
    setProcessingPay(true);
    try {
      const res = await fetch(`/api/proxy/receivables/${payingId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountUsd: parseFloat(payAmount), method: payMethod, reference: payRef || undefined }),
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.message || 'Error'); }
      setPayingId(null);
      setSaveMsg({ type: 'success', text: 'Cobro registrado' });
      fetchCxc();
    } catch (err: any) { setSaveMsg({ type: 'error', text: err.message }); } finally { setProcessingPay(false); }
  }

  function fmtDate(iso: string) {
    const d = new Date(iso);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  }

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-green-500" size={32} /></div>;
  if (error || !customer) return (
    <div className="text-center py-20">
      <p className="text-red-400 mb-4">{error || 'Cliente no encontrado'}</p>
      <button onClick={() => router.push('/sales/customers')} className="btn-secondary">Volver a clientes</button>
    </div>
  );

  // CxC client-side pagination
  const cxcPerPage = 20;
  const cxcFiltered = cxc?.receivables?.filter(r => r.status !== 'PAID') || [];
  const cxcTotalPages = Math.ceil(cxcFiltered.length / cxcPerPage);
  const pagedCxc = cxcFiltered.slice((cxcPage - 1) * cxcPerPage, cxcPage * cxcPerPage);

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <button onClick={() => router.push('/sales/customers')} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
          <ArrowLeft size={20} />
        </button>
        <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
          <UserCheck className="text-green-400" size={22} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            {customer.code && <span className="font-mono text-xs text-slate-400 px-2 py-0.5 rounded-md border border-slate-700 bg-slate-800/60">{customer.code}</span>}
            <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          </div>
          <p className="text-slate-400 text-sm">{customer.documentType}-{customer.rif || '—'}</p>
        </div>
      </div>

      {saveMsg && (
        <div className={`mb-4 p-3 rounded-lg border text-sm ${saveMsg.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {saveMsg.text}
        </div>
      )}

      <Tabs defaultValue="info" onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="info">Informacion General</TabsTrigger>
          <TabsTrigger value="sales">Ventas</TabsTrigger>
          <TabsTrigger value="cxc">Cuentas por cobrar</TabsTrigger>
        </TabsList>

        {/* ═══ TAB: Info ═══ */}
        <TabsContent value="info">
          <div className="card p-4 mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-green-500/10 border border-green-500/20">
                <UserPlus className="text-green-400" size={16} />
              </div>
              <div>
                <span className="text-slate-500 text-xs block leading-none mb-0.5">Registrado por</span>
                <span className="text-slate-200 font-medium">
                  {customer.createdBy?.name || <span className="text-slate-500 italic">No registrado</span>}
                </span>
              </div>
            </div>
            {customer.createdAt && (
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-slate-700/40 border border-slate-600/40">
                  <CalendarClock className="text-slate-400" size={16} />
                </div>
                <div>
                  <span className="text-slate-500 text-xs block leading-none mb-0.5">Fecha de registro</span>
                  <span className="text-slate-200 font-medium">{fmtDate(customer.createdAt)}</span>
                </div>
              </div>
            )}
            {!customer.createdBy && (
              <span className="text-xs text-slate-500">
                Los clientes creados antes de esta funcion no tienen autor registrado; los nuevos si.
              </span>
            )}
          </div>
          <form onSubmit={handleSave} className="card p-6 space-y-4">
            {(customer as any).isDefaultCustomer && !isAdmin && (
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 text-sm">
                <strong>Cliente por defecto (contado).</strong> No se puede editar ni eliminar para que no se
                dañe la configuración de ventas. Si necesitas facturar a otro cliente, crea uno nuevo. (Solo un
                administrador puede editarlo.)
              </div>
            )}
            <fieldset disabled={(customer as any).isDefaultCustomer && !isAdmin} className="space-y-4 disabled:opacity-60">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Nombre *</label>
              <input type="text" value={form.name || ''} onChange={e => setForm((f: any) => ({ ...f, name: e.target.value }))} className="input-field !py-2 text-sm" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">RIF / Documento *</label>
                <div className="flex gap-2">
                  <input type="text" value={form.rif || ''} onChange={e => setForm((f: any) => ({ ...f, rif: e.target.value }))} className="input-field !py-2 text-sm flex-1" placeholder="J-12345678-9" />
                  <button
                    type="button"
                    onClick={() => setSeniatOpen(true)}
                    className="btn-secondary !py-2 text-xs flex items-center gap-1.5 whitespace-nowrap"
                    title="Consultar SENIAT"
                  >
                    <Search size={14} />
                    SENIAT
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Tipo Doc.</label>
                <select value={form.documentType || 'V'} onChange={e => setForm((f: any) => ({ ...f, documentType: e.target.value }))} className="input-field !py-2 text-sm">
                  {['V', 'E', 'J', 'G', 'C', 'P'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            {rifWarning && (
              <div className="p-2.5 rounded-lg border text-xs bg-amber-500/10 border-amber-500/20 text-amber-400">
                {rifWarning}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Telefono</label>
                <input type="text" value={form.phone || ''} onChange={e => setForm((f: any) => ({ ...f, phone: e.target.value }))} className="input-field !py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Email</label>
                <input type="email" value={form.email || ''} onChange={e => setForm((f: any) => ({ ...f, email: e.target.value }))} className="input-field !py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Direccion</label>
              <input type="text" value={form.address || ''} onChange={e => setForm((f: any) => ({ ...f, address: e.target.value }))} className="input-field !py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Limite de Credito USD</label>
                <input type="number" value={form.creditLimit ?? 0} disabled={!canEditCredit} onChange={e => setForm((f: any) => ({ ...f, creditLimit: Number(e.target.value) }))} className="input-field !py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed" min="0" step="0.01" />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Dias de Credito {Number(form.creditLimit) > 0 && <span className="text-red-400">*</span>}</label>
                <input type="number" value={form.creditDays ?? 0} disabled={!canEditCredit} onChange={e => setForm((f: any) => ({ ...f, creditDays: Number(e.target.value) }))} className="input-field !py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed" min="0" />
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Autorizado por {Number(form.creditLimit) > 0 && <span className="text-red-400">*</span>}</label>
              <input type="text" value={form.creditAuthorizedBy || ''} disabled={!canEditCredit} onChange={e => setForm((f: any) => ({ ...f, creditAuthorizedBy: e.target.value }))} className="input-field !py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed" placeholder="Quien aprobo la linea de credito" />
              {customer.creditReviewedAt && (
                <p className="text-xs text-slate-500 mt-1">Credito analizado: {fmtDate(customer.creditReviewedAt)}</p>
              )}
            </div>
            {!canEditCredit && (
              <p className="text-xs text-amber-400">Solo administracion puede editar el credito del cliente.</p>
            )}
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Vendedor asignado</label>
              <select value={form.sellerId || ''} onChange={e => setForm((f: any) => ({ ...f, sellerId: e.target.value }))} className="input-field !py-2 text-sm">
                <option value="">Sin vendedor asignado</option>
                {sellers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <p className="text-xs text-slate-500 mt-1">Se asigna a los pedidos del portal y se pre-selecciona en los recibos de cobro del cliente.</p>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Pedido minimo en el portal (USD)</label>
              <input type="number" value={form.minOrderUsd ?? 0} onChange={e => setForm((f: any) => ({ ...f, minOrderUsd: e.target.value === '' ? '' : Number(e.target.value) }))} className="input-field !py-2 text-sm" min="0" step="0.01" />
              <p className="text-xs text-slate-500 mt-1">El cliente no podra guardar pedidos por debajo de este monto (precio de lista). 0 = sin minimo.</p>
            </div>
            <CustomerLocationField
              value={{
                latitude: form.latitude ?? null, longitude: form.longitude ?? null, locationAccuracyM: form.locationAccuracyM ?? null,
                // La fecha solo vale si las coordenadas son las guardadas.
                locationUpdatedAt: form.latitude === customer.latitude && form.longitude === customer.longitude ? customer.locationUpdatedAt : null,
              }}
              onChange={(v) => setForm((f: any) => ({ ...f, latitude: v.latitude, longitude: v.longitude, locationAccuracyM: v.locationAccuracyM }))}
            />
            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-700/50 bg-slate-800/30 cursor-pointer hover:border-amber-500/30 transition-colors">
              <input
                type="checkbox"
                checked={form.isGroupCompany ?? false}
                onChange={e => setForm((f: any) => ({ ...f, isGroupCompany: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500"
              />
              <span>
                <span className="text-sm text-slate-200 block">Empresa del grupo</span>
                <span className="text-xs text-slate-500">
                  Sus facturas se muestran en el reporte de comisiones pero no generan comision para el vendedor.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-700/50 bg-slate-800/30 cursor-pointer hover:border-amber-500/30 transition-colors">
              <input
                type="checkbox"
                checked={form.isEmployee ?? false}
                onChange={e => setForm((f: any) => ({ ...f, isEmployee: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500"
              />
              <span>
                <span className="text-sm text-slate-200 block">Es empleado</span>
                <span className="text-xs text-slate-500">
                  Marca al cliente como empleado (para reportes / cobro por sueldo).
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-700/50 bg-slate-800/30 cursor-pointer hover:border-amber-500/30 transition-colors">
              <input
                type="checkbox"
                checked={form.isCrucesServicios ?? false}
                onChange={e => setForm((f: any) => ({ ...f, isCrucesServicios: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500"
              />
              <span>
                <span className="text-sm text-slate-200 block">Cruces / Servicios</span>
                <span className="text-xs text-slate-500">
                  Marca al cliente como cuenta de cruces o servicios (se separa en Cuentas por Cobrar y Recordatorios).
                </span>
              </span>
            </label>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-700/50">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveAndExit}
                className="btn-secondary !py-2.5 text-sm flex items-center gap-2"
              >
                {saving ? <Loader2 className="animate-spin" size={16} /> : <LogOut size={16} />}
                Guardar y salir
              </button>
              <button type="submit" disabled={saving} className="btn-primary !py-2.5 text-sm flex items-center gap-2">
                {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                Guardar cambios
              </button>
            </div>
            </fieldset>
          </form>
          <CustomerPortalAccess customerId={id} defaultEmail={customer.email} />
        </TabsContent>

        {/* ═══ TAB: Ventas ═══ */}
        <TabsContent value="sales">
          <div className="card overflow-hidden">
            {invLoading ? (
              <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-green-500" size={24} /></div>
            ) : (
              <>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">Numero</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">Fecha</th>
                      <th className="text-right px-4 py-3 text-slate-400 font-medium">Total USD</th>
                      <th className="text-right px-4 py-3 text-slate-400 font-medium hidden md:table-cell">Total Bs</th>
                      <th className="text-center px-4 py-3 text-slate-400 font-medium">Estado</th>
                      <th className="text-center px-4 py-3 text-slate-400 font-medium w-24"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.length === 0 ? (
                      <tr><td colSpan={6} className="text-center py-8 text-slate-500">Sin facturas registradas</td></tr>
                    ) : invoices.map((inv: any) => (
                      <tr key={inv.id} className="border-b border-slate-700/30 hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-mono text-green-400">{inv.number || 'Sin numero'}</td>
                        <td className="px-4 py-3 text-slate-300">{fmtDate(inv.createdAt)}</td>
                        <td className="px-4 py-3 text-right font-mono text-white">${inv.totalUsd?.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300 hidden md:table-cell">{inv.totalBs ? `Bs ${inv.totalBs.toFixed(2)}` : '—'}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${INV_BADGES[inv.status] || INV_BADGES.PENDING}`}>
                            {INV_STATUS_LABELS[inv.status] || inv.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button onClick={() => router.push(`/sales/invoices/${inv.id}`)} className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 mx-auto">
                            Ver factura <ExternalLink size={10} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {invTotalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/50">
                    <span className="text-sm text-slate-400">Pagina {invPage} de {invTotalPages}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setInvPage(p => Math.max(1, p - 1))} disabled={invPage <= 1} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30"><ChevronLeft size={16} /></button>
                      <button onClick={() => setInvPage(p => Math.min(invTotalPages, p + 1))} disabled={invPage >= invTotalPages} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30"><ChevronRight size={16} /></button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </TabsContent>

        {/* ═══ TAB: CxC ═══ */}
        <TabsContent value="cxc">
          {cxcLoading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-green-500" size={24} /></div>
          ) : cxc ? (
            <div className="space-y-4">
              {cxc.analysis && (() => {
                const a = cxc.analysis!;
                const m = RATING_META[a.rating] || RATING_META.SIN_HISTORIAL;
                const hasHistory = a.rating !== 'SIN_HISTORIAL';
                const RatingIcon = a.rating === 'EN_MORA' ? AlertTriangle : a.rating === 'SIN_HISTORIAL' ? Clock : Award;
                return (
                  <div className={`card p-5 border ${m.box}`}>
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl border ${m.box}`}>
                          <RatingIcon className={m.text} size={22} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-bold text-white">Analisis de credito</h3>
                            <span className={`text-xs px-2 py-0.5 rounded-full border ${m.badge}`}>{m.label}</span>
                          </div>
                          <p className="text-sm text-slate-400">{m.desc}</p>
                        </div>
                      </div>
                      {a.onTimeRate !== null && (
                        <div className="text-right">
                          <p className={`text-3xl font-bold font-mono ${m.text}`}>{a.onTimeRate}%</p>
                          <p className="text-xs text-slate-500">pagos a tiempo</p>
                        </div>
                      )}
                    </div>

                    {hasHistory ? (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                          <Stat label="A tiempo / atrasados" value={`${a.onTimeCount} / ${a.lateCount}`} />
                          <Stat label="Dias prom. en pagar" value={a.avgDaysToPay != null ? `${a.avgDaysToPay} d` : '—'} />
                          <Stat label="Atraso promedio" value={a.avgDaysLate != null ? `${a.avgDaysLate} d` : 'Sin atrasos'} tone={a.avgDaysLate != null ? 'text-amber-400' : 'text-emerald-400'} />
                          <Stat label="Peor atraso" value={a.maxDaysLate != null ? `${a.maxDaysLate} d` : '—'} tone={a.maxDaysLate != null ? 'text-orange-400' : 'text-white'} />
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                          <Stat label="CxC saldadas" value={`${a.paidCount} de ${a.totalCount}`} />
                          <Stat label="Total a credito" value={`$${a.totalCreditUsd.toFixed(2)}`} />
                          <Stat label="Total pagado" value={`$${a.totalPaidUsd.toFixed(2)}`} tone="text-emerald-400" />
                          <Stat
                            label={a.currentOverdueUsd > 0 ? `Vencido hoy (${a.currentMaxOverdueDays} d)` : 'Vencido hoy'}
                            value={`$${a.currentOverdueUsd.toFixed(2)}`}
                            tone={a.currentOverdueUsd > 0 ? 'text-red-400' : 'text-emerald-400'}
                          />
                        </div>
                        {a.creditDays > 0 && (
                          <p className="text-xs text-slate-500 mt-3">
                            Plazo de credito acordado: <span className="text-slate-300 font-medium">{a.creditDays} dias</span>.
                            La puntualidad se mide contra la fecha de vencimiento de cada cuenta.
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-slate-400 mt-3">
                        Este cliente aun no tiene cuentas por cobrar a credito saldadas, por lo que no hay
                        historial suficiente para evaluar su puntualidad de pago.
                        {a.pendingCount > 0 && ` Tiene ${a.pendingCount} cuenta(s) pendiente(s) en curso.`}
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-3">
                <div className="card p-4 text-center">
                  <p className="text-xs text-slate-500">Deuda Total</p>
                  <p className="text-lg font-bold text-amber-400 font-mono">${cxc.totalDebt?.toFixed(2)}</p>
                </div>
                <div className="card p-4 text-center">
                  <p className="text-xs text-slate-500">Total Vencido</p>
                  <p className="text-lg font-bold text-red-400 font-mono">${cxc.totalOverdue?.toFixed(2)}</p>
                </div>
                <div className="card p-4 text-center">
                  <p className="text-xs text-slate-500">Credito Disponible</p>
                  <p className={`text-lg font-bold font-mono ${cxc.availableCredit > 0 ? 'text-green-400' : 'text-red-400'}`}>${cxc.availableCredit?.toFixed(2)}</p>
                </div>
              </div>

              <div className="card overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">Factura</th>
                      <th className="text-right px-4 py-3 text-slate-400 font-medium">Monto</th>
                      <th className="text-right px-4 py-3 text-slate-400 font-medium">Saldo</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium hidden md:table-cell">Vencimiento</th>
                      <th className="text-center px-4 py-3 text-slate-400 font-medium">Estado</th>
                      <th className="text-center px-4 py-3 text-slate-400 font-medium w-24"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedCxc.length === 0 ? (
                      <tr><td colSpan={6} className="text-center py-8 text-slate-500">Sin cuentas pendientes</td></tr>
                    ) : pagedCxc.map(r => (
                      <tr key={r.id} className="border-b border-slate-700/30">
                        <td className="px-4 py-3 font-mono text-green-400 text-xs">{r.invoice?.number || 'Sin numero'}</td>
                        <td className="px-4 py-3 text-right font-mono text-white">${r.amountUsd.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right font-mono text-amber-400">${r.balanceUsd.toFixed(2)}</td>
                        <td className="px-4 py-3 text-slate-300 hidden md:table-cell">{r.dueDate ? fmtDate(r.dueDate) : '—'}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${
                            r.status === 'OVERDUE' ? 'text-red-400 border-red-500/30 bg-red-500/10' :
                            r.status === 'PARTIAL' ? 'text-blue-400 border-blue-500/30 bg-blue-500/10' :
                            'text-amber-400 border-amber-500/30 bg-amber-500/10'
                          }`}>{r.status === 'OVERDUE' ? 'Vencido' : r.status === 'PARTIAL' ? 'Parcial' : 'Pendiente'}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {payingId === r.id ? (
                            <div className="flex items-center gap-1">
                              <input type="number" step="0.01" value={payAmount} onChange={e => setPayAmount(e.target.value)} className="w-20 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200" />
                              <select value={payMethod} onChange={e => setPayMethod(e.target.value)} className="bg-slate-900 border border-slate-600 rounded px-1 py-1 text-xs text-slate-200">
                                <option value="TRANSFERENCIA">Transf.</option>
                                <option value="CASH_USD">USD</option>
                                <option value="CASH_BS">Bs</option>
                                <option value="PAGO_MOVIL">PM</option>
                                <option value="ZELLE">Zelle</option>
                              </select>
                              <button onClick={handlePay} disabled={processingPay} className="px-2 py-1 rounded bg-green-600 text-white text-xs">{processingPay ? '...' : 'OK'}</button>
                              <button onClick={() => setPayingId(null)} className="text-slate-400"><X size={12} /></button>
                            </div>
                          ) : (
                            <button onClick={() => { setPayingId(r.id); setPayAmount(r.balanceUsd.toFixed(2)); setPayMethod('TRANSFERENCIA'); setPayRef(''); }} className="p-1 rounded text-green-400 hover:bg-green-500/10" title="Cobrar">
                              <DollarSign size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {cxcTotalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/50">
                    <span className="text-sm text-slate-400">Pagina {cxcPage} de {cxcTotalPages}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setCxcPage(p => Math.max(1, p - 1))} disabled={cxcPage <= 1} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30"><ChevronLeft size={16} /></button>
                      <button onClick={() => setCxcPage(p => Math.min(cxcTotalPages, p + 1))} disabled={cxcPage >= cxcTotalPages} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30"><ChevronRight size={16} /></button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </TabsContent>
      </Tabs>

      <SeniatModal
        isOpen={seniatOpen}
        onClose={() => setSeniatOpen(false)}
        onResult={handleSeniatResult}
        initialRif={form.rif ? `${form.documentType || 'V'}${String(form.rif).replace(/\D/g, '')}` : ''}
      />
    </div>
  );
}
