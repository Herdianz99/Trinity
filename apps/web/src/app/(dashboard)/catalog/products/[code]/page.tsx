'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, Package, Save, Loader2, AlertTriangle,
  ChevronLeft, ChevronRight, ExternalLink, LogOut,
  Image as ImageIcon, X, MapPin,
} from 'lucide-react';
import Toggle from '@/components/toggle';
import DeactivateProductModal, { formatDeactivation, formatSaleBlock } from '@/components/deactivate-product-modal';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { getMovementSource } from '@/lib/movement-source';
import { PriceLogRow, PriceLogChanges, SourceBadge, fmtDateTime } from '@/components/price-log-changes';

// ───── types ─────
interface Product {
  id: string;
  code: string;
  barcode: string | null;
  supplierRef: string | null;
  otherCode: string | null;
  location: string | null;
  name: string;
  searchKeywords?: string; // sinonimos de busqueda activos (solo lectura)
  description: string | null;
  categoryId: string | null;
  brandId: string | null;
  supplierId: string | null;
  isService: boolean;
  purchaseUnit: string;
  saleUnit: string;
  conversionFactor: number;
  costUsd: number;
  manualCost: boolean;
  bregaApplies: boolean;
  manualPrice: boolean;
  gananciaPct: number;
  gananciaMayorPct: number;
  ivaType: string;
  priceDetal: number;
  priceMayor: number;
  weight: number;
  minStock: number;
  isActive: boolean;
  deactivationReason?: string | null;
  deactivatedAt?: string | null;
  deactivatedBy?: { id: string; name: string } | null;
  saleBlocked?: boolean;
  saleBlockReason?: string | null;
  saleBlockedAt?: string | null;
  saleBlockedBy?: { id: string; name: string } | null;
  saleBlockAuthorizedBy?: string | null;
  isOnSale?: boolean;
  applies5Pct?: boolean;
  showInStore?: boolean;
  storeFeatured?: boolean;
  primaryImageThumbUrl?: string | null;
  primaryImageMediumUrl?: string | null;
  category: { id: string; name: string; printArea?: { id: string; name: string } | null } | null;
  brand: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
  stock: { quantity: number; warehouse: { id: string; name: string } }[];
}
interface Category { id: string; name: string; bregaPct?: number; children: { id: string; name: string }[]; }
interface Brand { id: string; name: string; }
interface Supplier { id: string; name: string; isActive: boolean; }
interface Movement {
  id: string; type: string; quantity: number; costUsd: number; stockAfter: number;
  reason: string | null; reference: string | null; createdAt: string; createdById: string;
  sourceType: string | null; sourceId: string | null;
  warehouse: { id: string; name: string };
}
interface PurchaseRow {
  id: string; date: string; orderNumber: string; orderId: string;
  status: string; supplier: string; quantity: number; costUsd: number; totalUsd: number;
}

const IVA_OPTIONS = [
  { value: 'EXEMPT', label: 'Exento (0%)' },
  { value: 'REDUCED', label: 'Reducido (8%)' },
  { value: 'GENERAL', label: 'General (16%)' },
  { value: 'SPECIAL', label: 'Especial (31%)' },
];
const IVA_MULTIPLIERS: Record<string, number> = { EXEMPT: 1, REDUCED: 1.08, GENERAL: 1.16, SPECIAL: 1.31 };

