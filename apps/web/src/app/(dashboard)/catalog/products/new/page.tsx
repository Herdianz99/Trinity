'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Package, Loader2, MapPin } from 'lucide-react';
import Toggle from '@/components/toggle';
import ProductNameSuggest from '@/components/product-name-suggest';

interface Category { id: string; name: string; children: { id: string; name: string }[]; }
interface Brand { id: string; name: string; }
interface Supplier { id: string; name: string; isActive: boolean; }

const IVA_OPTIONS = [
  { value: 'EXEMPT', label: 'Exento (0%)' },
  { value: 'REDUCED', label: 'Reducido (8%)' },
  { value: 'GENERAL', label: 'General (16%)' },
  { value: 'SPECIAL', label: 'Especial (31%)' },
];
const IVA_MULTIPLIERS: Record<string, number> = { EXEMPT: 1, REDUCED: 1.08, GENERAL: 1.16, SPECIAL: 1.31 };

const defaultForm = {
  code: '', barcode: '', supplierRef: '', otherCode: '', location: '', name: '', description: '',
  categoryId: '', brandId: '', supplierId: '',
  purchaseUnit: 'UNIT', saleUnit: 'UNIT', conversionFactor: 1,
  costUsd: '0', bregaApplies: true, gananciaPct: '0', gananciaMayorPct: '0',
  ivaType: 'GENERAL', minStock: 0, isActive: true, saleBlocked: false, isService: false,
  isOnSale: false, applies5Pct: false, showInStore: false, storeFeatured: false,
};

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [exchangeRate, setExchangeRate] = useState(0);
  const [bregaGlobalPct, setBregaGlobalPct] = useState(0);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
      setForm(f => ({
        ...f,
        gananciaPct: String(cfg.defaultGananciaPct || 0),
        gananciaMayorPct: String(cfg.defaultGananciaMayorPct || 0),
      }));
    }
    if (rateRes.ok) {
      const text = await rateRes.text();
      if (text) { try { const rate = JSON.parse(text); setExchangeRate(rate.rate || 0); } catch {} }
    }
  }, []);

  useEffect(() => { document.title = 'Nuevo Producto | Trinity ERP'; }, []);

  useEffect(() => { fetchMeta(); }, [fetchMeta]);

  // Acepta punto o coma como separador decimal; devuelve 0 si no es válido
  const parseNum = (v: string | number) => {
    const n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? 0 : n;
  };
  // Mantiene solo dígitos y separadores mientras se escribe (no rompe al teclear el punto)
  const sanitizeDecimal = (v: string) => v.replace(/[^0-9.,]/g, '');

  function calcPreviewPrice(costUsd: number, gananciaPct: number, bregaApplies: boolean, ivaType: string) {
    const brecha = bregaApplies ? bregaGlobalPct : 0;
    return costUsd * (1 + brecha / 100) * (1 + gananciaPct / 100) * (IVA_MULTIPLIERS[ivaType] || 1.16);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const body: any = {
        name: form.name,
        barcode: form.barcode || undefined,
        supplierRef: form.supplierRef || undefined,
        otherCode: form.otherCode || undefined,
        location: form.location.trim() || undefined,
        description: form.description || undefined,
        categoryId: form.categoryId || undefined,
        brandId: form.brandId || undefined,
        supplierId: form.supplierId || undefined,
        purchaseUnit: form.purchaseUnit,
        saleUnit: form.saleUnit,
        conversionFactor: Number(form.conversionFactor),
        costUsd: parseNum(form.costUsd),
        bregaApplies: form.bregaApplies,
        gananciaPct: parseNum(form.gananciaPct),
        gananciaMayorPct: parseNum(form.gananciaMayorPct),
        ivaType: form.ivaType,
        minStock: Number(form.minStock),
        isActive: form.isActive,
        saleBlocked: form.saleBlocked,
        isService: form.isService,
        isOnSale: form.isOnSale,
        applies5Pct: form.applies5Pct,
        showInStore: form.showInStore,
        storeFeatured: form.storeFeatured,
      };
      if (form.code) body.code = form.code;

      const res = await fetch('/api/proxy/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const created = await res.json();
        router.push(`/catalog/products/${created.code}`);
      } else {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error');
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al crear' });
    } finally {
      setSaving(false);
    }
  }

  const allCategories: { id: string; name: string; isChild: boolean }[] = [];
  categories.forEach(cat => {
    allCategories.push({ id: cat.id, name: cat.name, isChild: false });
    cat.children?.forEach(child => {
      allCategories.push({ id: child.id, name: `  ${child.name}`, isChild: true });
    });
  });

  const previewDetal = calcPreviewPrice(parseNum(form.costUsd), parseNum(form.gananciaPct), form.bregaApplies, form.ivaType);
  const previewMayor = calcPreviewPrice(parseNum(form.costUsd), parseNum(form.gananciaMayorPct), form.bregaApplies, form.ivaType);

  // Al elegir un articulo como plantilla: copia nombre + atributos (categoria, IVA, ganancias,
  // brecha, unidades). NO copia codigos/costo/existencia (son propios del articulo).
  const applyTemplate = (p: any) => {
    setForm(f => ({
      ...f,
      name: p.name || f.name,
      categoryId: p.categoryId || f.categoryId,
      ivaType: p.ivaType || f.ivaType,
      gananciaPct: p.gananciaPct != null ? String(p.gananciaPct) : f.gananciaPct,
      gananciaMayorPct: p.gananciaMayorPct != null ? String(p.gananciaMayorPct) : f.gananciaMayorPct,
      bregaApplies: p.bregaApplies != null ? !!p.bregaApplies : f.bregaApplies,
      purchaseUnit: p.purchaseUnit || f.purchaseUnit,
      saleUnit: p.saleUnit || f.saleUnit,
      conversionFactor: p.conversionFactor != null ? p.conversionFactor : f.conversionFactor,
    }));
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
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
          <h1 className="text-2xl font-bold text-white">Nuevo producto</h1>
          <p className="text-slate-400 text-sm">Completa los datos para crear un producto</p>
        </div>
      </div>

      {message && (
        <div className={`mb-4 p-3 rounded-lg border text-sm ${message.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="card p-6 space-y-5">
        {/* Basic fields */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Datos basicos</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Codigo</label>
              <input type="text" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} className="input-field !py-2 text-sm" placeholder="Auto (segun categoria)" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Barcode</label>
              <input type="text" value={form.barcode} onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))} className="input-field !py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Ref. Proveedor</label>
              <input type="text" value={form.supplierRef} onChange={e => setForm(f => ({ ...f, supplierRef: e.target.value }))} className="input-field !py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Otro codigo</label>
              <input type="text" value={form.otherCode} onChange={e => setForm(f => ({ ...f, otherCode: e.target.value }))} className="input-field !py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 mt-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Nombre *</label>
              <ProductNameSuggest
                value={form.name}
                onChange={v => setForm(f => ({ ...f, name: v }))}
                onPickTemplate={applyTemplate}
                className="input-field !py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 flex items-center gap-1">
                <MapPin size={12} className="text-emerald-400" /> Ubicacion
              </label>
              <input
                type="text"
                value={form.location}
                onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                placeholder="Ej: Pasillo 3, Estante B, Nivel 2"
                maxLength={200}
                className="input-field !py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Descripcion</label>
              <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="input-field !py-2 text-sm" rows={2} />
            </div>
          </div>
        </div>

        {/* Classification */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Clasificacion</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Categoria</label>
              <select value={form.categoryId} onChange={e => setForm(f => ({ ...f, categoryId: e.target.value }))} className="input-field !py-2 text-sm">
                <option value="">Sin categoria</option>
                {allCategories.map(c => <option key={c.id} value={c.id}>{c.isChild ? `└ ${c.name.trim()}` : c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Marca</label>
              <select value={form.brandId} onChange={e => setForm(f => ({ ...f, brandId: e.target.value }))} className="input-field !py-2 text-sm">
                <option value="">Sin marca</option>
                {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Proveedor principal</label>
              <select value={form.supplierId} onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))} className="input-field !py-2 text-sm">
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
              <input type="text" value={form.purchaseUnit} onChange={e => setForm(f => ({ ...f, purchaseUnit: e.target.value }))} className="input-field !py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Unidad de venta</label>
              <input type="text" value={form.saleUnit} onChange={e => setForm(f => ({ ...f, saleUnit: e.target.value }))} className="input-field !py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Factor conversion</label>
              <input type="number" step="0.001" value={form.conversionFactor} onChange={e => setForm(f => ({ ...f, conversionFactor: Number(e.target.value) }))} className="input-field !py-2 text-sm" />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Precios</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">IVA</label>
              <select value={form.ivaType} onChange={e => setForm(f => ({ ...f, ivaType: e.target.value }))} className="input-field !py-2 text-sm">
                {IVA_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="flex items-end pb-2">
              <Toggle checked={form.bregaApplies} onChange={v => setForm(f => ({ ...f, bregaApplies: v }))} label={`Aplica brecha (${bregaGlobalPct}%)`} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Costo USD</label>
              <input type="text" inputMode="decimal" value={form.costUsd} onChange={e => setForm(f => ({ ...f, costUsd: sanitizeDecimal(e.target.value) }))} className="input-field !py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Ganancia Detal %</label>
              <input type="text" inputMode="decimal" value={form.gananciaPct} onChange={e => setForm(f => ({ ...f, gananciaPct: sanitizeDecimal(e.target.value) }))} className="input-field !py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Ganancia Mayor %</label>
              <input type="text" inputMode="decimal" value={form.gananciaMayorPct} onChange={e => setForm(f => ({ ...f, gananciaMayorPct: sanitizeDecimal(e.target.value) }))} className="input-field !py-2 text-sm" />
            </div>
          </div>

          {/* Price preview */}
          <div className="mt-4 p-4 rounded-xl bg-slate-900/60 border border-slate-700/50">
            <p className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">Vista previa de precios</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <p className="text-[10px] text-slate-500 uppercase">Detal USD</p>
                <p className="text-lg font-bold text-green-400 font-mono">${previewDetal.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase">Mayor USD</p>
                <p className="text-lg font-bold text-blue-400 font-mono">${previewMayor.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase">Detal Bs</p>
                <p className="text-lg font-bold text-slate-300 font-mono">
                  {exchangeRate > 0 ? `Bs ${(previewDetal * exchangeRate).toFixed(2)}` : '—'}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase">Mayor Bs</p>
                <p className="text-lg font-bold text-slate-300 font-mono">
                  {exchangeRate > 0 ? `Bs ${(previewMayor * exchangeRate).toFixed(2)}` : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Stock minimum */}
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Inventario</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Stock minimo</label>
              <input type="number" step="1" value={form.minStock} onChange={e => setForm(f => ({ ...f, minStock: Number(e.target.value) }))} className="input-field !py-2 text-sm" />
            </div>
            <div className="flex items-center gap-6 pb-1">
              <Toggle checked={form.isActive} onChange={v => setForm(f => ({ ...f, isActive: v }))} label="Producto activo" />
              <Toggle checked={form.isService} onChange={v => setForm(f => ({ ...f, isService: v }))} label="Articulo de servicio" color="amber" />
            </div>
            <div className="flex items-center gap-3 pb-1">
              <Toggle checked={!form.saleBlocked} onChange={v => setForm(f => ({ ...f, saleBlocked: !v }))} label="Activo para la venta" />
              {form.saleBlocked && <span className="text-xs text-red-400/90">Bloqueado: se ve en el POS pero no se puede facturar</span>}
            </div>
            <div className="flex items-center gap-3 pb-1">
              <Toggle checked={form.isOnSale} onChange={v => setForm(f => ({ ...f, isOnSale: v }))} label="Oferta" color="amber" />
              {form.isOnSale && <span className="text-xs text-amber-400/90">Sale de primero y resaltado en el POS</span>}
            </div>
            <div className="flex items-center gap-3 pb-1">
              <Toggle checked={form.applies5Pct} onChange={v => setForm(f => ({ ...f, applies5Pct: v }))} label="Aplica 5%" />
            </div>
            <div className="flex items-center gap-6 pb-1">
              <Toggle checked={form.showInStore} onChange={v => setForm(f => ({ ...f, showInStore: v }))} label="Mostrar en tienda online" color="blue" />
              <Toggle checked={form.storeFeatured} onChange={v => setForm(f => ({ ...f, storeFeatured: v }))} label="Destacado en tienda" color="blue" disabled={!form.showInStore} />
            </div>
            {form.isService && (
              <p className="text-xs text-amber-400/80 mt-1">Los articulos de servicio no generan movimiento de inventario</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-700/50">
          <button type="button" onClick={() => router.push('/catalog/products')} className="btn-secondary !py-2.5 text-sm">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="btn-primary !py-2.5 text-sm flex items-center gap-2">
            {saving && <Loader2 className="animate-spin" size={16} />}
            Crear producto
          </button>
        </div>
      </form>
    </div>
  );
}
