'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Layers } from 'lucide-react';
import ComboForm from '../combo-form';

export default function NewComboPage() {
  useEffect(() => {
    document.title = 'Nuevo Combo | Trinity ERP';
  }, []);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="space-y-2">
        <Link
          href="/sales/combos"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-300 transition-colors"
        >
          <ArrowLeft size={14} />
          Volver a Combos
        </Link>

        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
            <Layers className="text-emerald-400" size={22} />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-100 tracking-tight">
              Nuevo combo promocional
            </h1>
            <p className="text-sm text-slate-400">
              Define detonante, beneficio y vigencia mientras verificas el margen combinado en vivo
            </p>
          </div>
        </div>
      </div>

      <ComboForm mode="create" />
    </div>
  );
}