const MOVEMENT_LABELS: Record<string, { label: string; color: string }> = {
  PURCHASE: { label: 'Compra', color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  SALE: { label: 'Venta', color: 'bg-green-500/10 text-green-400 border-green-500/20' },
  ADJUSTMENT_IN: { label: 'Ajuste +', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  ADJUSTMENT_OUT: { label: 'Ajuste -', color: 'bg-red-500/10 text-red-400 border-red-500/20' },
  TRANSFER_IN: { label: 'Transf. +', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
  TRANSFER_OUT: { label: 'Transf. -', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  COUNT_ADJUST: { label: 'Conteo', color: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
  RETURN_IN: { label: 'Devol. +', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  RETURN_OUT: { label: 'Devol. -', color: 'bg-red-500/10 text-red-400 border-red-500/20' },
  REPLACEMENT_IN: { label: 'Reemplazo +', color: 'bg-teal-500/10 text-teal-400 border-teal-500/20' },
  REPLACEMENT_OUT: { label: 'Reemplazo -', color: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
};

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const code = params.code as string;

  // ── Product data ──
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ── Meta data ──
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [exchangeRate, setExchangeRate] = useState(0);
  const [bregaGlobalPct, setBregaGlobalPct] = useState(0);

  // Existencia del mismo articulo en la empresa socia (integracion, opt-in)
  const [partner, setPartner] = useState<{
    enabled: boolean;
    available: boolean;
    partnerName: string;
    product?: { exists: boolean; isActive?: boolean; name?: string; stock?: number; priceDetal?: number; priceMayor?: number };
  } | null>(null);

  // ── Form state ──
  const [form, setForm] = useState<any>({});
  // Desactivar exige motivo: el toggle abre el modal y el motivo viaja en el PATCH (deactivationReason).
  const [askDeactivate, setAskDeactivate] = useState(false);
  const [askSaleBlock, setAskSaleBlock] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ── Active tab (lazy loading) ──
  const [activeTab, setActiveTab] = useState('info');

  // ── Historial de precios (bitacora). La pestaña solo aparece si el usuario tiene el permiso
  //    'bitacora-precios' (se detecta con la primera consulta: 403 = sin permiso). ──
  const [priceLogAllowed, setPriceLogAllowed] = useState(false);
  const [priceLog, setPriceLog] = useState<PriceLogRow[]>([]);
  const [priceLogTotal, setPriceLogTotal] = useState(0);
  const [priceLogPage, setPriceLogPage] = useState(1);
  const [priceLogLoading, setPriceLogLoading] = useState(false);

  // ── Galería de imágenes (lazy) + lightbox ──
  const [gallery, setGallery] = useState<any[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryLoaded, setGalleryLoaded] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);

  // ── Movements (Kardex) ──
  const [movements, setMovements] = useState<Movement[]>([]);
  const [movPage, setMovPage] = useState(1);
  const [movTotalPages, setMovTotalPages] = useState(0);
  const [movLoading, setMovLoading] = useState(false);
  const [movMeta, setMovMeta] = useState<{ balanceBefore: number; totalEntries: number; totalExits: number; total: number }>({ balanceBefore: 0, totalEntries: 0, totalExits: 0, total: 0 });

  // ── Purchase history ──
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [purchPage, setPurchPage] = useState(1);
  const [purchTotalPages, setPurchTotalPages] = useState(0);

  // ── Editable prices (Prices tab) ──
  const [priceGananciaPct, setPriceGananciaPct] = useState(0);
  const [priceFinalDetal, setPriceFinalDetal] = useState(0);
  const [priceGananciaMayorPct, setPriceGananciaMayorPct] = useState(0);
  const [priceFinalMayor, setPriceFinalMayor] = useState(0);
  const [savingPrices, setSavingPrices] = useState(false);
  const [priceMsg, setPriceMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Confirmacion de guardar con margen negativo (venta con perdida)
  const [showNegMarginConfirm, setShowNegMarginConfirm] = useState(false);
  // Borradores de texto para los inputs del panel de precios (evitan que el punto borre el campo)
  const [detalGananciaStr, setDetalGananciaStr] = useState('0');
  const [detalPriceStr, setDetalPriceStr] = useState('0');
  const [mayorGananciaStr, setMayorGananciaStr] = useState('0');
  const [mayorPriceStr, setMayorPriceStr] = useState('0');

  // Acepta punto o coma como separador decimal; devuelve 0 si no es válido
  const parseNum = (v: string | number) => {
    const n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? 0 : n;
  };
  // Mantiene solo dígitos y separadores mientras se escribe (no rompe al teclear el punto)
  const sanitizeDecimal = (v: string) => v.replace(/[^0-9.,]/g, '');

  // ── Fetch product ──
  const fetchProduct = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/proxy/products/by-code/${encodeURIComponent(code)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Error ${res.status}: Producto no encontrado`);
      }
      const data = await res.json();
      setProduct(data);
      setForm({
        name: data.name,
        barcode: data.barcode || '',
        supplierRef: data.supplierRef || '',
        otherCode: data.otherCode || '',
        location: data.location || '',
        description: data.description || '',
        categoryId: data.categoryId || '',
        brandId: data.brandId || '',
        supplierId: data.supplierId || '',
        isService: data.isService ?? false,
        purchaseUnit: data.purchaseUnit,
        saleUnit: data.saleUnit,
        conversionFactor: data.conversionFactor,
        costUsd: String(data.costUsd ?? ''),
        manualCost: data.manualCost ?? false,
        bregaApplies: data.bregaApplies,
        manualPrice: data.manualPrice ?? false,
        priceDetal: String(data.priceDetal ?? ''),
        priceMayor: String(data.priceMayor ?? ''),
        gananciaPct: String(data.gananciaPct ?? ''),
        gananciaMayorPct: String(data.gananciaMayorPct ?? ''),
        ivaType: data.ivaType,
        minStock: data.minStock,
        weight: String(data.weight ?? 0),
        isActive: data.isActive,
        saleBlocked: data.saleBlocked ?? false,
        isOnSale: data.isOnSale ?? false,
        applies5Pct: data.applies5Pct ?? false,
        showInStore: data.showInStore ?? false,
        storeFeatured: data.storeFeatured ?? false,
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [code]);

  const fetchMeta = useCallback(async () => {
    const [catRes, brandRes, supRes, configRes, rateRes] = await Promise.all([
      fetch('/api/proxy/categories'),
      fetch('/api/proxy/brands'),
      fetch('/api/proxy/suppliers'),
      fetch('/api/proxy/config'),
      fetch('/api/proxy/exchange-rate/today'),
    ]);
    if (catRes.ok) setCategories(await catRes.json());
    if (brandRes.ok) setBrands(await brandRes.json());
    if (supRes.ok) setSuppliers(await supRes.json());
    if (configRes.ok) {
      const cfg = await configRes.json();
      setBregaGlobalPct(cfg.bregaGlobalPct || 0);
    }
    if (rateRes.ok) {
      const text = await rateRes.text();
      if (text) { try { const rate = JSON.parse(text); setExchangeRate(rate.rate || 0); } catch {} }
    }
  }, []);

  const fetchMovements = useCallback(async () => {
    if (!product) return;
    setMovLoading(true);
    try {
      const res = await fetch(`/api/proxy/stock-movements/kardex/${product.id}?page=${movPage}&limit=50`);
      if (res.ok) {
        const data = await res.json();
        setMovements(data.data);
        setMovTotalPages(data.meta.totalPages);
        setMovMeta({
          balanceBefore: data.meta.balanceBefore,
          totalEntries: data.meta.totalEntries,
          totalExits: data.meta.totalExits,
          total: data.meta.total,
        });
      }
    } catch { /* ignore */ } finally {
      setMovLoading(false);
    }
  }, [product, movPage]);

  const fetchPurchases = useCallback(async () => {
    if (!product) return;
    setPurchasesLoading(true);
    try {
      const res = await fetch(`/api/proxy/products/${product.id}/purchases?page=${purchPage}&limit=20`);
      if (res.ok) {
        const data = await res.json();
        setPurchases(data.data);
        setPurchTotalPages(data.meta.totalPages);
      }
    } catch { /* ignore */ } finally {
      setPurchasesLoading(false);

    }
  }, [product, purchPage]);

  const fetchGallery = useCallback(async () => {
    if (!product) return;
    setGalleryLoading(true);
    try {
      const res = await fetch(`/api/proxy/products/${product.id}/images`);
      setGallery(res.ok ? await res.json() : []);
    } catch { setGallery([]); } finally { setGalleryLoading(false); setGalleryLoaded(true); }
  }, [product]);

  useEffect(() => { fetchProduct(); fetchMeta(); }, [fetchProduct, fetchMeta]);

  useEffect(() => {
    if (product) document.title = `${product.code} - ${product.name} | Trinity ERP`;
  }, [product]);

  // Consulta la existencia del articulo en la empresa socia (dormido si no hay integracion)
  useEffect(() => {
    if (!code) return;
    let cancel = false;
    fetch(`/api/proxy/integration/partner/product/${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancel) setPartner(d); })
      .catch(() => { if (!cancel) setPartner(null); });
    return () => { cancel = true; };
  }, [code]);

  // Historial de precios: se consulta al cargar el producto (asi se sabe si mostrar la pestaña) y al paginar.
  useEffect(() => {
    if (!product) return;
    let cancel = false;
    setPriceLogLoading(true);
    fetch(`/api/proxy/price-log/product/${product.id}?page=${priceLogPage}&limit=20`)
      .then(async (r) => {
        if (cancel) return;
        if (!r.ok) { setPriceLogAllowed(false); return; }
        const d = await r.json();
        setPriceLogAllowed(true);
        setPriceLog(d.data || []);
        setPriceLogTotal(d.total || 0);
      })
      .catch(() => {})
      .finally(() => { if (!cancel) setPriceLogLoading(false); });
    return () => { cancel = true; };
  }, [product, priceLogPage]);

  // Lazy load: fetch movements only when tab is active
  useEffect(() => {
    if (activeTab === 'movements' && product) fetchMovements();
  }, [activeTab, product, movPage, fetchMovements]);

  // Lazy load: fetch purchases only when tab is active
  useEffect(() => {
    if (activeTab === 'purchases' && product) fetchPurchases();
  }, [activeTab, product, purchPage, fetchPurchases]);

  // Lazy load: fetch galería only when tab is active
  useEffect(() => {
    if (activeTab === 'gallery' && product && !galleryLoaded) fetchGallery();
  }, [activeTab, product, galleryLoaded, fetchGallery]);

  // Sync editable price fields when product loads
  useEffect(() => {
    if (product) {
      setPriceGananciaPct(product.gananciaPct);
      setPriceGananciaMayorPct(product.gananciaMayorPct);
      setPriceFinalDetal(product.priceDetal);
      setPriceFinalMayor(product.priceMayor);
      setDetalGananciaStr(product.gananciaPct.toFixed(2));
      setMayorGananciaStr(product.gananciaMayorPct.toFixed(2));
      setDetalPriceStr(product.priceDetal.toFixed(2));
      setMayorPriceStr(product.priceMayor.toFixed(2));
    }
  }, [product]);

  // ── Save handler ──
  async function handleSave(e?: React.FormEvent): Promise<boolean> {
    if (e) e.preventDefault();
    if (!product) return false;
    setSaving(true);
    setSaveMsg(null);
    try {
      // Los precios (costo, IVA, brecha, manual, ganancias) se gestionan en el tab "Precios".
      // Aqui solo se guardan datos no relacionados al precio.
      const body: any = {
        name: form.name,
        barcode: (form.barcode || '').trim() || null,
        // Vacio => null para BORRAR el valor. Con undefined el campo no viajaba en el JSON y la API
        // lo dejaba como estaba (decia "guardado" pero la ref./marca seguian ahi).
        supplierRef: (form.supplierRef || '').trim() || null,
        otherCode: (form.otherCode || '').trim() || null,
        location: (form.location || '').trim() || null,
        description: (form.description || '').trim() || null,
        categoryId: form.categoryId || null,
        brandId: form.brandId || null,
        supplierId: form.supplierId || null,
        isService: form.isService,
        purchaseUnit: form.purchaseUnit,
        saleUnit: form.saleUnit,
        conversionFactor: Number(form.conversionFactor),
        minStock: Number(form.minStock),
        weight: parseNum(form.weight),
        isActive: form.isActive,
        deactivationReason: form.isActive === false && product.isActive ? form.deactivationReason : undefined,
        saleBlocked: form.saleBlocked,
        saleBlockReason: form.saleBlocked && !product.saleBlocked ? form.saleBlockReason : undefined,
        isOnSale: form.isOnSale,
        applies5Pct: form.applies5Pct,
        showInStore: form.showInStore,
        storeFeatured: form.storeFeatured,
      };
      const res = await fetch(`/api/proxy/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const updated = await res.json();
        setProduct(updated);
        setSaveMsg({ type: 'success', text: 'Producto actualizado' });
        return true;
      } else {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error');
      }
    } catch (err: any) {
      setSaveMsg({ type: 'error', text: err.message || 'Error al guardar' });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndExit() {
    const ok = await handleSave();
    if (ok) router.push('/catalog/products');
  }

  // ── Price editing handlers ──
  // Brecha efectiva del producto: la de su categoria RAIZ si tiene (>0); si no, la global.
  // (Mismo criterio que el backend: resolveBregaPct.) Se usa en toda la vista previa de precios.
  const rootBregaPct = (() => {
    const cid = form.categoryId;
    if (!cid) return 0;
    for (const root of categories) {
      if (root.id === cid) return root.bregaPct || 0;
      if (root.children?.some((c) => c.id === cid)) return root.bregaPct || 0;
    }
    return 0;
  })();
  const effectiveBregaPct = rootBregaPct > 0 ? rootBregaPct : bregaGlobalPct;

  // Reciben texto crudo: se guarda el borrador tal cual y se calcula con parseNum (acepta . y ,)
  function handleDetalGananciaChange(raw: string) {
    setDetalGananciaStr(sanitizeDecimal(raw));
    const value = parseNum(raw);
    setPriceGananciaPct(value);
    if (!product) return;
    const cost = parseNum(form.costUsd);
    const brechaM = form.bregaApplies ? (1 + effectiveBregaPct / 100) : 1;
    const ivaM = IVA_MULTIPLIERS[form.ivaType] || 1.16;
    const price = cost * brechaM * (1 + value / 100) * ivaM;
    setPriceFinalDetal(price);
    setDetalPriceStr(price.toFixed(2));
  }

  function handleDetalPriceChange(raw: string) {
    setDetalPriceStr(sanitizeDecimal(raw));
    const value = parseNum(raw);
    setPriceFinalDetal(value);
    if (!product) return;
    const cost = parseNum(form.costUsd);
    const brechaM = form.bregaApplies ? (1 + effectiveBregaPct / 100) : 1;
    const ivaM = IVA_MULTIPLIERS[form.ivaType] || 1.16;
    const base = cost * brechaM * ivaM;
    if (base > 0) {
      const g = ((value / base) - 1) * 100;
      setPriceGananciaPct(g);
      setDetalGananciaStr(g.toFixed(2));
    }
  }

  function handleMayorGananciaChange(raw: string) {
    setMayorGananciaStr(sanitizeDecimal(raw));
    const value = parseNum(raw);
    setPriceGananciaMayorPct(value);
    if (!product) return;
    const cost = parseNum(form.costUsd);
    const brechaM = form.bregaApplies ? (1 + effectiveBregaPct / 100) : 1;
    const ivaM = IVA_MULTIPLIERS[form.ivaType] || 1.16;
    const price = cost * brechaM * (1 + value / 100) * ivaM;
    setPriceFinalMayor(price);
    setMayorPriceStr(price.toFixed(2));
  }

  function handleMayorPriceChange(raw: string) {
    setMayorPriceStr(sanitizeDecimal(raw));
    const value = parseNum(raw);
    setPriceFinalMayor(value);
    if (!product) return;
    const cost = parseNum(form.costUsd);
    const brechaM = form.bregaApplies ? (1 + effectiveBregaPct / 100) : 1;
    const ivaM = IVA_MULTIPLIERS[form.ivaType] || 1.16;
    const base = cost * brechaM * ivaM;
    if (base > 0) {
      const g = ((value / base) - 1) * 100;
      setPriceGananciaMayorPct(g);
      setMayorGananciaStr(g.toFixed(2));
    }
  }

  // Recalcula los precios finales a partir de la ganancia actual cuando cambia
  // la base (costo / brecha / IVA). La ganancia no se toca, solo el precio resultante.
  function recomputeFinalsFromGanancia(cost: number, brechaApplies: boolean, ivaType: string) {
    const base = cost * (brechaApplies ? (1 + effectiveBregaPct / 100) : 1) * (IVA_MULTIPLIERS[ivaType] || 1.16);
    const pd = base * (1 + priceGananciaPct / 100);
    setPriceFinalDetal(pd);
    setDetalPriceStr(pd.toFixed(2));
    const pm = base * (1 + priceGananciaMayorPct / 100);
    setPriceFinalMayor(pm);
    setMayorPriceStr(pm.toFixed(2));
  }

  function handlePriceCostChange(raw: string) {
    const clean = sanitizeDecimal(raw);
    setForm((f: any) => ({ ...f, costUsd: clean }));
    recomputeFinalsFromGanancia(parseNum(clean), form.bregaApplies, form.ivaType);
  }

  function handlePriceIvaChange(val: string) {
    setForm((f: any) => ({ ...f, ivaType: val }));
    recomputeFinalsFromGanancia(parseNum(form.costUsd), form.bregaApplies, val);
  }

  function handlePriceBrechaToggle(checked: boolean) {
    setForm((f: any) => ({ ...f, bregaApplies: checked }));
    recomputeFinalsFromGanancia(parseNum(form.costUsd), checked, form.ivaType);
  }

  function handlePriceManualToggle(checked: boolean) {
    setForm((f: any) => {
      const next = { ...f, manualPrice: checked };
      if (checked) {
        // Al pasar a manual, sembrar los precios finales con lo ya calculado
        next.priceDetal = (priceFinalDetal || parseNum(f.priceDetal) || 0).toFixed(2);
        next.priceMayor = (priceFinalMayor || parseNum(f.priceMayor) || 0).toFixed(2);
      }
      return next;
    });
    if (!checked) {
      recomputeFinalsFromGanancia(parseNum(form.costUsd), form.bregaApplies, form.ivaType);
    }
  }

  // Guarda con guarda de margen negativo: si detal o mayor quedan en negativo,
  // pide confirmacion (venta con perdida) antes de guardar.
  function handleSavePrices() {
    if (!product) return;
    // Aplica tanto si edita la ganancia % como si teclea un precio manual < costo
    // (en ambos casos priceGananciaPct/priceGananciaMayorPct quedan en negativo).
    if (priceGananciaPct < 0 || priceGananciaMayorPct < 0) {
      setShowNegMarginConfirm(true);
      return;
    }
    doSavePrices();
  }

  async function doSavePrices() {
    if (!product) return;
    setShowNegMarginConfirm(false);
    setSavingPrices(true);
    setPriceMsg(null);
    try {
      const body: any = {
        costUsd: parseNum(form.costUsd),
        manualCost: form.manualCost,
        ivaType: form.ivaType,
        bregaApplies: form.bregaApplies,
        manualPrice: form.manualPrice,
        gananciaPct: Number(priceGananciaPct.toFixed(2)),
        gananciaMayorPct: Number(priceGananciaMayorPct.toFixed(2)),
      };
      if (form.manualPrice) {
        body.priceDetal = parseNum(form.priceDetal);
        body.priceMayor = parseNum(form.priceMayor);
      }
      const res = await fetch(`/api/proxy/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const updated = await res.json();
        setProduct(updated);
        setForm((f: any) => ({
          ...f,
          costUsd: String(updated.costUsd ?? ''),
          manualCost: updated.manualCost ?? false,
          ivaType: updated.ivaType,
          bregaApplies: updated.bregaApplies,
          manualPrice: updated.manualPrice,
          gananciaPct: String(updated.gananciaPct ?? ''),
          gananciaMayorPct: String(updated.gananciaMayorPct ?? ''),
          priceDetal: String(updated.priceDetal ?? ''),
          priceMayor: String(updated.priceMayor ?? ''),
        }));
        setPriceMsg({ type: 'success', text: 'Precios actualizados correctamente' });
      } else {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al guardar');
      }
    } catch (err: any) {
      setPriceMsg({ type: 'error', text: err.message || 'Error al guardar precios' });
    } finally {
      setSavingPrices(false);
    }
  }

  // ── Helpers ──
  const allCategories: { id: string; name: string; isChild: boolean }[] = [];
  categories.forEach(cat => {
    allCategories.push({ id: cat.id, name: cat.name, isChild: false });
    cat.children?.forEach(child => {
      allCategories.push({ id: child.id, name: `  ${child.name}`, isChild: true });
    });
  });

  function calcPrice(costUsd: number, gananciaPct: number, bregaApplies: boolean, ivaType: string) {
    const brecha = bregaApplies ? effectiveBregaPct : 0;
    return costUsd * (1 + brecha / 100) * (1 + gananciaPct / 100) * (IVA_MULTIPLIERS[ivaType] || 1.16);
  }

  function fmtDate(iso: string) {
    const d = new Date(iso);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  }

  // ── Loading / Error ──
  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="animate-spin text-green-500" size={32} />
    </div>
  );
  if (error || !product) return (
    <div className="text-center py-20">
      <p className="text-red-400 mb-4">{error || 'Producto no encontrado'}</p>
      <button onClick={() => router.push('/catalog/products')} className="btn-secondary">
        Volver a productos
      </button>
    </div>
  );

  const totalStock = product.stock?.reduce((s, st) => s + st.quantity, 0) || 0;
  const costUsd = parseNum(form.costUsd);

  const brecha = form.bregaApplies ? effectiveBregaPct : 0;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/catalog/products')}
            className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
            <Package className="text-green-400" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{product.name}</h1>
            <p className="text-slate-400 text-sm flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-green-400">{product.code}</span>
              {product.barcode && <span className="text-slate-500">| {product.barcode}</span>}
              {product.location && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-medium">
                  <MapPin size={12} /> {product.location}
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {product.isService && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">SERVICIO</span>
          )}
          {product.isActive ? (
            <span className="text-xs px-2.5 py-1 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">Activo</span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">Inactivo</span>
          )}
        </div>
      </div>

      {!product.isActive && (
        <div className="mb-4 p-3 rounded-lg border text-sm bg-red-500/5 border-red-500/20 text-red-300">
          {formatDeactivation(product)}
        </div>
      )}

      {product.saleBlocked && (
        <div className="mb-4 p-3 rounded-lg border text-sm bg-orange-500/5 border-orange-500/20 text-orange-300">
          {formatSaleBlock(product)}
        </div>
      )}

      <DeactivateProductModal
        open={askSaleBlock}
        productLabel={`${product.code} - ${product.name}`}
        title="Bloquear para la venta"
        reasonLabel="Motivo del bloqueo"
        confirmLabel="Bloquear"
        placeholder="Ej: precio por revisar, mercancía dañada, esperando conteo..."
        onConfirm={reason => {
          setForm((f: any) => ({ ...f, saleBlocked: true, saleBlockReason: reason }));
          setAskSaleBlock(false);
        }}
        onCancel={() => setAskSaleBlock(false)}
      />

      <DeactivateProductModal
        open={askDeactivate}
        productLabel={`${product.code} - ${product.name}`}
        onConfirm={reason => {
          setForm((f: any) => ({ ...f, isActive: false, deactivationReason: reason }));
          setAskDeactivate(false);
        }}
        onCancel={() => setAskDeactivate(false)}
      />

      {saveMsg && (
        <div className={`mb-4 p-3 rounded-lg border text-sm ${saveMsg.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {saveMsg.text}
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="info">Informacion General</TabsTrigger>
          <TabsTrigger value="gallery">Galeria</TabsTrigger>
          <TabsTrigger value="stock">Existencias</TabsTrigger>
          <TabsTrigger value="movements">Movimientos</TabsTrigger>
          <TabsTrigger value="purchases">Historial de compras</TabsTrigger>
          <TabsTrigger value="prices">Precios</TabsTrigger>
          {priceLogAllowed && <TabsTrigger value="price-log">Historial de precios</TabsTrigger>}
        </TabsList>

        {/* ═══ TAB: Informacion General ═══ */}
        <TabsContent value="info">
          <form onSubmit={handleSave} className="card p-6 space-y-5">
            {/* Basic fields */}
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Datos basicos</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Codigo</label>
                  <input type="text" value={product.code} disabled className="input-field !py-2 text-sm opacity-60" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Barcode</label>
                  <input type="text" value={form.barcode || ''} onChange={e => setForm((f: any) => ({ ...f, barcode: e.target.value }))} className="input-field !py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Ref. Proveedor</label>
                  <input type="text" value={form.supplierRef || ''} onChange={e => setForm((f: any) => ({ ...f, supplierRef: e.target.value }))} className="input-field !py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Otro codigo</label>
                  <input type="text" value={form.otherCode || ''} onChange={e => setForm((f: any) => ({ ...f, otherCode: e.target.value }))} className="input-field !py-2 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 mt-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Nombre *</label>
                  <input type="text" value={form.name || ''} onChange={e => setForm((f: any) => ({ ...f, name: e.target.value }))} className="input-field !py-2 text-sm" required />
                  {product.searchKeywords && (
                    <p className="text-xs text-slate-500 mt-1">
                      Tambien se encuentra como: <span className="text-cyan-400">{product.searchKeywords}</span>
                      {' '}<a href="/catalog/synonyms" className="underline hover:text-slate-300">(sinonimos)</a>
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1 flex items-center gap-1">
                    <MapPin size={12} className="text-emerald-400" /> Ubicacion
                  </label>
                  <input
                    type="text"
                    value={form.location || ''}
                    onChange={e => setForm((f: any) => ({ ...f, location: e.target.value }))}
                    placeholder="Ej: Pasillo 3, Estante B, Nivel 2"
                    maxLength={200}
                    className="input-field !py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Descripcion</label>
                  <textarea value={form.description || ''} onChange={e => setForm((f: any) => ({ ...f, description: e.target.value }))} className="input-field !py-2 text-sm" rows={2} />
                </div>
              </div>
            </div>

            {/* Classification */}
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Clasificacion</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Categoria</label>
                  <select value={form.categoryId || ''} onChange={e => setForm((f: any) => ({ ...f, categoryId: e.target.value }))} className="input-field !py-2 text-sm">
                    <option value="">Sin categoria</option>
                    {allCategories.map(c => <option key={c.id} value={c.id}>{c.isChild ? `└ ${c.name.trim()}` : c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Marca</label>
                  <select value={form.brandId || ''} onChange={e => setForm((f: any) => ({ ...f, brandId: e.target.value }))} className="input-field !py-2 text-sm">
                    <option value="">Sin marca</option>
                    {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Proveedor principal</label>
                  <select value={form.supplierId || ''} onChange={e => setForm((f: any) => ({ ...f, supplierId: e.target.value }))} className="input-field !py-2 text-sm">
                    <option value="">Sin proveedor</option>
                    {suppliers.filter(s => s.isActive || s.id === form.supplierId).map(s => <option key={s.id} value={s.id}>{s.name}{s.isActive ? '' : ' — inactivo'}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Units */}
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Unidades</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Unidad de compra</label>
                  <input type="text" value={form.purchaseUnit || ''} onChange={e => setForm((f: any) => ({ ...f, purchaseUnit: e.target.value }))} className="input-field !py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Unidad de venta</label>
                  <input type="text" value={form.saleUnit || ''} onChange={e => setForm((f: any) => ({ ...f, saleUnit: e.target.value }))} className="input-field !py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Factor conversion</label>
                  <input type="number" step="0.001" value={form.conversionFactor ?? ''} onChange={e => setForm((f: any) => ({ ...f, conversionFactor: Number(e.target.value) }))} className="input-field !py-2 text-sm" />
                </div>
              </div>
            </div>

            {/* Stock minimum */}
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Inventario</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Stock minimo</label>
                  <input type="number" step="1" value={form.minStock ?? ''} onChange={e => setForm((f: any) => ({ ...f, minStock: Number(e.target.value) }))} className="input-field !py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Peso unitario (kg)</label>
                  <input type="text" inputMode="decimal" value={form.weight ?? ''} onChange={e => setForm((f: any) => ({ ...f, weight: sanitizeDecimal(e.target.value) }))} className="input-field !py-2 text-sm font-mono" placeholder="0" />
                </div>
                <div className="flex items-end pb-1">
                  <Toggle checked={form.isService ?? false} onChange={v => setForm((f: any) => ({ ...f, isService: v }))} label="Es servicio (no maneja inventario)" color="cyan" />
                </div>
                <div className="flex items-end pb-1">
                  <div className="min-w-0">
                    <Toggle
                      checked={form.isActive ?? true}
                      onChange={v => {
                        if (!v && product.isActive) setAskDeactivate(true);
                        else setForm((f: any) => ({ ...f, isActive: v, deactivationReason: undefined }));
                      }}
                      label="Producto activo"
                    />
                    {form.isActive === false && product.isActive && form.deactivationReason && (
                      <p className="mt-1 text-xs text-red-400/90 line-clamp-2" title={form.deactivationReason}>Motivo: {form.deactivationReason} (se aplica al guardar)</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 pb-1">
                  <Toggle
                    checked={!form.saleBlocked}
                    onChange={v => {
                      if (!v && !product.saleBlocked) setAskSaleBlock(true);
                      else setForm((f: any) => ({ ...f, saleBlocked: !v, saleBlockReason: undefined }));
                    }}
                    label="Activo para la venta"
                  />
                  {form.saleBlocked && (
                    <span className="text-xs text-red-400/90 line-clamp-2" title={form.saleBlockReason || undefined}>
                      Bloqueado: no se puede facturar{form.saleBlockReason && !product.saleBlocked ? ` · Motivo: ${form.saleBlockReason} (se aplica al guardar)` : ''}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 pb-1">
                  <Toggle checked={form.isOnSale ?? false} onChange={v => setForm((f: any) => ({ ...f, isOnSale: v }))} label="Oferta" color="amber" />
                  {form.isOnSale && <span className="text-xs text-amber-400/90">Sale de primero y resaltado en el POS</span>}
                </div>
                <div className="flex items-center gap-2 pb-1">
                  <Toggle checked={form.applies5Pct ?? false} onChange={v => setForm((f: any) => ({ ...f, applies5Pct: v }))} label="Aplica 5%" />
                </div>
                <div className="flex items-end pb-1">
                  <Toggle checked={form.showInStore ?? false} onChange={v => setForm((f: any) => ({ ...f, showInStore: v }))} label="Mostrar en tienda online" color="blue" />
                </div>
                <div className="flex items-end pb-1">
                  <Toggle checked={form.storeFeatured ?? false} onChange={v => setForm((f: any) => ({ ...f, storeFeatured: v }))} label="Destacado en tienda" color="blue" disabled={!form.showInStore} />
                </div>
              </div>
            </div>

            {/* Actions */}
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
          </form>
        </TabsContent>

        {/* ═══ TAB: Galería ═══ */}
        <TabsContent value="gallery">
          <div className="card p-6">
            {galleryLoading ? (
              <div className="flex justify-center py-16"><Loader2 className="animate-spin text-emerald-500" size={28} /></div>
            ) : gallery.length === 0 ? (
              <div className="text-center py-16 text-slate-500 text-sm">
                <ImageIcon size={40} className="mx-auto mb-3 text-slate-600" />
                Este artículo no tiene fotos.
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-500 mb-3">{gallery.length} foto(s) — toca cualquiera para ampliarla.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {gallery.map((img) => (
                    <div key={img.id} className="relative">
                      <img
                        src={img.mediumUrl || img.thumbUrl}
                        alt=""
                        loading="lazy"
                        onClick={() => setLightbox(img.mediumUrl || img.thumbUrl)}
                        className="w-full aspect-square object-contain rounded-lg border border-slate-700 bg-slate-900 cursor-zoom-in"
                      />
                      {img.isPrimary && (
                        <span className="absolute top-1.5 left-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">Principal</span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </TabsContent>

        {/* ═══ TAB: Existencias ═══ */}
        <TabsContent value="stock">
          {/* Existencia en la empresa socia (integracion, opt-in) */}
          {partner?.enabled && (
            <div className="card p-4 mb-4">
              <h3 className="text-sm font-semibold text-slate-300 mb-2">En {partner.partnerName}</h3>
              {!partner.available ? (
                <p className="text-sm text-slate-500">No disponible (empresa socia sin conexion).</p>
              ) : !partner.product?.exists ? (
                <p className="text-sm text-slate-500">Este articulo no existe en {partner.partnerName}.</p>
              ) : (
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Existencia</div>
                    <div className="text-white font-semibold">{partner.product.stock ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Precio detal</div>
                    <div className="text-white font-semibold">${(partner.product.priceDetal ?? 0).toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Precio mayor</div>
                    <div className="text-white font-semibold">${(partner.product.priceMayor ?? 0).toFixed(2)}</div>
                  </div>
                </div>
              )}
              {partner.available && partner.product?.exists && (
                <a
                  href={`/catalog/partner-transfers/new?kind=request&requestCode=${encodeURIComponent(code)}`}
                  className="inline-flex items-center gap-1.5 mt-3 text-sm font-semibold text-sky-400 hover:text-sky-300"
                >
                  Solicitar traslado de este artículo →
                </a>
              )}
            </div>
          )}
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="text-left px-4 py-3 text-slate-400 font-medium">Almacen</th>
                  <th className="text-right px-4 py-3 text-slate-400 font-medium">Stock actual</th>
                  <th className="text-left px-4 py-3 text-slate-400 font-medium">Unidad</th>
                </tr>
              </thead>
              <tbody>
                {product.stock.length === 0 ? (
                  <tr><td colSpan={3} className="text-center py-8 text-slate-500">Sin existencias registradas</td></tr>
                ) : product.stock.map(s => {
                  const isZero = s.quantity === 0;
                  const isLow = s.quantity > 0 && s.quantity < product.minStock;
                  return (
                    <tr key={s.warehouse.id} className="border-b border-slate-700/30">
                      <td className="px-4 py-3 text-white">{s.warehouse.name}</td>
                      <td className={`px-4 py-3 text-right font-mono ${isZero ? 'text-red-400' : isLow ? 'text-amber-400' : 'text-white'}`}>
                        {s.quantity}
                        {isLow && <AlertTriangle size={12} className="inline ml-1" />}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{product.saleUnit}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-700/50 bg-slate-800/30">
                  <td className="px-4 py-3 text-slate-300 font-semibold">Total</td>
                  <td className={`px-4 py-3 text-right font-mono font-semibold ${totalStock < product.minStock ? 'text-amber-400' : 'text-white'}`}>
                    {totalStock}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{product.saleUnit}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </TabsContent>

        {/* ═══ TAB: Movimientos (Kardex) ═══ */}
        <TabsContent value="movements">
          <div className="card overflow-hidden">
            {movLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-green-500" size={24} />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700/50">
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Fecha</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Tipo</th>
                        <th className="text-right px-4 py-3 text-slate-400 font-medium">Cantidad</th>
                        <th className="text-right px-4 py-3 text-slate-400 font-medium">Costo unit.</th>
                        <th className="text-right px-4 py-3 text-slate-400 font-medium">Stock despues</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Almacen</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Referencia</th>
                        <th className="text-center px-4 py-3 text-slate-400 font-medium w-24"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {movements.length === 0 ? (
                        <tr><td colSpan={8} className="text-center py-8 text-slate-500">Sin movimientos</td></tr>
                      ) : movements.map(mov => {
                        const ml = MOVEMENT_LABELS[mov.type] || { label: mov.type, color: 'bg-slate-500/10 text-slate-400 border-slate-500/20' };
                        const source = getMovementSource(mov.sourceType, mov.sourceId);
                        const isEntry = ['PURCHASE', 'ADJUSTMENT_IN', 'TRANSFER_IN', 'COUNT_ADJUST'].includes(mov.type) && mov.quantity > 0;
                        return (
                          <tr
                            key={mov.id}
                            onClick={source ? () => router.push(source.href) : undefined}
                            className={`border-b border-slate-700/30 transition-colors ${source ? 'cursor-pointer hover:bg-slate-700/50' : 'hover:bg-slate-800/40'}`}
                          >
                            <td className="px-4 py-3 text-slate-300">{fmtDate(mov.createdAt)}</td>
                            <td className="px-4 py-3">
                              <span className={`text-xs px-2 py-0.5 rounded-full border ${ml.color}`}>{ml.label}</span>
                            </td>
                            <td className={`px-4 py-3 text-right font-mono ${isEntry ? 'text-green-400' : 'text-red-400'}`}>
                              {isEntry ? '+' : ''}{mov.quantity}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-300">
                              {mov.costUsd > 0 ? `$${mov.costUsd.toFixed(2)}` : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-white font-semibold">
                              {mov.stockAfter}
                            </td>
                            <td className="px-4 py-3 text-slate-400">{mov.warehouse.name}</td>
                            <td className="px-4 py-3 text-slate-400 font-mono text-xs">{mov.reference || mov.reason || '—'}</td>
                            <td className="px-4 py-3 text-center">
                              {source && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); router.push(source.href); }}
                                  className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 mx-auto whitespace-nowrap"
                                  title={source.label}
                                >
                                  {source.label} <ExternalLink size={10} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {movements.length > 0 && (
                      <tfoot>
                        <tr className="border-t border-slate-700/50 bg-slate-800/30">
                          <td colSpan={2} className="px-4 py-3 text-slate-300 font-semibold">Totales</td>
                          <td className="px-4 py-3 text-right font-mono">
                            <span className="text-green-400">+{movMeta.totalEntries}</span>
                            {' / '}
                            <span className="text-red-400">-{movMeta.totalExits}</span>
                          </td>
                          <td colSpan={2} className="px-4 py-3 text-right font-mono text-white font-semibold">
                            Saldo: {movements.length > 0 ? movements[0].stockAfter : 0}
                          </td>
                          <td colSpan={3}></td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                {movTotalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/50">
                    <span className="text-sm text-slate-400">Pagina {movPage} de {movTotalPages}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setMovPage(p => Math.max(1, p - 1))} disabled={movPage <= 1} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30 transition-colors">
                        <ChevronLeft size={16} />
                      </button>
                      <button onClick={() => setMovPage(p => Math.min(movTotalPages, p + 1))} disabled={movPage >= movTotalPages} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30 transition-colors">
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </TabsContent>

        {/* ═══ TAB: Historial de compras ═══ */}
        <TabsContent value="purchases">
          <div className="card overflow-hidden">
            {purchasesLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-green-500" size={24} />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700/50">
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Fecha</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Factura de compra</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Proveedor</th>
                        <th className="text-right px-4 py-3 text-slate-400 font-medium">Cant. recibida</th>
                        <th className="text-right px-4 py-3 text-slate-400 font-medium">Costo USD</th>
                        <th className="text-right px-4 py-3 text-slate-400 font-medium">Total USD</th>
                        <th className="text-center px-4 py-3 text-slate-400 font-medium w-24"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchases.length === 0 ? (
                        <tr><td colSpan={7} className="text-center py-8 text-slate-500">Sin historial de compras</td></tr>
                      ) : purchases.map(p => (
                        <tr key={p.id} className="border-b border-slate-700/30 hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-3 text-slate-300">{fmtDate(p.date)}</td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">{p.orderNumber}</span>
                          </td>
                          <td className="px-4 py-3 text-white">{p.supplier}</td>
                          <td className="px-4 py-3 text-right font-mono text-white">{p.quantity}</td>
                          <td className="px-4 py-3 text-right font-mono text-slate-300">${p.costUsd.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right font-mono text-white">${p.totalUsd.toFixed(2)}</td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => router.push(`/purchases/${p.orderId}`)}
                              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 mx-auto"
                            >
                              Ver orden <ExternalLink size={10} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {purchTotalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/50">
                    <span className="text-sm text-slate-400">Pagina {purchPage} de {purchTotalPages}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setPurchPage(p => Math.max(1, p - 1))} disabled={purchPage <= 1} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30 transition-colors">
                        <ChevronLeft size={16} />
                      </button>
                      <button onClick={() => setPurchPage(p => Math.min(purchTotalPages, p + 1))} disabled={purchPage >= purchTotalPages} className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30 transition-colors">
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </TabsContent>

        {/* ═══ TAB: Historial de precios (bitacora) ═══ */}
        {priceLogAllowed && (
          <TabsContent value="price-log">
            <div className="card overflow-hidden">
              {priceLogLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-emerald-500" size={28} /></div>
              ) : priceLog.length === 0 ? (
                <p className="py-12 text-center text-slate-500 text-sm">
                  Todavía no hay cambios registrados. La bitácora guarda los cambios desde su instalación.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700/50">
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Fecha</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Usuario</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Origen</th>
                        <th className="text-left px-4 py-3 text-slate-400 font-medium">Cambios</th>
                      </tr>
                    </thead>
                    <tbody>
                      {priceLog.map((r) => (
                        <tr key={r.id} className="border-b border-slate-800/60 align-top">
                          <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                          <td className="px-4 py-2.5 text-slate-300">{r.userName ?? <span className="text-red-300/80">(sin usuario)</span>}</td>
                          <td className="px-4 py-2.5"><SourceBadge row={r} /></td>
                          <td className="px-4 py-2.5"><PriceLogChanges row={r} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {priceLogTotal > 20 && (
                <div className="flex items-center justify-center gap-3 py-3 text-sm text-slate-400 border-t border-slate-700/50">
                  <button disabled={priceLogPage <= 1} onClick={() => setPriceLogPage((p) => p - 1)} className="btn-secondary !py-1 !px-3 disabled:opacity-40">Anterior</button>
                  Página {priceLogPage} de {Math.ceil(priceLogTotal / 20)}
                  <button disabled={priceLogPage >= Math.ceil(priceLogTotal / 20)} onClick={() => setPriceLogPage((p) => p + 1)} className="btn-secondary !py-1 !px-3 disabled:opacity-40">Siguiente</button>
                </div>
              )}
            </div>
          </TabsContent>
        )}

        {/* ═══ TAB: Precios (Editable) ═══ */}
        <TabsContent value="prices">
          <div className="card p-6 space-y-6">
            {priceMsg && (
              <div className={`p-3 rounded-lg border text-sm ${priceMsg.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                {priceMsg.text}
              </div>
            )}

            {/* Costo y configuracion (editable) */}
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Costo y configuracion</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Costo USD</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.costUsd ?? ''}
                    onChange={e => handlePriceCostChange(e.target.value)}
                    className="input-field !py-2.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">IVA</label>
                  <select
                    value={form.ivaType || 'GENERAL'}
                    onChange={e => handlePriceIvaChange(e.target.value)}
                    className="input-field !py-2.5 text-sm"
                  >
                    {IVA_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <Toggle checked={form.bregaApplies ?? true} onChange={v => handlePriceBrechaToggle(v)} disabled={form.manualPrice} label={`Aplica brecha (${effectiveBregaPct}%${rootBregaPct > 0 ? ' · de la categoria' : ''})`} />
                </div>
                <div className="flex items-end pb-1">
                  <Toggle checked={form.manualPrice ?? false} onChange={v => handlePriceManualToggle(v)} color="amber" label="Precio manual" />
                </div>
                <div className="flex items-end pb-1" title="Si esta tildado, las compras y reemplazos NO cambian el costo. Solo lo cambias tu aqui a mano.">
                  <Toggle checked={form.manualCost ?? false} onChange={v => setForm((f: any) => ({ ...f, manualCost: v }))} label="Costo manual 🔒" />
                </div>
              </div>
              {form.manualCost && (
                <p className="mt-2 text-xs text-emerald-400/90">
                  Costo congelado: las compras y reemplazos no lo actualizan. Se cambia solo desde aqui.
                </p>
              )}
            </div>

            {form.manualPrice ? (
              <>
                <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <p className="text-sm text-amber-400">Precio manual activo: escribe directamente el precio final (con IVA). No se calcula desde la ganancia.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-amber-400 mb-1">Precio Detal (final c/IVA)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={form.priceDetal ?? ''}
                      onChange={e => setForm((f: any) => ({ ...f, priceDetal: sanitizeDecimal(e.target.value) }))}
                      className="input-field !py-2.5 text-sm font-mono !border-amber-500/30 focus:!border-amber-500"
                    />
                    {exchangeRate > 0 && <p className="text-xs text-slate-500 mt-1 font-mono">= Bs {(parseNum(form.priceDetal) * exchangeRate).toFixed(2)}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-amber-400 mb-1">Precio Mayor (final c/IVA)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={form.priceMayor ?? ''}
                      onChange={e => setForm((f: any) => ({ ...f, priceMayor: sanitizeDecimal(e.target.value) }))}
                      className="input-field !py-2.5 text-sm font-mono !border-amber-500/30 focus:!border-amber-500"
                    />
                    {exchangeRate > 0 && <p className="text-xs text-slate-500 mt-1 font-mono">= Bs {(parseNum(form.priceMayor) * exchangeRate).toFixed(2)}</p>}
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Detal */}
                <div>
                  <h3 className="text-sm font-semibold text-green-400 mb-3 uppercase tracking-wider">Precio Detal</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Ganancia detal (%)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={detalGananciaStr}
                        onChange={e => handleDetalGananciaChange(e.target.value)}
                        className="input-field !py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Precio final USD</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={detalPriceStr}
                        onChange={e => handleDetalPriceChange(e.target.value)}
                        className="input-field !py-2.5 text-sm font-mono"
                      />
                    </div>
                  </div>
                  {exchangeRate > 0 && (
                    <p className="text-xs text-slate-500 mt-1 font-mono">= Bs {(priceFinalDetal * exchangeRate).toFixed(2)}</p>
                  )}
                </div>

                {/* Mayor */}
                <div>
                  <h3 className="text-sm font-semibold text-blue-400 mb-3 uppercase tracking-wider">Precio Mayor</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Ganancia mayor (%)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={mayorGananciaStr}
                        onChange={e => handleMayorGananciaChange(e.target.value)}
                        className="input-field !py-2.5 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Precio final USD</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={mayorPriceStr}
                        onChange={e => handleMayorPriceChange(e.target.value)}
                        className="input-field !py-2.5 text-sm font-mono"
                      />
                    </div>
                  </div>
                  {exchangeRate > 0 && (
                    <p className="text-xs text-slate-500 mt-1 font-mono">= Bs {(priceFinalMayor * exchangeRate).toFixed(2)}</p>
                  )}
                </div>

                {/* Formula breakdown */}
                <div className="p-4 rounded-lg bg-slate-800/30 border border-slate-700/30 text-xs font-mono text-slate-500 space-y-1">
                  <p>Formula: costo x (1 + brecha%) x (1 + ganancia%) x (1 + IVA%)</p>
                  <p>Detal: ${costUsd.toFixed(2)} x {(1 + brecha / 100).toFixed(2)} x {(1 + priceGananciaPct / 100).toFixed(4)} x {(IVA_MULTIPLIERS[form.ivaType] || 1.16).toFixed(2)} = ${priceFinalDetal.toFixed(2)}</p>
                  <p>Mayor: ${costUsd.toFixed(2)} x {(1 + brecha / 100).toFixed(2)} x {(1 + priceGananciaMayorPct / 100).toFixed(4)} x {(IVA_MULTIPLIERS[form.ivaType] || 1.16).toFixed(2)} = ${priceFinalMayor.toFixed(2)}</p>
                </div>

              </>
            )}

            {/* Save button (aplica a modo manual y calculado) */}
            <div className="flex items-center justify-end pt-2 border-t border-slate-700/50">
              <button
                onClick={handleSavePrices}
                disabled={savingPrices}
                className="btn-primary !py-2.5 text-sm flex items-center gap-2"
              >
                {savingPrices ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                Guardar precios
              </button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Lightbox — ampliar imagen (info + galería) */}
      {lightbox && (
        <div onClick={() => setLightbox(null)} className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
          <img src={lightbox} alt="" className="max-w-full max-h-full rounded-lg object-contain" />
          <button onClick={() => setLightbox(null)} className="absolute top-4 right-4 text-white/70 hover:text-white"><X size={28} /></button>
        </div>
      )}

      {/* ═══ Confirmación: margen negativo (venta con pérdida) ═══ */}
      {showNegMarginConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => !savingPrices && setShowNegMarginConfirm(false)}>
          <div className="bg-slate-800 border border-amber-500/30 rounded-xl w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-700 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="text-amber-400" size={20} />
              </div>
              <h2 className="text-lg font-semibold text-white">Ganancia en negativo</h2>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm text-slate-200">
                Este producto quedará con una <strong className="text-amber-400">ganancia negativa</strong>, es decir, se
                vendería <strong>por debajo del costo</strong> (con pérdida).
              </p>
              <div className="bg-slate-900/50 rounded-lg px-4 py-3 space-y-1.5">
                {priceGananciaPct < 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Ganancia detal</span>
                    <span className="font-mono font-semibold text-red-400">{priceGananciaPct.toFixed(2)}%</span>
                  </div>
                )}
                {priceGananciaMayorPct < 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Ganancia mayor</span>
                    <span className="font-mono font-semibold text-red-400">{priceGananciaMayorPct.toFixed(2)}%</span>
                  </div>
                )}
              </div>
              <p className="text-sm text-slate-400">¿Estás seguro de guardarlo así, vendiendo con pérdida?</p>
            </div>
            <div className="px-5 py-4 border-t border-slate-700 flex items-center justify-end gap-3">
              <button type="button" onClick={() => setShowNegMarginConfirm(false)} disabled={savingPrices} className="btn-secondary !py-2 text-sm">
                No, corregir
              </button>
              <button
                type="button"
                onClick={doSavePrices}
                disabled={savingPrices}
                className="!py-2 px-4 text-sm rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 flex items-center gap-2 transition-colors"
              >
                {savingPrices ? <Loader2 className="animate-spin" size={16} /> : <AlertTriangle size={16} />}
                Sí, guardar con pérdida
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
