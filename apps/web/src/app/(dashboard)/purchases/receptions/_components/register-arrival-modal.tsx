'use client';

import { useState, useMemo, useRef } from 'react';
import { X, Camera, Upload, Loader2, Search, FileText, Trash2, Check } from 'lucide-react';
import { SupplierOption, fileToCompressedDataUri } from './types';

interface Props {
  open: boolean;
  suppliers: SupplierOption[];
  warehouseSlaHours: number;
  onClose: () => void;
  onCreated: () => void;
}

export default function RegisterArrivalModal({
  open,
  suppliers,
  warehouseSlaHours,
  onClose,
  onCreated,
}: Props) {
  const [supplierId, setSupplierId] = useState('');
  const [supplierQuery, setSupplierQuery] = useState('');
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
  const [photos, setPhotos] = useState<{ dataUri: string; isPdf: boolean; name: string }[]>([]);
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [packagesCount, setPackagesCount] = useState('');
  const [arrivalNotes, setArrivalNotes] = useState('');
  const [processingFiles, setProcessingFiles] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) || null,
    [suppliers, supplierId],
  );

  const filteredSuppliers = useMemo(() => {
    const q = supplierQuery.trim().toLowerCase();
    if (!q) return suppliers.slice(0, 40);
    return suppliers
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.rif || '').toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [suppliers, supplierQuery]);

  if (!open) return null;

  const resetForm = () => {
    setSupplierId('');
    setSupplierQuery('');
    setSupplierDropdownOpen(false);
    setPhotos([]);
    setSupplierInvoiceNumber('');
    setPackagesCount('');
    setArrivalNotes('');
    setError('');
  };

  const handleClose = () => {
    if (saving) return;
    resetForm();
    onClose();
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setProcessingFiles(true);
    try {
      const remaining = 10 - photos.length;
      const picked = Array.from(fileList).slice(0, Math.max(0, remaining));
      if (picked.length === 0) {
        setError('Máximo 10 archivos por recepción');
        return;
      }
      const next: { dataUri: string; isPdf: boolean; name: string }[] = [];
      for (const f of picked) {
        const dataUri = await fileToCompressedDataUri(f);
        next.push({ dataUri, isPdf: f.type === 'application/pdf', name: f.name });
      }
      setPhotos((prev) => [...prev, ...next]);
    } catch {
      setError('No se pudo procesar uno de los archivos seleccionados');
    } finally {
      setProcessingFiles(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supplierId) {
      setError('Seleccione el proveedor que entregó la mercancía');
      return;
    }
    if (photos.length === 0) {
      setError('Adjunte al menos una foto o PDF de la factura física');
      return;
    }

    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        supplierId,
        photos: photos.map((p) => p.dataUri),
      };
      if (supplierInvoiceNumber.trim()) body.supplierInvoiceNumber = supplierInvoiceNumber.trim();
      if (packagesCount.trim()) body.packagesCount = Number(packagesCount);
      if (arrivalNotes.trim()) body.arrivalNotes = arrivalNotes.trim();

      const res = await fetch('/api/proxy/purchase-receptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'Error al registrar la llegada');
        return;
      }
      window.dispatchEvent(new Event('trinity-receptions-changed'));
      resetForm();
      onCreated();
      onClose();
    } catch {
      setError('Error de conexión al guardar la recepción');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-slate-900 border border-slate-700/80 rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white">Registrar llegada de mercancía</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Arranca el reloj de revisión de Almacén ({warehouseSlaHours}h corridas)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {/* 1. Proveedor (obligatorio) */}
          <div className="relative">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5">
              1. Proveedor <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={selectedSupplier ? selectedSupplier.name : supplierQuery}
                onFocus={() => setSupplierDropdownOpen(true)}
                onChange={(e) => {
                  setSupplierId('');
                  setSupplierQuery(e.target.value);
                  setSupplierDropdownOpen(true);
                }}
                placeholder="Buscar proveedor por nombre o RIF..."
                className="w-full pl-9 pr-8 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {selectedSupplier && (
                <button
                  type="button"
                  onClick={() => {
                    setSupplierId('');
                    setSupplierQuery('');
                    setSupplierDropdownOpen(true);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {supplierDropdownOpen && !selectedSupplier && (
              <div className="absolute z-20 mt-1 w-full max-h-52 overflow-y-auto rounded-lg bg-slate-800 border border-slate-700 shadow-xl divide-y divide-slate-700/50">
                {filteredSuppliers.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-slate-400">Sin proveedores coincidentes</div>
                ) : (
                  filteredSuppliers.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSupplierId(s.id);
                        setSupplierQuery(s.name);
                        setSupplierDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-700/70 flex items-center justify-between gap-2"
                    >
                      <span className="text-sm text-white truncate">{s.name}</span>
                      {s.rif && <span className="text-[11px] text-slate-400 shrink-0">{s.rif}</span>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 2. Foto(s) / PDF de la factura física (obligatorio) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5">
              2. Foto(s) de la factura / nota física <span className="text-rose-400">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={processingFiles || photos.length >= 10}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                <Camera size={18} />
                Tomar foto
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processingFiles || photos.length >= 10}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium transition-colors disabled:opacity-50"
              >
                <Upload size={18} />
                Subir imagen/PDF
              </button>
            </div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />

            {processingFiles && (
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                <Loader2 size={14} className="animate-spin" /> Procesando archivo(s)...
              </div>
            )}

            {photos.length > 0 && (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {photos.map((p, idx) => (
                  <div
                    key={idx}
                    className="relative group aspect-square rounded-lg overflow-hidden border border-slate-700 bg-slate-800 flex items-center justify-center"
                  >
                    {p.isPdf ? (
                      <div className="flex flex-col items-center gap-1 p-2 text-center">
                        <FileText size={22} className="text-rose-400" />
                        <span className="text-[10px] text-slate-300 line-clamp-2">{p.name}</span>
                      </div>
                    ) : (
                      <img src={p.dataUri} alt={`Factura ${idx + 1}`} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-1 rounded-md bg-black/75 text-rose-300 hover:text-rose-200"
                      title="Quitar"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Opcionales compactos */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
              Opcionales (puedes dejarlos en blanco)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">N° Factura / Nota</label>
                <input
                  type="text"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  placeholder="Ej: 0004512"
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Cant. bultos</label>
                <input
                  type="number"
                  min={1}
                  value={packagesCount}
                  onChange={(e) => setPackagesCount(e.target.value)}
                  placeholder="Ej: 12"
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Observación breve</label>
              <input
                type="text"
                value={arrivalNotes}
                onChange={(e) => setArrivalNotes(e.target.value)}
                placeholder="Ej: Llegó con chofer de transporte externo..."
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || processingFiles}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              Registrar llegada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
