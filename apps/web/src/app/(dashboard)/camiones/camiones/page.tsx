'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  Plus,
  Pencil,
  ToggleLeft,
  ToggleRight,
  Loader2,
  X,
  Search,
} from 'lucide-react';
import { FUEL_LABEL, FUEL_TYPES, TruckFuelType, TruckItem } from '../fleet-constants';

export default function FleetTrucksPage() {
  const [trucks, setTrucks] = useState<TruckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TruckItem | null>(null);
  const [plate, setPlate] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [fuelType, setFuelType] = useState<TruckFuelType | ''>('GASOIL');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    window.document.title = 'Camiones | Trinity ERP';
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  const fetchTrucks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/proxy/fleet/trucks');
      if (!res.ok) throw new Error('Error al cargar camiones');
      const data = await res.json();
      setTrucks(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al cargar camiones' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTrucks();
  }, [fetchTrucks]);

  function openCreate() {
    setEditing(null);
    setPlate('');
    setName('');
    setBrand('');
    setModel('');
    setFuelType('GASOIL');
    setNotes('');
    setModalOpen(true);
  }

  function openEdit(t: TruckItem) {
    setEditing(t);
    setPlate(t.plate);
    setName(t.name);
    setBrand(t.brand || '');
    setModel(t.model || '');
    setFuelType(t.fuelType || '');
    setNotes(t.notes || '');
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing
        ? `/api/proxy/fleet/trucks/${editing.id}`
        : '/api/proxy/fleet/trucks';
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plate: plate.trim().toUpperCase(),
          name: name.trim(),
          brand: brand.trim() || null,
          model: model.trim() || null,
          fuelType: fuelType || null,
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
        throw new Error(msg || 'Error al guardar camión');
      }
      setMessage({
        type: 'success',
        text: editing ? 'Camión actualizado' : 'Camión registrado correctamente',
      });
      setModalOpen(false);
      fetchTrucks();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(t: TruckItem) {
    try {
      const res = await fetch(`/api/proxy/fleet/trucks/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      if (!res.ok) throw new Error('Error al cambiar estado');
      fetchTrucks();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  const q = search.trim().toLowerCase();
  const filtered = trucks.filter((t) => {
    if (!showInactive && !t.isActive) return false;
    if (!q) return true;
    return (
      t.plate.toLowerCase().includes(q) ||
      t.name.toLowerCase().includes(q) ||
      (t.brand || '').toLowerCase().includes(q) ||
      (t.model || '').toLowerCase().includes(q)
    );
  });

  const activeCount = trucks.filter((t) => t.isActive).length;

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30">
            <Truck className="text-amber-400" size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Maestro de camiones</h1>
            <p className="text-sm text-slate-400">
              {activeCount} activos · {trucks.length} registrados
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors"
        >
          <Plus size={16} /> Nuevo camión
        </button>
      </div>

      {message ? (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-medium ${
            message.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Buscar por placa, alias, marca o modelo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="rounded border-slate-600 text-amber-500"
          />
          Mostrar inactivos
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-800/70 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-semibold">Placa</th>
              <th className="text-left px-4 py-3 font-semibold">Descripción / Alias</th>
              <th className="text-left px-4 py-3 font-semibold">Marca / Modelo</th>
              <th className="text-left px-4 py-3 font-semibold">Combustible</th>
              <th className="text-center px-4 py-3 font-semibold">Viajes</th>
              <th className="text-center px-4 py-3 font-semibold">Estado</th>
              <th className="text-right px-4 py-3 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  <Loader2 className="animate-spin inline mr-2" size={18} />
                  Cargando camiones...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  No hay camiones registrados.
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-slate-950 border border-slate-700 text-amber-300 font-bold tracking-wider">
                      {t.plate}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-100">{t.name}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">
                    {[t.brand, t.model].filter(Boolean).join(' ') || '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-xs">
                    {t.fuelType ? FUEL_LABEL[t.fuelType] : '—'}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-300 tabular-nums">
                    {t._count?.trips ?? 0}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        t.isActive
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-700/40 text-slate-400 border-slate-600/50'
                      }`}
                    >
                      {t.isActive ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800"
                        title="Editar"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggle(t)}
                        className={`p-1.5 rounded-lg hover:bg-slate-800 ${
                          t.isActive ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                        title={t.isActive ? 'Desactivar' : 'Activar'}
                      >
                        {t.isActive ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="text-base font-bold text-slate-100">
                {editing ? 'Editar camión' : 'Nuevo camión'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Placa *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={30}
                    value={plate}
                    onChange={(e) => setPlate(e.target.value.toUpperCase())}
                    placeholder="A12BC3D"
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono text-sm uppercase focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tipo de combustible
                  </label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as TruckFuelType | '')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Sin especificar</option>
                    {FUEL_TYPES.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Descripción / Alias *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. NPR Blanco, Kodiak Volteo..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Marca</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Chevrolet, Ford..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Modelo</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="NPR 2018, 350..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Notas</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Capacidad, observaciones del vehículo..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm disabled:opacity-50"
                >
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  {editing ? 'Guardar' : 'Crear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
