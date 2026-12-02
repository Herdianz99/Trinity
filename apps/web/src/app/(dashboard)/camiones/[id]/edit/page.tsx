'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import { DriverItem, TruckItem, TruckTripItem } from '../../fleet-constants';
import TripForm from '../../trip-form';

export default function EditFleetTripPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';

  const [trip, setTrip] = useState<TruckTripItem | null>(null);
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [trucks, setTrucks] = useState<TruckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = trip ? `Editar ${trip.number} | Trinity ERP` : 'Editar viaje | Trinity ERP';
  }, [trip]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      setLoading(true);
      setNotFound(false);
      setError('');
      try {
        const [resTrip, resD, resT] = await Promise.all([
          fetch(`/api/proxy/fleet/trips/${encodeURIComponent(id)}`),
          fetch('/api/proxy/fleet/drivers'),
          fetch('/api/proxy/fleet/trucks'),
        ]);
        if (!active) return;

        if (resTrip.status === 404) {
          setNotFound(true);
          return;
        }
        if (!resTrip.ok) {
          throw new Error('Error al cargar el viaje');
        }
        const tripData: TruckTripItem = await resTrip.json();
        setTrip(tripData);

        if (resD.ok) {
          const d = await resD.json();
          setDrivers(Array.isArray(d) ? d : []);
        }
        if (resT.ok) {
          const t = await resT.json();
          setTrucks(Array.isArray(t) ? t : []);
        }
      } catch (err: any) {
        if (active) setError(err.message || 'Error al cargar el viaje');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh] text-slate-400 gap-2.5">
        <Loader2 className="animate-spin text-amber-400" size={20} />
        <span>Cargando viaje para editar...</span>
      </div>
    );
  }

  if (notFound || !trip) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-8 text-center space-y-4">
          <AlertCircle className="mx-auto text-slate-500" size={36} />
          <div>
            <h1 className="text-lg font-bold text-slate-100">Viaje no encontrado</h1>
            <p className="text-sm text-slate-400 mt-1">
              {error || 'El viaje solicitado no existe o fue eliminado.'}
            </p>
          </div>
          <Link
            href="/camiones"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors"
          >
            <ArrowLeft size={16} />
            Volver a Control de camiones
          </Link>
        </div>
      </div>
    );
  }

  if (trip.status === 'CANCELLED') {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-8 text-center space-y-4">
          <AlertCircle className="mx-auto text-amber-400" size={36} />
          <div>
            <h1 className="text-lg font-bold text-slate-100">
              El viaje {trip.number} está anulado
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              No se pueden editar viajes anulados.
            </p>
          </div>
          <Link
            href={`/camiones/${trip.id}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-semibold transition-colors"
          >
            <ArrowLeft size={16} />
            Volver al detalle del viaje
          </Link>
        </div>
      </div>
    );
  }

  return <TripForm mode="edit" initialTrip={trip} drivers={drivers} trucks={trucks} />;
}
