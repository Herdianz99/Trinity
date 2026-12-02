'use client';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ImageOff,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';

export interface TotemCartItem {
  productId: string;
  code: string;
  name: string;
  priceUsd: number;
  priceBs: number | null;
  availableQty: number;
  imageUrl: string | null;
  quantity: number;
}

export interface TotemOrderReceipt {
  invoiceId: string;
  customerId: string;
  customerName: string;
  totalUsd: number;
  totalBs: number;
  exchangeRate: number;
  itemCount: number;
}

interface TotemOrderSheetProps {
  open: boolean;
  items: TotemCartItem[];
  exchangeRate: number | null;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClose: () => void;
  onOrderCreated: (receipt: TotemOrderReceipt) => void;
  onFinishAndReset: () => void;
  onInteract?: () => void;
}

type DocType = 'V' | 'E' | 'J' | 'G';
const DOC_TYPES: DocType[] = ['V', 'E', 'J', 'G'];

interface LookupResult {
  found: boolean;
  id?: string;
  name?: string;
  documentType: string;
  rif: string;
}

function fmtUsd(n: number): string {
  return `$${(Math.round(n * 100) / 100).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtBs(n: number): string {
  return `Bs. ${(Math.round(n * 100) / 100).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function TotemOrderSheet({
  open,
  items,
  exchangeRate,
  onUpdateQty,
  onRemoveItem,
  onClose,
  onOrderCreated,
  onFinishAndReset,
  onInteract,
}: TotemOrderSheetProps) {
  const [step, setStep] = useState<'review' | 'identify' | 'done'>('review');
  const [docType, setDocType] = useState<DocType>('V');
  const [rifInput, setRifInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<TotemOrderReceipt | null>(null);

  // Al abrir de nuevo, reiniciar a revision (salvo que este mostrando confirmacion).
  useEffect(() => {
    if (!open) {
      setStep('review');
      setDocType('V');
      setRifInput('');
      setLookup(null);
      setCustomerName('');
      setPhone('');
      setError('');
      setReceipt(null);
    }
  }, [open]);

  // Auto-reinicio tras 22 s en la pantalla de exito para el siguiente cliente.
  useEffect(() => {
    if (!open || step !== 'done') return;
    const t = setTimeout(() => {
      onFinishAndReset();
    }, 22_000);
    return () => clearTimeout(t);
  }, [open, step, onFinishAndReset]);

  if (!open) return null;

  const totalUsd = items.reduce((s, it) => s + it.priceUsd * it.quantity, 0);
  const totalBs = items.reduce((s, it) => {
    const unitBs = it.priceBs ?? (exchangeRate ? it.priceUsd * exchangeRate : 0);
    return s + unitBs * it.quantity;
  }, 0);
  const totalUnits = items.reduce((s, it) => s + it.quantity, 0);

  const handleSearchCustomer = async () => {
    onInteract?.();
    setError('');
    const clean = rifInput.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (clean.length < 4) {
      setError('Ingresa al menos 4 dígitos de tu cédula o RIF.');
      return;
    }
    setLookingUp(true);
    try {
      const qs = new URLSearchParams({ documentType: docType, rif: clean });
      const res = await fetch(`/api/proxy/totem/customer?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Error al buscar cédula');
      }
      setLookup(data as LookupResult);
    } catch (e) {
      setError((e as Error).message || 'No se pudo consultar la cédula');
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmitOrder = async () => {
    onInteract?.();
    if (!lookup) return;
    setError('');
    if (!lookup.found && customerName.trim().length < 2) {
      setError('Escribe tu nombre y apellido para registrarte.');
      return;
    }
    if (items.length === 0) {
      setError('Tu pedido está vacío.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/proxy/totem/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentType: lookup.documentType,
          rif: lookup.rif,
          ...(lookup.found ? {} : { customerName: customerName.trim(), phone: phone.trim() || undefined }),
          items: items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(', ') : data.message || 'No se pudo enviar el pedido');
      }
      const created = data as TotemOrderReceipt;
      setReceipt(created);
      setStep('done');
      onOrderCreated(created);
    } catch (e) {
      setError((e as Error).message || 'Error al enviar el pedido a caja');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pedido en el tótem"
      onClick={() => {
        onInteract?.();
        if (step !== 'done') onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040d21]/88 p-4 backdrop-blur-md animate-[modal-fade_.18s_ease-out_both]"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          onInteract?.();
        }}
        className="flex max-h-[90dvh] w-full max-w-[min(95vw,820px)] flex-col overflow-hidden rounded-[32px] bg-white text-slate-900 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.85)]"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-5">
          <div className="flex items-center gap-3">
            {step === 'identify' ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('review');
                }}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-800 active:scale-95"
                aria-label="Volver al pedido"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                {step === 'done' ? <CheckCircle2 className="h-7 w-7" /> : <ShoppingBag className="h-7 w-7" />}
              </div>
            )}
            <div>
              <h2 className="text-[clamp(1.35rem,3vw,2.1rem)] font-extrabold leading-tight text-slate-900">
                {step === 'review'
                  ? 'Tu pedido'
                  : step === 'identify'
                    ? 'Ingresa tu cédula o RIF'
                    : '¡Pedido enviado a caja!'}
              </h2>
              <p className="text-[clamp(0.9rem,1.8vw,1.2rem)] text-slate-500">
                {step === 'review'
                  ? `${totalUnits} ${totalUnits === 1 ? 'artículo' : 'artículos'} · Precios a tasa BCV`
                  : step === 'identify'
                    ? 'Para que en caja ubiquen tu pedido con tu nombre'
                    : 'Ya está listo en el sistema de caja'}
              </p>
            </div>
          </div>

          {step !== 'done' ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar pedido"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-700 active:scale-95"
            >
              <X className="h-7 w-7" />
            </button>
          ) : null}
        </div>

        {/* Error */}
        {error ? (
          <div className="mx-6 mt-4 rounded-2xl border-2 border-rose-300 bg-rose-50 px-5 py-3.5 text-[clamp(1rem,2vw,1.35rem)] font-bold text-rose-700">
            {error}
          </div>
        ) : null}

        {/* PASO 1: REVISAR CARRITO */}
        {step === 'review' ? (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="py-16 text-center text-xl font-semibold text-slate-400">
                  Aún no has agregado productos a tu pedido.
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((it) => {
                    const unitBs = it.priceBs ?? (exchangeRate ? it.priceUsd * exchangeRate : null);
                    const lineUsd = it.priceUsd * it.quantity;
                    const lineBs = unitBs !== null ? unitBs * it.quantity : null;
                    return (
                      <div
                        key={it.productId}
                        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex flex-1 items-center gap-3.5 min-w-0">
                          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
                            {it.imageUrl ? (
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                className="h-full w-full object-contain p-1"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-300">
                                <ImageOff className="h-7 w-7" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[clamp(1rem,2.1vw,1.35rem)] font-bold leading-snug text-slate-900">
                              {it.name}
                            </p>
                            <p className="mt-0.5 text-[clamp(0.9rem,1.8vw,1.15rem)] font-semibold text-emerald-700">
                              {fmtUsd(it.priceUsd)} c/u
                              {unitBs !== null ? (
                                <span className="ml-2 font-medium text-slate-500">· {fmtBs(unitBs)}</span>
                              ) : null}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          <div className="flex items-center gap-2 rounded-2xl bg-white p-1.5 ring-1 ring-slate-300">
                            <button
                              type="button"
                              onClick={() => {
                                if (it.quantity <= 1) onRemoveItem(it.productId);
                                else onUpdateQty(it.productId, it.quantity - 1);
                              }}
                              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800 active:scale-95"
                              aria-label="Restar cantidad"
                            >
                              <Minus className="h-5 w-5" />
                            </button>
                            <span className="min-w-[2.5rem] text-center text-xl font-extrabold tabular-nums">
                              {it.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={it.quantity >= it.availableQty}
                              onClick={() => onUpdateQty(it.productId, Math.min(it.availableQty, it.quantity + 1))}
                              className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white active:scale-95 disabled:opacity-35"
                              aria-label="Sumar cantidad"
                            >
                              <Plus className="h-5 w-5" />
                            </button>
                          </div>

                          <div className="min-w-[6.5rem] text-right">
                            <p className="text-xl font-extrabold text-slate-900 tabular-nums">{fmtUsd(lineUsd)}</p>
                            {lineBs !== null ? (
                              <p className="text-xs font-semibold text-slate-500 tabular-nums">{fmtBs(lineBs)}</p>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(it.productId)}
                            aria-label="Quitar producto"
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 active:scale-95"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-6 py-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[clamp(1.1rem,2.2vw,1.5rem)] font-bold text-slate-700">
                  Total referencial (BCV)
                </span>
                <div className="text-right">
                  <p className="text-[clamp(1.8rem,4vw,2.8rem)] font-extrabold leading-none text-emerald-700 tabular-nums">
                    {fmtUsd(totalUsd)}
                  </p>
                  {totalBs > 0 ? (
                    <p className="mt-1 text-[clamp(1rem,2.1vw,1.45rem)] font-bold text-slate-600 tabular-nums">
                      {fmtBs(totalBs)}
                    </p>
                  ) : null}
                </div>
              </div>
              <p className="rounded-xl bg-amber-50 px-3.5 py-2 text-[clamp(0.85rem,1.7vw,1.05rem)] font-medium text-amber-900 ring-1 ring-amber-200">
                Si pagas en divisas en efectivo, el cajero te indicará el descuento directamente en caja.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-2xl border-2 border-slate-300 bg-white py-4 text-[clamp(1.1rem,2.2vw,1.5rem)] font-extrabold text-slate-800 active:scale-[0.98]"
                >
                  Seguir buscando
                </button>
                <button
                  type="button"
                  disabled={items.length === 0}
                  onClick={() => {
                    setError('');
                    setStep('identify');
                  }}
                  className="flex-[1.5] rounded-2xl bg-emerald-600 py-4 text-[clamp(1.15rem,2.4vw,1.65rem)] font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-40"
                >
                  Continuar a caja →
                </button>
              </div>
            </div>
          </>
        ) : null}

        {/* PASO 2: CÉDULA / RIF Y REGISTRO SI NO EXISTE */}
        {step === 'identify' ? (
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
            {/* Tipo de documento */}
            <div>
              <label className="mb-2 block text-[clamp(0.95rem,2vw,1.25rem)] font-bold text-slate-700">
                Tipo de documento
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {DOC_TYPES.map((dt) => (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => {
                      setDocType(dt);
                      setLookup(null);
                      setError('');
                    }}
                    className={`rounded-2xl border-2 py-3.5 text-[clamp(1.2rem,2.6vw,1.7rem)] font-extrabold transition active:scale-95 ${
                      docType === dt
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-md'
                        : 'border-slate-300 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {dt}
                  </button>
                ))}
              </div>
            </div>

            {/* Número de cédula / RIF */}
            <div>
              <label className="mb-2 block text-[clamp(0.95rem,2vw,1.25rem)] font-bold text-slate-700">
                Número de cédula o RIF
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ej. 18450231"
                  value={rifInput}
                  onChange={(e) => {
                    setRifInput(e.target.value);
                    setLookup(null);
                    setError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearchCustomer();
                  }}
                  className="flex-1 rounded-2xl border-2 border-slate-300 bg-slate-50 px-5 py-4 text-[clamp(1.35rem,3vw,2rem)] font-extrabold tracking-wide text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={lookingUp || rifInput.trim().length < 4}
                  onClick={handleSearchCustomer}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-7 py-4 text-[clamp(1.15rem,2.3vw,1.5rem)] font-extrabold text-white shadow-md active:scale-95 disabled:opacity-40"
                >
                  {lookingUp ? <Loader2 className="h-6 w-6 animate-spin" /> : <Search className="h-6 w-6" />}
                  Buscar
                </button>
              </div>
            </div>

            {/* Resultado: Cliente encontrado */}
            {lookup && lookup.found ? (
              <div className="rounded-3xl border-2 border-emerald-400 bg-emerald-50 p-6 space-y-4 animate-[card-in_.2s_ease-out_both]">
                <div className="flex items-center gap-3 text-emerald-800">
                  <UserCheck className="h-8 w-8 shrink-0" />
                  <div>
                    <p className="text-sm font-bold uppercase tracking-wider text-emerald-700">
                      Cliente registrado · {lookup.documentType}-{lookup.rif}
                    </p>
                    <p className="text-[clamp(1.4rem,3.2vw,2.2rem)] font-extrabold text-slate-900">
                      {lookup.name}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitOrder}
                  className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-600 py-5 text-[clamp(1.25rem,2.7vw,1.8rem)] font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-7 w-7 animate-spin" /> : <CheckCircle2 className="h-7 w-7" />}
                  {submitting ? 'Enviando a caja…' : 'Confirmar y enviar pedido a caja'}
                </button>
              </div>
            ) : null}

            {/* Resultado: Cliente nuevo → registro rápido */}
            {lookup && !lookup.found ? (
              <div className="rounded-3xl border-2 border-sky-300 bg-sky-50/70 p-6 space-y-4 animate-[card-in_.2s_ease-out_both]">
                <div className="flex items-center gap-3 text-sky-900">
                  <UserPlus className="h-7 w-7 shrink-0 text-sky-700" />
                  <div>
                    <p className="text-[clamp(1.05rem,2.2vw,1.4rem)] font-extrabold">
                      No encontramos {lookup.documentType}-{lookup.rif}
                    </p>
                    <p className="text-sm font-medium text-sky-800/80">
                      Regístrate en un momento para enviar tu pedido a caja:
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-bold text-slate-700">
                    Nombre y apellido *
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Ej. Diego Hernández"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white px-4 py-3.5 text-[clamp(1.2rem,2.5vw,1.65rem)] font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-bold text-slate-700">
                    Teléfono (opcional)
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    placeholder="Ej. 0414-1234567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white px-4 py-3.5 text-[clamp(1.15rem,2.3vw,1.5rem)] font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={submitting || customerName.trim().length < 2}
                  onClick={handleSubmitOrder}
                  className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-600 py-5 text-[clamp(1.2rem,2.6vw,1.75rem)] font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-45"
                >
                  {submitting ? <Loader2 className="h-7 w-7 animate-spin" /> : <CheckCircle2 className="h-7 w-7" />}
                  {submitting ? 'Registrando y enviando…' : 'Registrarme y enviar a caja'}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* PASO 3: CONFIRMACIÓN ENVIADA A CAJA */}
        {step === 'done' && receipt ? (
          <div className="flex flex-1 flex-col items-center justify-center px-7 py-8 text-center space-y-5">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50">
              <CheckCircle2 className="h-14 w-14" />
            </div>

            <div className="w-full rounded-3xl bg-[#091b3d] px-6 py-6 text-white shadow-xl">
              <p className="text-[clamp(1rem,2.2vw,1.45rem)] font-semibold text-sky-200">
                Pasa por caja e indica tu nombre y apellido:
              </p>
              <p className="mt-2 text-[clamp(1.9rem,4.5vw,3.2rem)] font-extrabold tracking-tight text-emerald-300">
                {receipt.customerName}
              </p>
            </div>

            <div className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 space-y-1">
              <p className="text-[clamp(1.05rem,2.1vw,1.4rem)] font-bold text-slate-700">
                {receipt.itemCount} {receipt.itemCount === 1 ? 'producto' : 'productos'} · Total referencial:{' '}
                <span className="text-emerald-700">{fmtUsd(receipt.totalUsd)} BCV</span>
                {receipt.totalBs > 0 ? (
                  <span className="text-slate-600"> · {fmtBs(receipt.totalBs)}</span>
                ) : null}
              </p>
              <p className="text-[clamp(0.9rem,1.8vw,1.15rem)] text-slate-500">
                En caja te indicarán el descuento si pagas en divisas y dónde retirar tu mercancía.
              </p>
            </div>

            <button
              type="button"
              onClick={onFinishAndReset}
              className="w-full rounded-2xl bg-emerald-600 py-5 text-[clamp(1.25rem,2.7vw,1.8rem)] font-extrabold text-white shadow-lg active:scale-[0.98]"
            >
              Listo · Nuevo cliente
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
