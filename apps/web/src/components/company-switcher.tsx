'use client';

import { useState, useEffect } from 'react';
import { Building2, ChevronDown, Check, ExternalLink } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { fetchTenantInfo, type TenantInfo } from '@/lib/companies';

// Menú para saltar entre las empresas del grupo. La lista viene del servidor
// (/api/tenant-info) según el hostname y la configuración de la instalación:
// - Si la instalación solo tiene 1 empresa (o su dominio no pertenece a un grupo),
//   retorna null y NO se muestra ni en el login ni en el menú lateral.
// - Si el grupo tiene 2+ empresas, marca la actual y abre las demás en pestaña nueva.
export default function CompanySwitcher({
  label,
  triggerClassName,
  wrapperClassName,
  align = 'start',
}: {
  label?: string;
  triggerClassName?: string;
  wrapperClassName?: string;
  align?: 'start' | 'end' | 'center';
}) {
  const [info, setInfo] = useState<TenantInfo | null>(null);

  useEffect(() => {
    let active = true;
    fetchTenantInfo().then((data) => {
      if (active) setInfo(data);
    });
    return () => { active = false; };
  }, []);

  if (!info || info.companies.length < 2) return null;

  const triggerText = label || info.current?.name || 'Seleccionar empresa';

  const dropdown = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title="Cambiar de empresa"
          className={triggerClassName || 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/15 transition-colors'}
        >
          <Building2 size={14} className="flex-shrink-0" />
          <span className="truncate">{triggerText}</span>
          <ChevronDown size={13} className="flex-shrink-0 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="bg-slate-800 border-slate-700 text-slate-200 min-w-[240px]">
        <DropdownMenuLabel className="text-slate-400 text-xs">Ir a otra empresa</DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-slate-700" />
        {info.companies.map((c) => {
          const isCurrent = c.host === info.host;
          return (
            <DropdownMenuItem
              key={c.key}
              disabled={isCurrent}
              onClick={() => { if (!isCurrent) window.open(c.url, '_blank', 'noopener,noreferrer'); }}
              className={`cursor-pointer gap-2 focus:bg-slate-700 focus:text-white ${isCurrent ? 'opacity-100 text-emerald-300' : 'text-slate-200'}`}
            >
              {isCurrent ? <Check size={14} className="text-emerald-400" /> : <Building2 size={14} className="text-slate-400" />}
              <span className="truncate">{c.name}</span>
              {isCurrent
                ? <span className="ml-auto text-[10px] text-slate-500">actual</span>
                : <ExternalLink size={12} className="ml-auto opacity-60" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return wrapperClassName ? <div className={wrapperClassName}>{dropdown}</div> : dropdown;
}
