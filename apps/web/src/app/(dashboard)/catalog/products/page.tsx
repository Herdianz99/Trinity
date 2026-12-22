'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Package, Plus, Search, ChevronLeft, ChevronRight,
  Edit2, Trash2, Loader2, AlertTriangle, PowerOff, Ban, Tag,
  FileSpreadsheet, FileText, Images,
  Share2,
} from 'lucide-react';
import Link from 'next/link';
import DeactivateProductModal, { formatDeactivation, formatSaleBlock } from '@/components/deactivate-product-modal';

const CATALOG_EXCLUDED_KEY = 'catalogPhotos.excludedCategories';
const CATALOG_CONDITIONS_KEY = 'catalogPhotos.withConditions';
const CATALOG_EXCLUDE_IVA_KEY = 'catalogPhotos.excludeIva';
const CATALOG_PRICE_MODE_KEY = 'catalogPhotos.priceMode';
type CatalogPriceMode = 'with_iva' | 'without_iva' | 'iva_brecha';
function parseCatalogPriceMode(savedMode: string | null, savedLegacyExcludeIva: string | null): CatalogPriceMode {
  if (savedMode === 'with_iva' || savedMode === 'without_iva' || savedMode === 'iva_brecha') return savedMode;
  return savedLegacyExcludeIva === 'true' ? 'without_iva' : 'with_iva';
}
type CatalogConditions = '' | 'usd' | 'bcv';
const CATALOG_CONDITION_OPTIONS: { value: CatalogConditions; label: string; hint?: string }[] = [
  { value: '', label: 'Sin condiciones' },
  { value: 'usd', label: 'Condiciones $', hint: 'contado -10%, credito -5%' },
  { value: 'bcv', label: 'Condiciones BCV', hint: 'contado -6%, credito -3%' },
];
// Valor guardado: 'usd' | 'bcv' | 'none'; los viejos 'true'/'false' del checkbox = $ / sin condiciones.
function parseCatalogConditions(saved: string | null): CatalogConditions {
  if (saved === 'bcv') return 'bcv';
  if (saved === 'none' || saved === 'false') return '';
  return 'usd';
}
const NO_CATEGORY = '__none__'; // productos sin categoria (el backend lo entiende igual)

interface Product {
  id: string;
  code: string;
  barcode: string | null;
  otherCode: string | null;
  supplierRef: string | null;
  saleBlocked?: boolean;
  isOnSale?: boolean;
  applies5Pct?: boolean;
  name: string;
  categoryId: string | null;
  brandId: string | null;
  supplierId: string | null;
  priceDetal: number;
  priceMayor: number;
  minStock: number;
  isActive: boolean;
  deactivationReason?: string | null;
  deactivatedAt?: string | null;
  saleBlockReason?: string | null;
  saleBlockedAt?: string | null;
  saleBlockAuthorizedBy?: string | null;
  manualCost?: boolean;
  category: { id: string; name: string; printArea?: { id: string; name: string } | null } | null;
  brand: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
  stock: { quantity: number; warehouse: { id: string; name: string } }[];
}

