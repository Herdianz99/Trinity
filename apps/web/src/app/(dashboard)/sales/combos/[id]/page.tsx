'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Layers,
  Loader2,
  Receipt,
  Sparkles,
  Wallet,
} from 'lucide-react';
import ComboForm, {
  ComboComputedStatus,
  ComboDetail,
  formatUsd,
} from '../combo-form';

const STATUS_BADGE: Record<ComboComputedStatus, { label: string; cls: string }> = {
  ACTIVE: {
    label: 'Activo',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  SCHEDULED: {
    label: 'Programado',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  },
  EXPIRED: {
    label: 'Vencido',
    cls: 'bg-slate-700/50 text-slate-300 border-slate-600/60',
  },
  PAUSED: {
    label: 'Pausado',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
};

export default function EditComboPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';

  const [combo, setCombo] = useState<ComboDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = combo ? `${combo.name} | Trinity ERP` : 'Editar Combo | Trinity ERP';
  }, [combo]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function loadCombo() {
      setLoading(true);
      setNotFound(false);
      setError('');
      try {
        const res = await fetch(`/api/proxy/combos/${encodeURIComponent(id)}`);
        if (!active) return;
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message || 'Error al cargar el combo');
        }
        const data: ComboDetail = await res.json();
        setCombo(data);
      } catch (err: any) {
        if (active) setError(err?.message || 'Error al cargar el combo');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCombo();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh] text-slate-400 gap-2.5">
        <Loader2 className="animate-spin text-emerald-400" size={20} />
        <span>Cargando configuración del combo...</span>
      </div>
    );
  }

  if (notFound || !combo) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-8 text-center space-y-4">
          <AlertCircle className="mx-auto text-slate-500" size={36} />
          <div>
            <h1 className="text-lg font-bold text-slate-100">Combo no encontrado</h1>
            <p className="text-sm text-slate-400 mt-1">
              {error || 'El combo solicitado no existe o fue eliminado.'}
            </p>
          </div>
          <Link
            href="/sales/combos"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold transition-colors"
          >
            <ArrowLeft size={16} />
            Volver a Combos
          </Link>
        </div>
      </div>
    );
  }

  const badge = STATUS_BADGE[combo.computedStatus];

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Encabezado */}
      <div className="space-y-2">
        <Link
          href="/sales/combos"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-300 transition-colors"
        >
          <ArrowLeft size={14} />
          Volver a Combos
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
              <Layers className="text-emerald-400" size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl md:text-2xl font-bold text-slate-100 tracking-tight">
                  {combo.name}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.cls}`}
                >
                  {badge.label}
                </span>
              </div>
              <p className="text-sm text-slate-400">
                Edita las reglas del combo; los cambios aplicarán a nuevas ventas en POS sin
                alterar facturas históricas
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Banda superior de métricas del combo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Aplicaciones usadas
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">
              {combo.usedCount}
              {combo.maxTotalUses !== null ? (
                <span className="text-sm font-normal text-slate-400">
                  {' '}
                  / {combo.maxTotalUses}
                </span>
              ) : null}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25">
            <Sparkles size={18} className="text-sky-400" />
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Facturas con este combo
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">
              {combo.invoicesCount}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700">
            <Receipt size={18} className="text-slate-300" />
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ahorro total otorgado
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-300 tabular-nums">
                {formatUsd(combo.totalSavingsUsd)}
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                (promo {formatUsd(combo.totalRewardRevenueUsd)})
              </span>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
            <Wallet size={18} className="text-emerald-400" />
          </div>
        </div>
      </div>

      <ComboForm mode="edit" initialData={combo} />
    </div>
  );
}
