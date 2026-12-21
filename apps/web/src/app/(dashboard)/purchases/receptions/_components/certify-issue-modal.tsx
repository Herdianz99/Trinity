'use client';

import { useState, useRef } from 'react';
import { X, AlertTriangle, Camera, Loader2, Trash2 } from 'lucide-react';
import { ISSUE_TYPE_OPTIONS, PurchaseReception, fileToCompressedDataUri } from './types';

interface Props {
  reception: PurchaseReception | null;
  onClose: () => void;
  onCertified: () => void;
}

export default function CertifyIssueModal({ reception, onClose, onCertified }: Props) {
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [issueNotes, setIssueNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  if (!reception) return null;

  const toggleType = (key: string) => {
    setSelectedTypes((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handlePhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setError('');
    const maxNew = Math.max(0, 10 - reception.photos.length - photos.length);
    const list = Array.from(files).slice(0, maxNew);
    const loaded: string[] = [];
    for (const f of list) {
      loaded.push(await fileToCompressedDataUri(f));
    }
    setPhotos((prev) => [...prev, ...loaded]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedTypes.length === 0) {
      setError('Seleccione al menos un tipo de novedad');
      return;
    }
    if (!issueNotes.trim()) {
      setError('Describa brevemente lo ocurrido para que Compras gestione el reclamo');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/proxy/purchase-receptions/${reception.id}/certify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hasIssue: true,
          issueTypes: selectedTypes,
          issueNotes: issueNotes.trim(),
          photos,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'Error al certificar con novedad');
        return;
      }
      window.dispatchEvent(new Event('trinity-receptions-changed'));
      setSelectedTypes([]);
      setIssueNotes('');
      setPhotos([]);
      onCertified();
      onClose();
    } catch {
      setError('Error de conexión');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-slate-900 border border-amber-500/30 rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-300">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Certificar con novedad · {reception.number}
              </h2>
              <p className="text-xs text-slate-400">{reception.supplier.name}</p>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <p className="text-xs text-slate-400 bg-slate-800/60 border border-slate-700/50 rounded-lg p-3">
            Esta acción detiene el reloj de Almacén, pasa la factura a Compras para dar ingreso a la mercancía buena y abre un <strong className="text-amber-300">reclamo paralelo</strong> al proveedor.
          </p>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-2">
              Tipo de novedad <span className="text-rose-400">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {ISSUE_TYPE_OPTIONS.map((opt) => {
                const active = selectedTypes.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleType(opt.key)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wide mb-1.5">
              Detalle de la novedad <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={3}
              value={issueNotes}
              onChange={(e) => setIssueNotes(e.target.value)}
              placeholder="Ej: Faltaron 2 cajas de disco 4-1/2 y 1 taladro llegó con caja rota..."
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wide">
                Foto(s) de evidencia (opcional)
              </label>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200 font-medium"
              >
                <Camera size={14} /> Adjuntar foto
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handlePhotos(e.target.files)}
              className="hidden"
            />
            {photos.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mt-2">
                {photos.map((uri, i) => (
                  <div key={i} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700">
                    <img src={uri} alt={`Evidencia ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 p-1 rounded bg-black/75 text-rose-300"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold disabled:opacity-50"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <AlertTriangle size={15} />}
              Certificar con novedad
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