interface Category { id: string; name: string; children: { id: string; name: string }[]; }
interface Brand { id: string; name: string; }
interface Supplier { id: string; name: string; }

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [deactivating, setDeactivating] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [exchangeRate, setExchangeRate] = useState(0);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterBrand, setFilterBrand] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [onlyInactive, setOnlyInactive] = useState(false);
  const [onlySaleBlocked, setOnlySaleBlocked] = useState(false);
  const [onlyOnSale, setOnlyOnSale] = useState(false);
  const [only5Pct, setOnly5Pct] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Modal del catalogo con fotos: pregunta la categoria a exportar. '' = todas (segmentado).
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  // Catalogo con fotos: categorias DESTILDADAS (no salen). Se guarda en localStorage para
  // recordar la ultima seleccion; las categorias nuevas salen tildadas por defecto.
  const [catalogExcluded, setCatalogExcluded] = useState<Set<string>>(new Set());
  // Contraportada con las condiciones de pago: sin / "Condiciones $" / "Condiciones BCV" (se recuerda).
  const [catalogConditions, setCatalogConditions] = useState<CatalogConditions>('usd');
  // Modo de precio en el catalogo: Con IVA (default), Sin IVA o IVA + BRECHA (se recuerda).
  const [catalogPriceMode, setCatalogPriceMode] = useState<CatalogPriceMode>('with_iva');
  const [bregaGlobalPct, setBregaGlobalPct] = useState(0);
  const [catalogGenerating, setCatalogGenerating] = useState(false);
  const [catalogReadyFile, setCatalogReadyFile] = useState<File | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('limit', '20');
      // El catalogo es el unico lugar que ve los productos desactivados (para gestionarlos).
      params.set('includeInactive', 'true');
      if (search) params.set('search', search);
      if (filterCategory) params.set('categoryId', filterCategory);
      if (filterBrand) params.set('brandId', filterBrand);
      if (filterSupplier) params.set('supplierId', filterSupplier);
      if (lowStock) params.set('lowStock', 'true');
      if (onlyInactive) params.set('isActive', 'false');
      if (onlySaleBlocked) params.set('saleBlocked', 'true');
      if (onlyOnSale) params.set('isOnSale', 'true');
      if (only5Pct) params.set('applies5Pct', 'true');

      const res = await fetch(`/api/proxy/products?${params}`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data.data);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      }
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }, [page, search, filterCategory, filterBrand, filterSupplier, lowStock, onlyInactive, onlySaleBlocked, onlyOnSale, only5Pct]);

  const fetchMeta = useCallback(async () => {
    const [catRes, brandRes, supRes, rateRes, cfgRes] = await Promise.all([
      fetch('/api/proxy/categories'),
      fetch('/api/proxy/brands'),
      fetch('/api/proxy/suppliers'),
      fetch('/api/proxy/exchange-rate/today'),
      fetch('/api/proxy/config'),
    ]);
    if (catRes.ok) setCategories(await catRes.json());
    if (brandRes.ok) setBrands(await brandRes.json());
    if (supRes.ok) setSuppliers(await supRes.json());
    if (rateRes.ok) {
      const text = await rateRes.text();
      if (text) { try { const rate = JSON.parse(text); setExchangeRate(rate.rate || 0); } catch {} }
    }
    if (cfgRes.ok) {
      try {
        const cfg = await cfgRes.json();
        setBregaGlobalPct(Number(cfg?.bregaGlobalPct) || 0);
      } catch { /* ignore */ }
    }
  }, []);

  useEffect(() => { document.title = 'Productos | Trinity ERP'; }, []);
  useEffect(() => { fetchMeta(); }, [fetchMeta]);
  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  function getTotalStock(product: Product) {
    return product.stock?.reduce((sum, s) => sum + s.quantity, 0) || 0;
  }

  // Reporte del catalogo: abre el endpoint con EXACTAMENTE los mismos filtros que la tabla
  // (sin paginar). El backend genera PDF/Excel respetando search, categoria, marca, proveedor,
  // stock bajo, solo desactivados y solo bloqueados para la venta.
  // Arma los params del reporte con EXACTAMENTE los mismos filtros que la tabla.
  function reportParams() {
    const params = new URLSearchParams();
    params.set('includeInactive', 'true');
    if (search) params.set('search', search);
    if (filterCategory) params.set('categoryId', filterCategory);
    if (filterBrand) params.set('brandId', filterBrand);
    if (filterSupplier) params.set('supplierId', filterSupplier);
    if (lowStock) params.set('lowStock', 'true');
    if (onlyInactive) params.set('isActive', 'false');
    if (onlySaleBlocked) params.set('saleBlocked', 'true');
    if (onlyOnSale) params.set('isOnSale', 'true');
    if (only5Pct) params.set('applies5Pct', 'true');
    return params;
  }

  function exportReport(format: 'pdf' | 'xlsx') {
    window.open(`/api/proxy/products/report/catalog/${format}?${reportParams()}`, '_blank');
  }

  // Catalogo visual con fotos: logo de la empresa + cuadricula de 3 columnas (foto, codigo, precio).
  // Abre un modal con todas las categorias tildadas; las que se destilden no salen.
  function openPhotoCatalog() {
    try {
      const saved = JSON.parse(localStorage.getItem(CATALOG_EXCLUDED_KEY) || '[]');
      if (Array.isArray(saved)) setCatalogExcluded(new Set(saved));
    } catch { /* sin storage: todas tildadas */ }
    try { setCatalogConditions(parseCatalogConditions(localStorage.getItem(CATALOG_CONDITIONS_KEY))); } catch { /* ignore */ }
    try {
      setCatalogPriceMode(
        parseCatalogPriceMode(
          localStorage.getItem(CATALOG_PRICE_MODE_KEY),
          localStorage.getItem(CATALOG_EXCLUDE_IVA_KEY),
        ),
      );
    } catch { /* ignore */ }
    setShowCatalogModal(true);
  }

  // Tildar/destildar una categoria. Una categoria principal arrastra a sus subcategorias.
  function toggleCatalogCategory(id: string) {
    setCatalogExcluded(prev => {
      const next = new Set(prev);
      const parent = categories.find(c => c.id === id);
      const ids = [id, ...(parent?.children?.map(ch => ch.id) ?? [])];
      if (next.has(id)) ids.forEach(x => next.delete(x));
      else ids.forEach(x => next.add(x));
      return next;
    });
  }

  // Genera el catalogo con fotos (segmentado por categorias) sin las categorias destildadas.
  // La seleccion del modal manda sobre el filtro de categoria de la tabla.
  async function generatePhotoCatalog() {
    const params = reportParams();
    params.delete('categoryId');
    const excluded = Array.from(catalogExcluded);
    if (excluded.length) params.set('excludeCategoryIds', excluded.join(','));
    if (catalogConditions) params.set('conditions', catalogConditions);
    if (catalogPriceMode === 'without_iva') params.set('excludeIva', 'true');
    else if (catalogPriceMode === 'iva_brecha') params.set('applyBrecha', 'true');
    try {
      localStorage.setItem(CATALOG_EXCLUDED_KEY, JSON.stringify(excluded));
      localStorage.setItem(CATALOG_CONDITIONS_KEY, catalogConditions || 'none');
      localStorage.setItem(CATALOG_PRICE_MODE_KEY, catalogPriceMode);
      localStorage.setItem(CATALOG_EXCLUDE_IVA_KEY, catalogPriceMode === 'without_iva' ? 'true' : 'false');
    } catch { /* ignore */ }
    const url = `/api/proxy/products/report/catalog-photos/pdf?${params}`;
    const filename = 'Catalogo.pdf';

    // En desktop (o navegadores sin Web Share): abrir el PDF en pestana nueva para ver/imprimir.
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobile || !navigator.canShare) {
      window.open(url, '_blank');
      setShowCatalogModal(false);
      return;
    }

    // En movil: bajar el PDF y abrir el menu nativo de compartir (WhatsApp, correo, etc.)
    setCatalogGenerating(true);
    let keepOpen = false;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('fetch');
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: filename, text: 'Catalogo' });
        } catch (err: any) {
          // El navegador solo deja compartir unos segundos despues del toque. Con todas las
          // categorias el PDF (~14 MB) tarda mas y share() falla con NotAllowedError: se deja
          // el archivo listo y un boton "Compartir" para que un toque nuevo abra el menu.
          if (err?.name === 'NotAllowedError') {
            setCatalogReadyFile(file);
            keepOpen = true;
          } else throw err;
        }
      } else {
        // soporta compartir pero no archivos: abrir el PDF
        const objectUrl = URL.createObjectURL(blob);
        window.open(objectUrl, '_blank');
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      }
    } catch (err: any) {
      // Si el usuario cancela el menu de compartir, no hacer nada
      if (err?.name !== 'AbortError') window.open(url, '_blank'); // fallback
    } finally {
      setCatalogGenerating(false);
      if (!keepOpen) setShowCatalogModal(false);
    }
  }

  // Segundo paso cuando el PDF tardo: este toque da el permiso fresco para compartir.
  async function shareReadyCatalog() {
    const file = catalogReadyFile;
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: file.name, text: 'Catalogo' });
    } catch (err: any) {
      if (err?.name === 'AbortError') return; // cancelo el menu: puede volver a intentar
      const objectUrl = URL.createObjectURL(file);
      window.open(objectUrl, '_blank');
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    }
    closeCatalogModal();
  }

  function closeCatalogModal() {
    setCatalogReadyFile(null);
    setShowCatalogModal(false);
  }

  // Desactivar exige motivo: se pide en DeactivateProductModal y se envia en el body del DELETE.
  async function confirmDeactivate(reason: string) {
    if (!deactivating) return;
    const res = await fetch(`/api/proxy/products/${deactivating.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return err.message || 'Error al desactivar';
    }
    setDeactivating(null);
    fetchProducts();
    setMessage({ type: 'success', text: 'Producto desactivado' });
  }

  // Flatten categories for select
  const allCategories: { id: string; name: string; isChild: boolean }[] = [];
  categories.forEach(cat => {
    allCategories.push({ id: cat.id, name: cat.name, isChild: false });
    cat.children?.forEach(child => {
      allCategories.push({ id: child.id, name: `  ${child.name}`, isChild: true });
    });
  });

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
            <Package className="text-green-400" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Productos</h1>
            <p className="text-slate-400 text-sm">{total} productos registrados</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportReport('xlsx')}
            title="Exportar a Excel (respeta los filtros)"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-emerald-600/15 text-emerald-400 border border-emerald-600/30 hover:bg-emerald-600/25 transition-colors"
          >
            <FileSpreadsheet size={16} /> Excel
          </button>
          <button
            onClick={() => exportReport('pdf')}
            title="Exportar a PDF (respeta los filtros)"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-red-600/15 text-red-400 border border-red-600/30 hover:bg-red-600/25 transition-colors"
          >
            <FileText size={16} /> PDF
          </button>
          <button
            onClick={openPhotoCatalog}
            title="Catalogo con fotos: elige la categoria a exportar (o todas, segmentado por categorias)"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-indigo-600/15 text-indigo-400 border border-indigo-600/30 hover:bg-indigo-600/25 transition-colors"
          >
            <Images size={16} /> Catalogo
          </button>
          <Link href="/catalog/products/new" className="btn-primary flex items-center gap-2">
            <Plus size={18} /> Nuevo producto
          </Link>
        </div>
      </div>

      {message && (
        <div className={`mb-4 p-3 rounded-lg border text-sm ${message.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {message.text}
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
            <input
              type="text"
              placeholder="Buscar por nombre, codigo, barcode..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="input-field pl-9 !py-2.5 text-sm"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
            className="input-field !py-2.5 text-sm"
          >
            <option value="">Todas las categorias</option>
            {allCategories.map(c => (
              <option key={c.id} value={c.id}>{c.isChild ? `└ ${c.name.trim()}` : c.name}</option>
            ))}
          </select>
          <select
            value={filterBrand}
            onChange={(e) => { setFilterBrand(e.target.value); setPage(1); }}
            className="input-field !py-2.5 text-sm"
          >
            <option value="">Todas las marcas</option>
            {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select
            value={filterSupplier}
            onChange={(e) => { setFilterSupplier(e.target.value); setPage(1); }}
            className="input-field !py-2.5 text-sm"
          >
            <option value="">Todos los proveedores</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={lowStock}
              onChange={(e) => { setLowStock(e.target.checked); setPage(1); }}
              className="rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
            />
            <AlertTriangle size={14} className="text-amber-400" />
            Solo stock bajo
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyInactive}
              onChange={(e) => { setOnlyInactive(e.target.checked); setPage(1); }}
              className="rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
            />
            <PowerOff size={14} className="text-red-400" />
            Solo desactivados
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlySaleBlocked}
              onChange={(e) => { setOnlySaleBlocked(e.target.checked); setPage(1); }}
              className="rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
            />
            <Ban size={14} className="text-orange-400" />
            Solo desactivados para la venta
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyOnSale}
              onChange={(e) => { setOnlyOnSale(e.target.checked); setPage(1); }}
              className="rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
            />
            <Tag size={14} className="text-amber-400" />
            Solo en oferta
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={only5Pct}
              onChange={(e) => { setOnly5Pct(e.target.checked); setPage(1); }}
              className="rounded border-slate-600 bg-slate-700 text-green-500 focus:ring-green-500/40"
            />
            <span className="text-xs font-bold text-sky-400">5%</span>
            Solo aplica 5%
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left px-4 py-3 text-slate-400 font-medium">Codigo</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium">Ref. proveedor</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium">Nombre</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium hidden lg:table-cell">Categoria</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium hidden lg:table-cell">Marca</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium hidden xl:table-cell">Proveedor</th>
                <th className="text-left px-4 py-3 text-slate-400 font-medium hidden xl:table-cell">Area de impresion</th>
                <th className="text-right px-4 py-3 text-slate-400 font-medium">Precio USD</th>
                <th className="text-right px-4 py-3 text-slate-400 font-medium hidden md:table-cell">Precio Bs</th>
                <th className="text-right px-4 py-3 text-slate-400 font-medium">Stock</th>
                <th className="text-center px-4 py-3 text-slate-400 font-medium">Estado</th>
                <th className="text-center px-4 py-3 text-slate-400 font-medium w-20">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={12} className="text-center py-12">
                  <Loader2 className="animate-spin text-green-500 mx-auto" size={28} />
                </td></tr>
              ) : products.length === 0 ? (
                <tr><td colSpan={12} className="text-center py-12 text-slate-500">
                  No se encontraron productos
                </td></tr>
              ) : products.map(product => {
                const totalStock = getTotalStock(product);
                const isLow = totalStock < product.minStock;
                return (
                  <tr key={product.id} className="border-b border-slate-700/30 hover:bg-slate-800/40 transition-colors cursor-pointer" onClick={() => router.push(`/catalog/products/${product.code}`)}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded">
                        {product.code}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">{product.supplierRef || '—'}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/catalog/products/${product.code}`}
                        className="text-white font-medium hover:text-green-400 transition-colors"
                      >
                        {product.name}
                      </Link>
                      {product.manualCost && (
                        <span
                          title="Costo manual: no se actualiza con compras ni reemplazos"
                          className="ml-2 text-xs text-emerald-400"
                        >
                          🔒
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400 hidden lg:table-cell">{product.category?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 hidden lg:table-cell">{product.brand?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 hidden xl:table-cell">{product.supplier?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 hidden xl:table-cell">{product.category?.printArea?.name || '—'}</td>
                    <td className="px-4 py-3 text-right text-white font-mono">
                      ${product.priceDetal.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300 font-mono hidden md:table-cell">
                      {exchangeRate > 0 ? `Bs ${(product.priceDetal * exchangeRate).toFixed(2)}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-mono ${isLow ? 'text-amber-400' : 'text-white'}`}>
                        {totalStock}
                      </span>
                      {isLow && <AlertTriangle size={12} className="inline ml-1 text-amber-400" />}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {product.isActive ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">Activo</span>
                        ) : (
                          <span
                            className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 cursor-help"
                            title={formatDeactivation(product)}
                          >Inactivo</span>
                        )}
                        {product.saleBlocked && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 cursor-help" title={formatSaleBlock(product)}>Bloq. venta</span>
                        )}
                        {product.isOnSale && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-400 text-amber-950">🏷️ Oferta</span>
                        )}
                        {product.applies5Pct && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">Aplica 5%</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1" onClick={e => e.stopPropagation()}>
                        <Link
                          href={`/catalog/products/${product.code}`}
                          className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                          title="Editar"
                        >
                          <Edit2 size={14} />
                        </Link>
                        <button
                          onClick={() => setDeactivating(product)}
                          disabled={!product.isActive}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          title={product.isActive ? "Desactivar" : "Ya está inactivo"}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/50">
            <span className="text-sm text-slate-400">
              Pagina {page} de {totalPages} ({total} productos)
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30 transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 disabled:opacity-30 transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: elegir categoria para el catalogo con fotos */}
      <DeactivateProductModal
        open={!!deactivating}
        productLabel={deactivating ? `${deactivating.code} - ${deactivating.name}` : undefined}
        onConfirm={confirmDeactivate}
        onCancel={() => setDeactivating(null)}
      />

      {showCatalogModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={closeCatalogModal}
        >
          <div
            className="card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-indigo-600/15 border border-indigo-600/30">
                <Images className="text-indigo-400" size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Catalogo con fotos</h2>
                <p className="text-sm text-slate-400">Destilda las categorias que no quieres que salgan</p>
              </div>
            </div>

            {(() => {
              const options = [...allCategories, { id: NO_CATEGORY, name: 'Sin categoria', isChild: false }];
              const included = options.filter(c => !catalogExcluded.has(c.id)).length;
              return (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400 tabular-nums">{included} de {options.length} seleccionadas</span>
                    <div className="flex gap-3 text-xs">
                      <button type="button" onClick={() => setCatalogExcluded(new Set())} className="text-indigo-400 hover:text-indigo-300">
                        Marcar todas
                      </button>
                      <button type="button" onClick={() => setCatalogExcluded(new Set(options.map(c => c.id)))} className="text-slate-400 hover:text-slate-200">
                        Desmarcar todas
                      </button>
                    </div>
                  </div>
                  <div className="max-h-[42vh] overflow-y-auto rounded-lg border border-slate-700/60 divide-y divide-slate-800">
                    {options.map(c => (
                      <label
                        key={c.id}
                        className={`flex items-center gap-2.5 py-2 pr-3 cursor-pointer hover:bg-slate-800/60 select-none ${c.isChild ? 'pl-8' : 'pl-3'}`}
                      >
                        <input
                          type="checkbox"
                          checked={!catalogExcluded.has(c.id)}
                          onChange={() => toggleCatalogCategory(c.id)}
                          className="rounded border-slate-600 bg-slate-700 accent-indigo-500"
                        />
                        <span className={`text-sm ${c.id === NO_CATEGORY ? 'italic text-slate-400' : c.isChild ? 'text-slate-300' : 'text-slate-200'}`}>
                          {c.name.trim()}
                        </span>
                      </label>
                    ))}
                  </div>
                  {included === 0 && (
                    <p className="mt-2 text-xs text-amber-400">Selecciona al menos una categoria.</p>
                  )}
                  <p className="mt-4 mb-1.5 text-xs text-slate-400">Contraportada con condiciones de pago</p>
                  <div className="space-y-1.5">
                    {CATALOG_CONDITION_OPTIONS.map(o => (
                      <label key={o.value || 'none'} className="flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="radio"
                          name="catalog-conditions"
                          checked={catalogConditions === o.value}
                          onChange={() => setCatalogConditions(o.value)}
                          className="border-slate-600 bg-slate-700 accent-indigo-500"
                        />
                        <span className="text-sm text-slate-200">{o.label}</span>
                        {o.hint && <span className="text-xs text-slate-500">({o.hint})</span>}
                      </label>
                    ))}
                  </div>
                  <p className="mt-4 mb-1.5 text-xs text-slate-400">Precios en el catalogo</p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="catalog-price-mode"
                        checked={catalogPriceMode === 'with_iva'}
                        onChange={() => setCatalogPriceMode('with_iva')}
                        className="border-slate-600 bg-slate-700 accent-indigo-500"
                      />
                      <span className="text-sm text-slate-200">Con IVA</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="catalog-price-mode"
                        checked={catalogPriceMode === 'without_iva'}
                        onChange={() => setCatalogPriceMode('without_iva')}
                        className="border-slate-600 bg-slate-700 accent-indigo-500"
                      />
                      <span className="text-sm text-slate-200">Sin IVA</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="catalog-price-mode"
                        checked={catalogPriceMode === 'iva_brecha'}
                        onChange={() => setCatalogPriceMode('iva_brecha')}
                        className="border-slate-600 bg-slate-700 accent-indigo-500"
                      />
                      <span className="text-sm text-slate-200">
                        IVA + BRECHA
                        {bregaGlobalPct > 0 && (
                          <span className="ml-1 text-xs text-slate-400">(+{bregaGlobalPct}%)</span>
                        )}
                      </span>
                    </label>
                  </div>
                  {catalogPriceMode === 'iva_brecha' && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Aplica IVA y la brecha configurada en Configuración{bregaGlobalPct > 0 ? ` (${bregaGlobalPct}%)` : ''} a los artículos que no la tienen, igual que el POS en caja fiscal.
                    </p>
                  )}
                </>
              );
            })()}

            {catalogReadyFile && (
              <p className="mt-4 text-sm text-emerald-400">
                Catalogo listo ({(catalogReadyFile.size / 1048576).toFixed(1)} MB). Toca &quot;Compartir catalogo&quot; para enviarlo.
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={closeCatalogModal}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-700/50 text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Cancelar
              </button>
              {catalogReadyFile ? (
                <button
                  onClick={shareReadyCatalog}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-500 transition-colors"
                >
                  <Share2 size={16} /> Compartir catalogo
                </button>
              ) : (
              <button
                onClick={generatePhotoCatalog}
                disabled={catalogGenerating || (catalogExcluded.has(NO_CATEGORY) && allCategories.every(c => catalogExcluded.has(c.id)))}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {catalogGenerating ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                {catalogGenerating ? 'Generando...' : 'Generar PDF'}
              </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
