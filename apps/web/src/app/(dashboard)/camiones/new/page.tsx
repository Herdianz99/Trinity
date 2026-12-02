'use client';

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { DriverItem, TruckItem } from '../fleet-constants';
import TripForm from '../trip-form';

export default function NewFleetTripPage() {
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [trucks, setTrucks] = useState<TruckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Nuevo viaje | Trinity ERP';
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [resD, resT] = await Promise.all([
          fetch('/api/proxy/fleet/drivers'),
          fetch('/api/proxy/fleet/trucks'),
        ]);
        if (!active) return;
        if (resD.ok) {
          const d = await resD.json();
          setDrivers(Array.isArray(d) ? d : []);
        }
        if (resT.ok) {
          const t = await resT.json();
          setTrucks(Array.isArray(t) ? t : []);
        }
      } catch (err: any) {
        if (active) setError(err.message || 'Error al cargar choferes y camiones');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh] text-slate-400 gap-2.5">
        <Loader2 className="animate-spin text-amber-400" size={20} />
        <span>Cargando formulario de viaje...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      </div>
    );
  }

  return <TripForm mode="create" drivers={drivers} trucks={trucks} />;
}
