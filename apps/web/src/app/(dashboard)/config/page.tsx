'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Settings, Save, Loader2, Printer, Upload, Trash2, ImageIcon, Search, UserCheck, X, Stamp, ArrowLeftRight } from 'lucide-react';

// Buscador reutilizable de cliente o proveedor (por nombre/RIF). Maneja su propio debounce
// y dropdown; el padre solo guarda el id/nombre elegido. `kind` decide el endpoint.
function EntitySearchPicker({
  kind, selectedName, onSelect, onClear, placeholder,
}: {
  kind: 'customers' | 'suppliers';
  selectedName: string;
  onSelect: (id: string, name: string) => void;
  onClear: () => void;
  placeholder?: string;
}) {
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!search || search.length < 2) { setOptions([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/proxy/${kind}?search=${encodeURIComponent(search)}&limit=8`);
        if (res.ok) {
          const json = await res.json();
          setOptions(Array.isArray(json) ? json : json.data || []);
          setOpen(true);
        }
      } catch { /* ignore */ } finally { setLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [search, kind]);

  return (
    <div className="w-full md:w-80 relative" ref={boxRef}>
      {selectedName && (
        <div className="flex items-center gap-3 mb-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20">
            <UserCheck size={16} className="text-green-400" />
            <span className="text-sm text-green-300 font-medium">{selectedName}</span>
          </div>
          <button type="button" onClick={onClear}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Quitar">
            <X size={16} />
          </button>
        </div>
      )}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onFocus={() => options.length > 0 && setOpen(true)}
          className="input-field pl-9"
          placeholder={placeholder || 'Buscar por nombre o RIF...'}
        />
        {loading && <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />}
      </div>
      {open && options.length > 0 && (
        <div className="absolute z-10 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
          {options.map((o) => (
            <button key={o.id} type="button"
              onClick={() => { onSelect(o.id, o.name); setSearch(''); setOpen(false); setOptions([]); }}
              className="w-full text-left px-3 py-2 hover:bg-slate-700/50 transition-colors flex items-center justify-between">
              <span className="text-sm text-white">{o.name}</span>
              {o.rif && <span className="text-xs text-slate-400">{o.documentType ? `${o.documentType}-` : ''}{o.rif}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface CompanyConfig {
  companyName: string;
  rif: string;
  address: string;
  phone: string;
  email: string;
  bregaGlobalPct: number;
  divisaDiscountPct: number;
  defaultGananciaPct: number;
  defaultGananciaMayorPct: number;
  minGananciaAlertPct: number;
  defaultWarehouseId: string;
  invoicePrefix: string;
  quotationValidityDays: number;
  overdueWarningDays: number;
  ivaRetentionPct: number;
  islrRetentionPct: number;
  unidadTributaria: number;
  isIGTFContributor: boolean;
  igtfPct: number;
  allowNegativeStock: boolean;
  requireCustomerAddress: boolean;
  customerLocationInPos: boolean;
  allowPosExcludeIva: boolean;
  clientPortalEnabled: boolean;
  whatsappCampaignEnabled: boolean;
  groupAutoConsumptionExpense: boolean;
  keepPendingInvoices: boolean;
  useScanDispatch: boolean;
  useAlmacenOps: boolean;
  bancosEnabled: boolean;
  combosEnabled: boolean;
  purchaseReceptionEnabled: boolean;
  warehouseCertSlaHours: number;
  purchaseEntrySlaHours: number;
  expenseBudgetEnabled: boolean;
  expenseBudgetGrowthPct: number;
  defaultCustomerId: string;
  retentionProvidencia: string;
  retentionNextNumber: number;
  islrRetentionNextNumber: number;
  partnerTransferCreatesAccounts: boolean;
  partnerTransferCustomerId: string;
  partnerTransferSupplierId: string;
  allowedIps: string;
}

interface CustomerOption {
  id: string;
  name: string;
  rif: string | null;
  documentType: string;
}

export default function ConfigPage() {
  const [config, setConfig] = useState<CompanyConfig>({
    companyName: '',
    rif: '',
    address: '',
    phone: '',
    email: '',
    bregaGlobalPct: 0,
    divisaDiscountPct: 0,
    defaultGananciaPct: 0,
    defaultGananciaMayorPct: 0,
    minGananciaAlertPct: 0,
    defaultWarehouseId: '',
    invoicePrefix: 'FAC',
    quotationValidityDays: 30,
    overdueWarningDays: 3,
    ivaRetentionPct: 75,
    islrRetentionPct: 0,
    unidadTributaria: 43,
    isIGTFContributor: false,
    igtfPct: 3,
    allowNegativeStock: true,
    requireCustomerAddress: false,
    customerLocationInPos: false,
    allowPosExcludeIva: false,
    clientPortalEnabled: false,
    whatsappCampaignEnabled: false,
    groupAutoConsumptionExpense: false,
    keepPendingInvoices: false,
    useScanDispatch: false,
    useAlmacenOps: false,
    bancosEnabled: false,
    combosEnabled: false,
    purchaseReceptionEnabled: false,
    warehouseCertSlaHours: 72,
    purchaseEntrySlaHours: 24,
    expenseBudgetEnabled: false,
    expenseBudgetGrowthPct: 8,
    defaultCustomerId: '',
    retentionProvidencia: 'SNAT/2025/000054',
    retentionNextNumber: 1,
    islrRetentionNextNumber: 1,
    partnerTransferCreatesAccounts: true,
    partnerTransferCustomerId: '',
    partnerTransferSupplierId: '',
    allowedIps: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // IP publica actual del que configura (para el IP-lock "acceso solo en sitio").
  const [myIp, setMyIp] = useState('');
  useEffect(() => {
    fetch('/api/proxy/auth/my-ip')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.ip) setMyIp(d.ip); })
      .catch(() => {});
  }, []);

  // Exchange rate state
  const [todayRate, setTodayRate] = useState<{ rate: number; source: string } | null>(null);
  const [rateHistory, setRateHistory] = useState<any[]>([]);
  const [newRate, setNewRate] = useState('');
  const [rateFromBcv, setRateFromBcv] = useState(false);
  const [fetchingBcv, setFetchingBcv] = useState(false);
  const [savingRate, setSavingRate] = useState(false);

  // Logo state
  const [logo, setLogo] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoChanged, setLogoChanged] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stamp state
  const [stampImage, setStampImage] = useState<string | null>(null);
  const [stampPreview, setStampPreview] = useState<string | null>(null);
  const [stampChanged, setStampChanged] = useState(false);
  const stampInputRef = useRef<HTMLInputElement>(null);

  // Print area state
  const [printAreas, setPrintAreas] = useState<{ id: string; name: string }[]>([]);
  const [selectedPrintAreaId, setSelectedPrintAreaId] = useState('');

  // Integracion con empresa socia (para mostrar la seccion de traslados) + nombres elegidos
  const [integrationOn, setIntegrationOn] = useState(false);
  const [partnerCustomerName, setPartnerCustomerName] = useState('');
  const [partnerSupplierName, setPartnerSupplierName] = useState('');

  // Default customer state
  const [defaultCustomerName, setDefaultCustomerName] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerOptions, setCustomerOptions] = useState<CustomerOption[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const customerSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => { document.title = 'Configuracion | Trinity ERP'; }, []);

  useEffect(() => {
    fetchConfig();
    fetchExchangeRate();
    fetchPrintAreas();
    setSelectedPrintAreaId(localStorage.getItem('printAreaId') || '');
    // Solo se muestra la seccion de traslados socios si la integracion esta activa.
    fetch('/api/proxy/integration/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setIntegrationOn(!!d?.enabled))
      .catch(() => setIntegrationOn(false));
  }, []);

  async function fetchPrintAreas() {
    try {
      const res = await fetch('/api/proxy/print-areas');
      if (res.ok) {
        const data = await res.json();
        setPrintAreas(data.filter((a: any) => a.isActive));
      }
    } catch { /* ignore */ }
  }

  // Close customer dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (customerSearchRef.current && !customerSearchRef.current.contains(e.target as Node)) {
        setShowCustomerDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Customer search with debounce
  useEffect(() => {
    if (!customerSearch || customerSearch.length < 2) {
      setCustomerOptions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoadingCustomers(true);
      try {
        const res = await fetch(`/api/proxy/customers?search=${encodeURIComponent(customerSearch)}&limit=8`);
        if (res.ok) {
          const json = await res.json();
          setCustomerOptions(json.data || []);
          setShowCustomerDropdown(true);
        }
      } catch { /* ignore */ }
      finally { setLoadingCustomers(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  function handlePrintAreaChange(id: string) {
    setSelectedPrintAreaId(id);
    const area = printAreas.find(a => a.id === id);
    if (id) {
      localStorage.setItem('printAreaId', id);
      localStorage.setItem('printAreaName', area?.name || '');
    } else {
      localStorage.removeItem('printAreaId');
      localStorage.removeItem('printAreaName');
    }
    // Avisar al PrintMonitor de ESTA pestana al instante: el evento nativo
    // 'storage' solo se dispara en OTRAS pestanas, nunca en la que hizo el cambio.
    window.dispatchEvent(new CustomEvent('printAreaChanged', {
      detail: { id: id || null, name: area?.name || null },
    }));
    setMessage({
      type: 'success',
      text: id
        ? `Esta PC imprimira las comandas de "${area?.name}"`
        : 'Impresion de comandas desactivada en esta PC',
    });
  }

  async function fetchConfig() {
    try {
      const res = await fetch('/api/proxy/config');
      if (res.ok) {
        const data = await res.json();
        setConfig({
          companyName: data.companyName || '',
          rif: data.rif || '',
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
          bregaGlobalPct: data.bregaGlobalPct || 0,
          divisaDiscountPct: data.divisaDiscountPct || 0,
          defaultGananciaPct: data.defaultGananciaPct || 0,
          defaultGananciaMayorPct: data.defaultGananciaMayorPct || 0,
          minGananciaAlertPct: data.minGananciaAlertPct || 0,
          defaultWarehouseId: data.defaultWarehouseId || '',
          invoicePrefix: data.invoicePrefix || 'FAC',
          quotationValidityDays: data.quotationValidityDays || 30,
          overdueWarningDays: data.overdueWarningDays || 3,
          ivaRetentionPct: data.ivaRetentionPct ?? 75,
          islrRetentionPct: data.islrRetentionPct ?? 0,
          unidadTributaria: data.unidadTributaria ?? 43,
          isIGTFContributor: data.isIGTFContributor || false,
          igtfPct: data.igtfPct ?? 3,
          allowNegativeStock: data.allowNegativeStock ?? true,
          requireCustomerAddress: data.requireCustomerAddress ?? false,
          customerLocationInPos: data.customerLocationInPos ?? false,
          allowPosExcludeIva: data.allowPosExcludeIva ?? false,
          clientPortalEnabled: data.clientPortalEnabled ?? false,
          whatsappCampaignEnabled: data.whatsappCampaignEnabled ?? false,
          groupAutoConsumptionExpense: data.groupAutoConsumptionExpense ?? false,
          keepPendingInvoices: data.keepPendingInvoices ?? false,
          useScanDispatch: data.useScanDispatch ?? false,
          useAlmacenOps: data.useAlmacenOps ?? false,
          bancosEnabled: data.bancosEnabled ?? false,
          combosEnabled: data.combosEnabled ?? false,
          purchaseReceptionEnabled: data.purchaseReceptionEnabled ?? false,
          warehouseCertSlaHours: data.warehouseCertSlaHours ?? 72,
          purchaseEntrySlaHours: data.purchaseEntrySlaHours ?? 24,
          expenseBudgetEnabled: data.expenseBudgetEnabled ?? false,
          expenseBudgetGrowthPct: data.expenseBudgetGrowthPct ?? 8,
          defaultCustomerId: data.defaultCustomerId || '',
          retentionProvidencia: data.retentionProvidencia || 'SNAT/2025/000054',
          retentionNextNumber: data.retentionNextNumber ?? 1,
          islrRetentionNextNumber: data.islrRetentionNextNumber ?? 1,
          partnerTransferCreatesAccounts: data.partnerTransferCreatesAccounts ?? true,
          partnerTransferCustomerId: data.partnerTransferCustomerId || '',
          partnerTransferSupplierId: data.partnerTransferSupplierId || '',
          allowedIps: data.allowedIps || '',
        });
        if (data.partnerTransferCustomerId) {
          fetch(`/api/proxy/customers/${data.partnerTransferCustomerId}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((c) => c && setPartnerCustomerName(c.name))
            .catch(() => {});
        }
        if (data.partnerTransferSupplierId) {
          fetch(`/api/proxy/suppliers/${data.partnerTransferSupplierId}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((s) => s && setPartnerSupplierName(s.name))
            .catch(() => {});
        }
        if (data.defaultCustomerId) {
          try {
            const custRes = await fetch(`/api/proxy/customers/${data.defaultCustomerId}`);
            if (custRes.ok) {
              const cust = await custRes.json();
              setDefaultCustomerName(cust.name);
            }
          } catch { /* ignore */ }
        }
        if (data.logo) {
          setLogo(data.logo);
          setLogoPreview(data.logo);
        }
        if (data.stampImage) {
          setStampImage(data.stampImage);
          setStampPreview(data.stampImage);
        }
      }
    } catch {
      setMessage({ type: 'error', text: 'Error al cargar la configuracion' });
    } finally {
      setLoading(false);
    }
  }

  async function fetchExchangeRate() {
    try {
      const [todayRes, historyRes] = await Promise.all([
        fetch('/api/proxy/exchange-rate/today'),
        fetch('/api/proxy/exchange-rate'),
      ]);
      if (todayRes.ok) {
        const text = await todayRes.text();
        if (text) { try { const data = JSON.parse(text); if (data) setTodayRate(data); } catch {} }
      }
      if (historyRes.ok) {
        setRateHistory(await historyRes.json());
      }
    } catch { /* ignore */ }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/proxy/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: config.companyName,
          rif: config.rif || undefined,
          address: config.address || undefined,
          phone: config.phone || undefined,
          email: config.email || undefined,
          bregaGlobalPct: Number(config.bregaGlobalPct),
          divisaDiscountPct: Math.min(90, Math.max(0, Number(config.divisaDiscountPct) || 0)),
          defaultGananciaPct: Number(config.defaultGananciaPct),
          defaultGananciaMayorPct: Number(config.defaultGananciaMayorPct),
          minGananciaAlertPct: Math.max(0, Number(config.minGananciaAlertPct) || 0),
          invoicePrefix: config.invoicePrefix,
          quotationValidityDays: Number(config.quotationValidityDays),
          overdueWarningDays: Number(config.overdueWarningDays),
          ivaRetentionPct: Number(config.ivaRetentionPct),
          islrRetentionPct: Number(config.islrRetentionPct),
          isIGTFContributor: config.isIGTFContributor,
          igtfPct: Number(config.igtfPct),
          allowNegativeStock: config.allowNegativeStock,
          requireCustomerAddress: config.requireCustomerAddress,
          customerLocationInPos: config.customerLocationInPos,
          allowPosExcludeIva: config.allowPosExcludeIva,
          clientPortalEnabled: config.clientPortalEnabled,
          whatsappCampaignEnabled: config.whatsappCampaignEnabled,
          groupAutoConsumptionExpense: config.groupAutoConsumptionExpense,
          keepPendingInvoices: config.keepPendingInvoices,
          useScanDispatch: config.useScanDispatch,
          useAlmacenOps: config.useAlmacenOps,
          bancosEnabled: config.bancosEnabled,
          combosEnabled: config.combosEnabled,
          purchaseReceptionEnabled: config.purchaseReceptionEnabled,
          warehouseCertSlaHours: Number(config.warehouseCertSlaHours) || 72,
          purchaseEntrySlaHours: Number(config.purchaseEntrySlaHours) || 24,
          expenseBudgetEnabled: config.expenseBudgetEnabled,
          expenseBudgetGrowthPct: Number(config.expenseBudgetGrowthPct) || 0,
          defaultCustomerId: config.defaultCustomerId || null,
          retentionProvidencia: config.retentionProvidencia,
          retentionNextNumber: Number(config.retentionNextNumber),
          islrRetentionNextNumber: Number(config.islrRetentionNextNumber),
          partnerTransferCreatesAccounts: config.partnerTransferCreatesAccounts,
          partnerTransferCustomerId: config.partnerTransferCustomerId || null,
          partnerTransferSupplierId: config.partnerTransferSupplierId || null,
          allowedIps: config.allowedIps || '',
          ...(logoChanged ? { logo } : {}),
          ...(stampChanged ? { stampImage } : {}),
        }),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Configuracion guardada exitosamente' });
      } else {
        throw new Error('Error al guardar');
      }
    } catch {
      setMessage({ type: 'error', text: 'Error al guardar la configuracion' });
    } finally {
      setSaving(false);
    }
  }

  async function handleFetchBcv() {
    setFetchingBcv(true);
    try {
      const res = await fetch('/api/proxy/exchange-rate/fetch-bcv');
      if (res.ok) {
        const data = await res.json();
        if (data.rate) {
          setNewRate(data.rate.toString());
          setRateFromBcv(true);
          setMessage({ type: 'success', text: `Tasa obtenida del BCV: Bs ${data.rate.toFixed(4)} — Confirma y registra` });
        } else {
          setMessage({ type: 'error', text: data.error || 'No se pudo obtener la tasa del BCV. Ingresa manualmente.' });
        }
      }
    } catch {
      setMessage({ type: 'error', text: 'Error al consultar BCV. Ingresa la tasa manualmente.' });
    } finally {
      setFetchingBcv(false);
    }
  }

  async function handleSaveRate(source: 'MANUAL' | 'BCV') {
    if (!newRate || Number(newRate) <= 0) return;
    setSavingRate(true);
    try {
      const res = await fetch('/api/proxy/exchange-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rate: Number(newRate), source }),
      });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Tasa registrada exitosamente' });
        setNewRate('');
        fetchExchangeRate();
      } else {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error');
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSavingRate(false);
    }
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'La imagen debe pesar menos de 2MB' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUri = reader.result as string;
      setLogo(dataUri);
      setLogoPreview(dataUri);
      setLogoChanged(true);
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveLogo() {
    setLogo(null);
    setLogoPreview(null);
    setLogoChanged(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleStampChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'La imagen debe pesar menos de 2MB' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUri = reader.result as string;
      setStampImage(dataUri);
      setStampPreview(dataUri);
      setStampChanged(true);
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveStamp() {
    setStampImage(null);
    setStampPreview(null);
    setStampChanged(true);
    if (stampInputRef.current) stampInputRef.current.value = '';
  }

  function handleChange(field: keyof CompanyConfig, value: string | number | boolean) {
    setConfig((prev) => ({ ...prev, [field]: value }));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin text-green-500" size={32} />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
          <Settings className="text-green-400" size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Configuracion de Empresa</h1>
          <p className="text-slate-400 text-sm mt-0.5">Datos generales y parametros del sistema</p>
        </div>
      </div>

      {message && (
        <div
          className={`mb-6 p-4 rounded-lg border text-sm ${
            message.type === 'success'
              ? 'bg-green-500/10 border-green-500/20 text-green-400'
              : 'bg-red-500/10 border-red-500/20 text-red-400'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="space-y-6 max-w-3xl">
        {/* Exchange Rate Section */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Tasa de Cambio</h2>
          <div className="mb-4">
            {todayRate ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-400">Tasa de hoy:</span>
                <span className="text-xl font-bold text-green-400 font-mono">{todayRate.rate.toFixed(4)} Bs/USD</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">{todayRate.source}</span>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm">
                No hay tasa registrada para hoy. Registra la tasa para poder facturar.
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Nueva tasa (Bs/USD)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={newRate}
                onChange={(e) => { setNewRate(e.target.value); setRateFromBcv(false); }}
                className="input-field !py-2 text-sm w-40"
                placeholder="Ej: 36.50"
              />
            </div>
            <button
              type="button"
              onClick={handleFetchBcv}
              disabled={fetchingBcv}
              className="btn-secondary !py-2 text-sm flex items-center gap-2"
            >
              {fetchingBcv && <Loader2 className="animate-spin" size={14} />}
              Obtener del BCV
            </button>
            <button
              type="button"
              onClick={() => { handleSaveRate(rateFromBcv ? 'BCV' : 'MANUAL'); setRateFromBcv(false); }}
              disabled={savingRate || !newRate}
              className="btn-primary !py-2 text-sm flex items-center gap-2"
            >
              {savingRate && <Loader2 className="animate-spin" size={14} />}
              {rateFromBcv ? 'Confirmar y guardar' : 'Registrar tasa'}
            </button>
          </div>

          {/* History */}
          {rateHistory.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-700/50">
              <h3 className="text-sm font-medium text-slate-400 mb-2">Historial reciente</h3>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {rateHistory.slice(0, 15).map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between text-sm py-1">
                    <span className="text-slate-400">{new Date(r.date).toLocaleDateString('es-VE', { timeZone: 'UTC' })}</span>
                    <span className="font-mono text-white">{r.rate.toFixed(4)} Bs</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">{r.source}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Logo Section */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-4">
            <ImageIcon size={20} className="text-green-400" />
            <h2 className="text-lg font-semibold text-white">Logo de la Empresa</h2>
          </div>
          <p className="text-sm text-slate-400 mb-4">
            Este logo aparecera en facturas, cotizaciones, recibos y notas de credito/debito. Maximo 2MB.
          </p>
          <div className="flex items-start gap-6">
            {logoPreview ? (
              <div className="relative group">
                <img
                  src={logoPreview}
                  alt="Logo"
                  className="h-24 w-auto max-w-[200px] object-contain rounded-lg border border-slate-700 bg-white p-2"
                />
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="absolute -top-2 -right-2 p-1 rounded-full bg-red-500/90 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Eliminar logo"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              <div className="h-24 w-32 flex items-center justify-center rounded-lg border border-dashed border-slate-600 bg-slate-800/50">
                <ImageIcon size={28} className="text-slate-600" />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary !py-2 text-sm flex items-center gap-2"
              >
                <Upload size={14} />
                {logoPreview ? 'Cambiar logo' : 'Subir logo'}
              </button>
              {logoPreview && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="btn-secondary !py-2 text-sm flex items-center gap-2 text-red-400 border-red-500/30 hover:bg-red-500/10"
                >
                  <Trash2 size={14} />
                  Eliminar
                </button>
              )}
              <p className="text-xs text-slate-500">PNG, JPG o SVG. Se guardara al presionar &quot;Guardar configuracion&quot;.</p>
            </div>
          </div>
        </div>

        {/* Stamp Section */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Stamp size={20} className="text-purple-400" />
            <h2 className="text-lg font-semibold text-white">Firma y Sello (Retenciones)</h2>
          </div>
          <p className="text-sm text-slate-400 mb-4">
            Imagen de firma y sello que aparecera en los comprobantes de retencion IVA. Maximo 2MB.
          </p>
          <div className="flex items-start gap-6">
            {stampPreview ? (
              <div className="relative group">
                <img
                  src={stampPreview}
                  alt="Firma y sello"
                  className="h-24 w-auto max-w-[200px] object-contain rounded-lg border border-slate-700 bg-white p-2"
                />
                <button
                  type="button"
                  onClick={handleRemoveStamp}
                  className="absolute -top-2 -right-2 p-1 rounded-full bg-red-500/90 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Eliminar firma/sello"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              <div className="h-24 w-32 flex items-center justify-center rounded-lg border border-dashed border-slate-600 bg-slate-800/50">
                <Stamp size={28} className="text-slate-600" />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <input
                ref={stampInputRef}
                type="file"
                accept="image/*"
                onChange={handleStampChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => stampInputRef.current?.click()}
                className="btn-secondary !py-2 text-sm flex items-center gap-2"
              >
                <Upload size={14} />
                {stampPreview ? 'Cambiar imagen' : 'Subir firma/sello'}
              </button>
              {stampPreview && (
                <button
                  type="button"
                  onClick={handleRemoveStamp}
                  className="btn-secondary !py-2 text-sm flex items-center gap-2 text-red-400 border-red-500/30 hover:bg-red-500/10"
                >
                  <Trash2 size={14} />
                  Eliminar
                </button>
              )}
              <p className="text-xs text-slate-500">PNG o JPG. Se guardara al presionar &quot;Guardar configuracion&quot;.</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Company info */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-4">Datos de la Empresa</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Nombre de la empresa
                </label>
                <input
                  type="text"
                  value={config.companyName}
                  onChange={(e) => handleChange('companyName', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">RIF</label>
                <input
                  type="text"
                  value={config.rif}
                  onChange={(e) => handleChange('rif', e.target.value)}
                  className="input-field"
                  placeholder="J-12345678-9"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Direccion</label>
                <input
                  type="text"
                  value={config.address}
                  onChange={(e) => handleChange('address', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Telefono</label>
                <input
                  type="text"
                  value={config.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
                <input
                  type="email"
                  value={config.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {/* Financial params */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-4">Parametros Financieros</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Brecha global (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={config.bregaGlobalPct}
                  onChange={(e) => handleChange('bregaGlobalPct', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Descuento por pago en divisa (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="90"
                  value={config.divisaDiscountPct}
                  onChange={(e) => handleChange('divisaDiscountPct', e.target.value)}
                  className="input-field"
                  placeholder="0 (desactivado)"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Tope de descuento por pago en divisa absorbido por el Fondo diferencial en el KPI de Ganancia (0 = desactivado). El exceso (ej. cashback) sigue descontándose de la ganancia.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Prefijo de factura
                </label>
                <input
                  type="text"
                  value={config.invoicePrefix}
                  onChange={(e) => handleChange('invoicePrefix', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Validez de cotizaciones (dias)
                </label>
                <input
                  type="number"
                  min="1"
                  value={config.quotationValidityDays}
                  onChange={(e) => handleChange('quotationValidityDays', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Alerta de vencimiento CxC (dias antes)
                </label>
                <input
                  type="number"
                  min="1"
                  value={config.overdueWarningDays}
                  onChange={(e) => handleChange('overdueWarningDays', e.target.value)}
                  className="input-field"
                />
                <p className="text-xs text-slate-500 mt-1">Dias antes del vencimiento para mostrar alerta amarilla</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Retencion IVA (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={config.ivaRetentionPct}
                  onChange={(e) => handleChange('ivaRetentionPct', e.target.value)}
                  className="input-field"
                />
                <p className="text-xs text-slate-500 mt-1">Porcentaje de retencion IVA aplicado a proveedores agentes de retencion (75% por ley venezolana)</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Retencion ISLR por defecto (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={config.islrRetentionPct}
                  onChange={(e) => handleChange('islrRetentionPct', e.target.value)}
                  className="input-field"
                />
                <p className="text-xs text-slate-500 mt-1">Porcentaje de retencion ISLR por defecto en facturas de compra</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Unidad Tributaria (Bs)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={config.unidadTributaria}
                  onChange={(e) => handleChange('unidadTributaria', e.target.value)}
                  className="input-field"
                />
                <p className="text-xs text-slate-500 mt-1">Valor actual de la Unidad Tributaria en Bs (para cálculo de sustraendo ISLR)</p>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Providencia administrativa (retenciones IVA)
                </label>
                <input
                  type="text"
                  value={config.retentionProvidencia}
                  onChange={(e) => handleChange('retentionProvidencia', e.target.value)}
                  className="input-field"
                  placeholder="SNAT/2025/000054"
                />
                <p className="text-xs text-slate-500 mt-1">Numero de providencia que aparece en los comprobantes de retencion IVA</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Proximo correlativo — Retencion IVA
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={config.retentionNextNumber}
                  onChange={(e) => handleChange('retentionNextNumber', e.target.value)}
                  className="input-field"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Consecutivo del proximo comprobante de retencion IVA. Para continuar la numeracion de tu sistema anterior, pon el <strong>ultimo numero usado + 1</strong>.
                  {(() => {
                    const now = new Date();
                    const prefix = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
                    const seq = String(Math.max(1, Number(config.retentionNextNumber) || 1)).padStart(8, '0');
                    return <> Proximo numero: <span className="text-slate-300 font-mono">{prefix}{seq}</span></>;
                  })()}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Proximo correlativo — Retencion ISLR
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={config.islrRetentionNextNumber}
                  onChange={(e) => handleChange('islrRetentionNextNumber', e.target.value)}
                  className="input-field"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Consecutivo del proximo comprobante de retencion ISLR (contador aparte del de IVA).
                  {(() => {
                    const now = new Date();
                    const prefix = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
                    const seq = String(Math.max(1, Number(config.islrRetentionNextNumber) || 1)).padStart(8, '0');
                    return <> Proximo numero: <span className="text-slate-300 font-mono">{prefix}{seq}</span></>;
                  })()}
                </p>
              </div>
            </div>
          </div>

          {/* IGTF Tax Configuration */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Impuestos - IGTF</h2>
            <p className="text-sm text-slate-400 mb-4">
              Impuesto a las Grandes Transacciones Financieras. Aplica a pagos en divisas (Efectivo USD, Zelle).
            </p>
            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.isIGTFContributor}
                  onChange={(e) => handleChange('isIGTFContributor', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Contribuyente IGTF</span>
                  <p className="text-xs text-slate-500">Aplica IGTF a pagos en divisas (Efectivo USD y Zelle)</p>
                </div>
              </label>
              {config.isIGTFContributor && (
                <div className="w-48">
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Porcentaje IGTF (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={config.igtfPct}
                    onChange={(e) => handleChange('igtfPct', e.target.value)}
                    className="input-field"
                  />
                  <p className="text-xs text-slate-500 mt-1">Actualmente 3% por ley venezolana</p>
                </div>
              )}
            </div>
          </div>

          {/* Despacho config */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Despacho</h2>
            <p className="text-sm text-slate-400 mb-4">
              Opciones del modulo de despacho y comandas.
            </p>
            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.useScanDispatch}
                  onChange={(e) => handleChange('useScanDispatch', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Despacho verificado por escaneo</span>
                  <p className="text-xs text-slate-500">
                    Activa la pantalla &quot;Despacho verificado&quot; (Despacho → Despacho verificado): se escanea el
                    N° de factura y luego cada producto por codigo de barras para confirmar que la carga salga completa.
                  </p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.useAlmacenOps}
                  onChange={(e) => handleChange('useAlmacenOps', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Módulo de Almacén (5S + reporte de daños)</span>
                  <p className="text-xs text-slate-500">
                    Habilita en el menú la &quot;Auditoría 5S&quot; de cierre de turno y el &quot;Reporte de daños&quot;
                    de inventario (despacho reporta la mercancía dañada; el auditor la resuelve por reemplazo o merma).
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Modulo de Bancos */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Módulo de Bancos</h2>
            <p className="text-sm text-slate-400 mb-4">
              Libro banco y conciliación de las cuentas bancarias.
            </p>
            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.bancosEnabled}
                  onChange={(e) => handleChange('bancosEnabled', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Activar módulo de bancos</span>
                  <p className="text-xs text-slate-500">
                    Habilita el menú &quot;Bancos&quot; (cuentas, libro banco y conciliación) y hace que los cobros/pagos
                    con métodos electrónicos enlazados a una cuenta entren automáticamente al libro banco. Apagado = sin
                    efecto. Recuerda enlazar cada método electrónico a su cuenta en Métodos de Pago.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Traslados entre empresas socias (solo si la integracion esta activa) */}
          {integrationOn && (
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-2">
                <ArrowLeftRight size={20} className="text-green-400" />
                <h2 className="text-lg font-semibold text-white">Traslados entre empresas socias</h2>
              </div>
              <p className="text-sm text-slate-400 mb-4">
                Controla si los traslados con la empresa socia generan cuentas por cobrar/pagar,
                y a qué cliente/proveedor se les asigna.
              </p>
              <div className="space-y-4">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.partnerTransferCreatesAccounts}
                    onChange={(e) => handleChange('partnerTransferCreatesAccounts', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                  />
                  <div>
                    <span className="text-sm text-white">Generar cuentas por cobrar / pagar en los traslados</span>
                    <p className="text-xs text-slate-500">
                      Si está desactivado, los traslados solo mueven la mercancía (no se crea CxC al enviar
                      ni CxP al recibir). Úsalo cuando las empresas solo se pasan inventario, sin deuda entre ellas.
                    </p>
                  </div>
                </label>

                {config.partnerTransferCreatesAccounts && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-700/50">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        Cliente para la CxC (al enviar)
                      </label>
                      <p className="text-xs text-slate-500 mb-2">
                        Cliente al que se le carga la cuenta por cobrar cuando esta empresa envía mercancía.
                        Si lo dejas vacío, se usa el nombre de la empresa socia.
                      </p>
                      <EntitySearchPicker
                        kind="customers"
                        selectedName={partnerCustomerName}
                        onSelect={(id, name) => { handleChange('partnerTransferCustomerId', id); setPartnerCustomerName(name); }}
                        onClear={() => { handleChange('partnerTransferCustomerId', ''); setPartnerCustomerName(''); }}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        Proveedor para la CxP (al recibir)
                      </label>
                      <p className="text-xs text-slate-500 mb-2">
                        Proveedor al que se le carga la cuenta por pagar cuando esta empresa recibe mercancía.
                        Si lo dejas vacío, se usa el nombre de la empresa socia.
                      </p>
                      <EntitySearchPicker
                        kind="suppliers"
                        selectedName={partnerSupplierName}
                        onSelect={(id, name) => { handleChange('partnerTransferSupplierId', id); setPartnerSupplierName(name); }}
                        onClear={() => { handleChange('partnerTransferSupplierId', ''); setPartnerSupplierName(''); }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sales config */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Ventas</h2>
            <p className="text-sm text-slate-400 mb-4">
              Configuracion general de ventas y facturacion.
            </p>
            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.allowNegativeStock}
                  onChange={(e) => handleChange('allowNegativeStock', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Permitir ventas sin stock</span>
                  <p className="text-xs text-slate-500">Si esta desactivado, no se podran facturar productos con stock insuficiente</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.requireCustomerAddress}
                  onChange={(e) => handleChange('requireCustomerAddress', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Direccion del cliente obligatoria</span>
                  <p className="text-xs text-slate-500">Si esta activado, al elegir un cliente sin direccion en el POS aparece un aviso para agregarla</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.customerLocationInPos}
                  onChange={(e) => handleChange('customerLocationInPos', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Ubicacion GPS en el cliente del POS</span>
                  <p className="text-xs text-slate-500">Si esta activado, el formulario de cliente del POS muestra el boton "Tomar ubicacion" para despachos</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.allowPosExcludeIva}
                  onChange={(e) => handleChange('allowPosExcludeIva', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Quitar IVA (cajas no fiscales) y agregar brecha (cajas fiscales) automáticamente en el POS</span>
                  <p className="text-xs text-slate-500">Activa automáticamente &quot;Quitar IVA&quot; en cajas no fiscales y &quot;Agregar brecha&quot; (para artículos sin brecha) en cajas fiscales para todos los usuarios del POS. Solo un administrador puede desactivarlo en una factura puntual</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.clientPortalEnabled}
                  onChange={(e) => handleChange('clientPortalEnabled', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Pedidos de clientes en línea</span>
                  <p className="text-xs text-slate-500">Clientes seleccionados entran con su usuario a montar sus pedidos (quedan como facturas en espera). El acceso se crea desde la ficha del cliente</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.whatsappCampaignEnabled}
                  onChange={(e) => handleChange('whatsappCampaignEnabled', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Campaña de WhatsApp</span>
                  <p className="text-xs text-slate-500">Muestra Ventas &gt; Campaña WhatsApp. Ademas, cada usuario necesita el permiso &quot;Campaña de WhatsApp&quot; (Usuarios &gt; Modulos extra)</p>
                </div>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.combosEnabled}
                  onChange={(e) => handleChange('combosEnabled', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Combos y promociones emparejadas</span>
                  <p className="text-xs text-slate-500">Permite configurar reglas de venta cruzada en Ventas → Combos y aplicarlas automáticamente en el POS</p>
                </div>
              </label>
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.purchaseReceptionEnabled}
                    onChange={(e) => handleChange('purchaseReceptionEnabled', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                  />
                  <div>
                    <span className="text-sm text-white">Control de recepción de compras (Almacén ↔ Compras)</span>
                    <p className="text-xs text-slate-500">Habilita la bandeja Control de recepción para registrar llegadas con foto, medir el plazo de certificación de Almacén y el ingreso a sistema por Compras</p>
                  </div>
                </label>
                {config.purchaseReceptionEnabled && (
                  <div className="ml-7 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-900/60 border border-slate-700/60">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Meta Almacén — Certificación (horas corridas)</label>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        value={config.warehouseCertSlaHours}
                        onChange={(e) => handleChange('warehouseCertSlaHours', Number(e.target.value))}
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Meta Compras — Ingreso al sistema (horas corridas)</label>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        value={config.purchaseEntrySlaHours}
                        onChange={(e) => handleChange('purchaseEntrySlaHours', Number(e.target.value))}
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.groupAutoConsumptionExpense}
                  onChange={(e) => handleChange('groupAutoConsumptionExpense', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Gasto de autoconsumo para empresas del grupo</span>
                  <p className="text-xs text-slate-500">Al cobrar una factura a un cliente marcado como &quot;empresa del grupo&quot; se registra un gasto al costo (categoria &quot;Autoconsumo Grupo&quot;). Apagado = la factura queda como una venta normal</p>
                </div>
              </label>
              <div className="space-y-2.5">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.expenseBudgetEnabled}
                    onChange={(e) => handleChange('expenseBudgetEnabled', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                  />
                  <div>
                    <span className="text-sm text-white">Presupuesto mensual de gastos</span>
                    <p className="text-xs text-slate-500">Habilita Gastos → Presupuesto y las alertas de control (reserva de crecimiento sobre ventas netas del mes anterior, tope de gastos y techo de ganancia)</p>
                  </div>
                </label>
                {config.expenseBudgetEnabled && (
                  <div className="ml-7 p-3 rounded-lg bg-slate-900/60 border border-slate-700/60 max-w-sm">
                    <label className="block text-xs text-slate-400 mb-1">
                      Reserva de crecimiento (% sobre Ventas netas mes anterior)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={100}
                      value={config.expenseBudgetGrowthPct}
                      onChange={(e) => handleChange('expenseBudgetGrowthPct', Number(e.target.value))}
                      className="w-28 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm font-mono"
                    />
                  </div>
                )}
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.keepPendingInvoices}
                  onChange={(e) => handleChange('keepPendingInvoices', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
                />
                <div>
                  <span className="text-sm text-white">Conservar facturas en espera</span>
                  <p className="text-xs text-slate-500">No se borran a medianoche y el POS muestra las de todos los días (para pedidos que se arman durante varios días)</p>
                </div>
              </label>
            </div>
          </div>

          {/* Acceso solo en sitio (IP-lock) */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Acceso solo en sitio (IP-lock)</h2>
            <p className="text-sm text-slate-400 mb-4">
              IPs o rangos (CIDR) del local, separados por coma o salto de linea. Los usuarios marcados
              como &quot;Solo en sitio&quot; (en Usuarios) unicamente podran entrar desde estas IPs.
              <strong className="text-slate-300"> Vacio = desactivado</strong> (nadie se bloquea). Los ADMIN nunca se restringen.
            </p>
            {myIp && (
              <div className="flex items-center gap-2 text-sm mb-2">
                <span className="text-slate-400">Tu IP publica actual:</span>
                <span className="font-mono text-emerald-300">{myIp}</span>
                <button
                  type="button"
                  onClick={() => handleChange('allowedIps', config.allowedIps ? `${config.allowedIps}\n${myIp}` : myIp)}
                  className="text-sky-400 hover:text-sky-300 underline"
                >
                  Agregar
                </button>
              </div>
            )}
            <textarea
              value={config.allowedIps || ''}
              onChange={(e) => handleChange('allowedIps', e.target.value)}
              rows={3}
              placeholder="190.10.20.30, 190.10.20.0/24"
              className="input-field w-full font-mono text-sm"
            />
            <p className="text-xs text-amber-300/80 mt-2">
              Ojo: requiere que el local tenga IP fija. Solo aplica en el WiFi del local (con datos moviles la IP no coincide).
            </p>
          </div>

          {/* Default customer */}
          <div className="card p-6">
            <div className="flex items-center gap-3 mb-2">
              <UserCheck size={20} className="text-green-400" />
              <h2 className="text-lg font-semibold text-white">Cliente por defecto</h2>
            </div>
            <p className="text-sm text-slate-400 mb-4">
              Este cliente se asignara automaticamente a las facturas sin cliente.
            </p>
            {config.defaultCustomerId && defaultCustomerName ? (
              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20">
                  <UserCheck size={16} className="text-green-400" />
                  <span className="text-sm text-green-300 font-medium">{defaultCustomerName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleChange('defaultCustomerId', '');
                    setDefaultCustomerName('');
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  title="Quitar cliente por defecto"
                >
                  <X size={16} />
                </button>
              </div>
            ) : null}
            <div className="w-full md:w-80 relative" ref={customerSearchRef}>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                {config.defaultCustomerId ? 'Cambiar cliente' : 'Buscar cliente'}
              </label>
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  onFocus={() => customerOptions.length > 0 && setShowCustomerDropdown(true)}
                  className="input-field pl-9"
                  placeholder="Buscar por nombre o RIF..."
                />
                {loadingCustomers && (
                  <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />
                )}
              </div>
              {showCustomerDropdown && customerOptions.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  {customerOptions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        handleChange('defaultCustomerId', c.id);
                        setDefaultCustomerName(c.name);
                        setCustomerSearch('');
                        setShowCustomerDropdown(false);
                        setCustomerOptions([]);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-700/50 transition-colors flex items-center justify-between"
                    >
                      <span className="text-sm text-white">{c.name}</span>
                      {c.rif && <span className="text-xs text-slate-400">{c.documentType}-{c.rif}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Default profit margins & low-margin alert */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Precios y utilidad</h2>
            <p className="text-sm text-slate-400 mb-4">
              Ganancias por defecto para productos nuevos y umbral de alerta de utilidad minima.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Ganancia detal por defecto (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={config.defaultGananciaPct}
                  onChange={(e) => handleChange('defaultGananciaPct', e.target.value)}
                  className="input-field"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Ganancia mayor por defecto (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={config.defaultGananciaMayorPct}
                  onChange={(e) => handleChange('defaultGananciaMayorPct', e.target.value)}
                  className="input-field"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Alerta de utilidad minima (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={config.minGananciaAlertPct}
                  onChange={(e) => handleChange('minGananciaAlertPct', e.target.value)}
                  className="input-field"
                  placeholder="0 (desactivada)"
                />
                <p className="text-xs text-slate-500 mt-1">
                  0 = desactivada. Muestra alerta en el Dashboard y filtro en Ajuste de precios para articulos con ganancia detal inferior a este %.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <Save size={18} />
              )}
              {saving ? 'Guardando...' : 'Guardar configuracion'}
            </button>
          </div>
        </form>

        {/* Print area for this PC */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Printer size={20} className="text-green-400" />
            <h2 className="text-lg font-semibold text-white">Area de Impresion de esta PC</h2>
          </div>
          <p className="text-sm text-slate-400 mb-4">
            Selecciona el area de impresion que esta PC monitoreara. Al cobrar una factura,
            se imprimiran automaticamente los tickets de los productos asignados a esta area.
          </p>
          <select
            value={selectedPrintAreaId}
            onChange={(e) => handlePrintAreaChange(e.target.value)}
            className="input-field w-full md:w-80"
          >
            <option value="">Ninguna (no imprimir)</option>
            {printAreas.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
