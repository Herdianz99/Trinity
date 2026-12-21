'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Search, Plus, Trash2, Loader2, ArrowRight, Link2 } from 'lucide-react';

interface ProductLite {
  id: string;
  code: string;
  name: string;
  costUsd?: number;
}

interface DamagePairRow {
  id: string;
  goodProduct: ProductLite;
  damagedProduct: ProductLite;
  maxDamagePct: number | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

function ProductPicker({
  label,
  placeholder,
  selected,
  onSelect,
}: {
  label: string;
  placeholder: string;
  selected: ProductLite | null;
  onSelect: (p: ProductLite | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProductLite[]>([]);
  const [searching, setSearching] = useState(false);
  const [openDrop, setOpenDrop] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearch = (val: string) => {
    setQuery(val);
    onSelect(null);
    setOpenDrop(true);
    if (timer.current) clearTimeout(timer.current);
    if (val.trim().length < 2) {
      setResults([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/proxy/products/search?q=${encodeURIComponent(val.trim())}`,
        );
        const data = res.ok ? await res.json() : [];
        setResults(Array.isArray(data) ? data.slice(0, 15) : []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);
  };

  return (
    <div className="relative">
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={selected ? `${selected.code} — ${selected.name}` : query}
          onChange={(e) => handleSearch(e.target.value)}
          onFocus={() => setOpenDrop(true)}
          placeholder={placeholder}
          className="w-full pl-8 pr-8 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
        />
        {selected && (
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery('');
              setResults([]);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {openDrop && !selected && query.trim().length >= 2 && (
        <div className="absolute z-30 mt-1 w-full max-h-48 overflow-y-auto rounded-lg bg-slate-800 border border-slate-700 shadow-xl divide-y divide-slate-700/50">
          {searching ? (
            <div className="px-3 py-2 text-xs text-slate-400 flex items-center gap-1.5">
              <Loader2 size={13} className="animate-spin" /> Buscando...
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-500">Sin resultados</div>
          ) : (
            results.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelect(p);
                  setQuery('');
                  setOpenDrop(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-700/70 flex items-center gap-2 text-xs"
              >
                <span className="font-mono text-emerald-400 shrink-0">{p.code}</span>
                <span className="text-white truncate">{p.name}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function DamagePairsModal({ open, onClose, onChanged }: Props) {
  const [pairs, setPairs] = useState<DamagePairRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [goodProduct, setGoodProduct] = useState<ProductLite | null>(null);
  const [damagedProduct, setDamagedProduct] = useState<ProductLite | null>(null);
  const [maxDamagePct, setMaxDamagePct] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadPairs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/proxy/inventory-analysis/damage-pairs');
      if (res.ok) setPairs(await res.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    if (open) {
      setError('');
      loadPairs();
    }
  }, [open]);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!goodProduct || !damagedProduct) {
      setError('Seleccione tanto el artículo bueno como el artículo dañado/partido');
      return;
    }
    if (goodProduct.id === damagedProduct.id) {
      setError('El artículo bueno y el dañado deben ser distintos');
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        goodProductId: goodProduct.id,
        damagedProductId: damagedProduct.id,
      };
      if (maxDamagePct.trim()) body.maxDamagePct = Number(maxDamagePct);

      const res = await fetch('/api/proxy/inventory-analysis/damage-pairs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'No se pudo guardar el enlace');
        return;
      }
      setGoodProduct(null);
      setDamagedProduct(null);
      setMaxDamagePct('');
      await loadPairs();
      onChanged();
    } catch {
      setError('Error de conexión');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError('');
    try {
      const res = await fetch(`/api/proxy/inventory-analysis/damage-pairs/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('No se pudo eliminar');
      await loadPairs();
      onChanged();
    } catch {
      setError('No se pudo eliminar el enlace');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Link2 size={18} className="text-emerald-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                Configurar artículos dañados (pares)
              </h2>
              <p className="text-xs text-slate-400">
                Enlaza cada artículo bueno con su versión partida/dañada (ej. CON01014 → CON03096)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {/* Formulario nuevo par */}
          <form
            onSubmit={handleAdd}
            className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ProductPicker
                label="Artículo bueno *"
                placeholder="Buscar código o nombre (ej. CON01014)..."
                selected={goodProduct}
                onSelect={setGoodProduct}
              />
              <ProductPicker
                label="Artículo dañado / partido *"
                placeholder="Buscar código o nombre (ej. CON03096)..."
                selected={damagedProduct}
                onSelect={setDamagedProduct}
              />
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="w-48">
                <label className="block text-xs text-slate-400 mb-1">
                  % máx. aceptable (opcional)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={100}
                  value={maxDamagePct}
                  onChange={(e) => setMaxDamagePct(e.target.value)}
                  placeholder="Ej: 3"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Enlazar artículos
              </button>
            </div>
          </form>

          {/* Lista de pares configurados */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Pares configurados ({pairs.length})
            </h3>
            {loading ? (
              <div className="py-8 text-center text-slate-500 text-xs">
                <Loader2 size={18} className="animate-spin inline" />
              </div>
            ) : pairs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Aún no hay pares configurados.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 overflow-hidden">
                {pairs.map((p) => (
                  <div
                    key={p.id}
                    className="px-3.5 py-2.5 bg-slate-800/40 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-emerald-400 font-semibold">
                        {p.goodProduct.code}
                      </span>
                      <span className="text-white truncate max-w-[180px]">
                        {p.goodProduct.name}
                      </span>
                      <ArrowRight size={13} className="text-slate-500 shrink-0" />
                      <span className="font-mono text-amber-300 font-semibold">
                        {p.damagedProduct.code}
                      </span>
                      <span className="text-slate-300 truncate max-w-[180px]">
                        {p.damagedProduct.name}
                      </span>
                      {p.maxDamagePct !== null && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 text-[10px]">
                          Meta ≤ {p.maxDamagePct}%
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      title="Quitar enlace"
                    >
                      {deletingId === p.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
