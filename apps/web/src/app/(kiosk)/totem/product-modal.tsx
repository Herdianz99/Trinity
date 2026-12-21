'use client';
import { useEffect, useState } from 'react';
import { ImageOff, Minus, Plus, ScanBarcode, ShoppingBag, X } from 'lucide-react';
import type { TotemCard } from './product-carousel';

export function formatCardPrice(raw: string, priceUsd?: number): string {
  if (typeof priceUsd === 'number' && priceUsd > 0) {
    return `$${priceUsd.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  const m = raw.match(/(\d+(?:[.,]\d+)?)\s*\$/);
  return m ? `$${m[1]}` : raw;
}

export function formatBsPrice(card: TotemCard, exchangeRate?: number | null): string | null {
  const bs =
    typeof card.priceBs === 'number' && card.priceBs > 0
      ? card.priceBs
      : typeof card.priceUsd === 'number' && card.priceUsd > 0 && exchangeRate
        ? Math.round(card.priceUsd * exchangeRate * 100) / 100
        : null;
  if (bs === null) return null;
  return `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface TotemProductModalProps {
  card: TotemCard | null;
  scanned?: boolean;
  allowOrdering?: boolean;
  exchangeRate?: number | null;
  cartQuantities?: Record<string, number>;
  autoCloseMs?: number;
  onAddToCart?: (card: TotemCard, quantity: number) => void;
  onClose: () => void;
  onInteract?: () => void;
}

export default function TotemProductModal({
  card,
  scanned = false,
  allowOrdering = false,
  exchangeRate = null,
  cartQuantities,
  autoCloseMs = 0,
  onAddToCart,
  onClose,
  onInteract,
}: TotemProductModalProps) {
  const [qty, setQty] = useState(1);
  const [touchNonce, setTouchNonce] = useState(0);

  // Reiniciar cantidad al cambiar de artículo (ej. al escanear otro producto seguido)
  useEffect(() => {
    setQty(1);
    setTouchNonce((n) => n + 1);
  }, [card?.code, card?.productId]);

  // Escape cierra el modal ampliado
  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, onClose]);

  // Auto-cierre tras inactividad (para que el tótem vuelva al modo espera si el cliente solo miró el precio y se fue)
  useEffect(() => {
    if (!card || !autoCloseMs || autoCloseMs <= 0) return;
    const t = setTimeout(() => onClose(), autoCloseMs);
    return () => clearTimeout(t);
  }, [card, autoCloseMs, touchNonce, onClose]);

  if (!card) return null;

  const bump = () => {
    setTouchNonce((n) => n + 1);
    onInteract?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={card.name}
      onClick={() => {
        onInteract?.();
        onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040d21]/85 p-5 backdrop-blur-md animate-[modal-fade_.18s_ease-out_both]"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          bump();
        }}
        className="relative flex w-full max-w-[min(92vw,760px)] animate-[card-in_.22s_ease-out_both] flex-col overflow-hidden rounded-[32px] bg-white text-slate-900 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.85)]"
      >
        {/* Zona de imagen grande */}
        <div className="relative h-[min(44dvh,500px)] w-full shrink-0 overflow-hidden bg-slate-50">
          {card.imageUrl ? (
            <img
              src={card.imageUrl}
              alt={card.name}
              draggable={false}
              className="absolute inset-0 m-auto h-full w-full object-contain p-6"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-slate-400">
              <ImageOff className="h-20 w-20" />
              <span className="text-xl font-semibold">Sin foto registrada</span>
            </div>
          )}
          <button
            type="button"
            aria-label="Cerrar vista ampliada"
            onClick={() => {
              onInteract?.();
              onClose();
            }}
            className="absolute right-4 top-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-lg transition active:scale-95"
          >
            <X className="h-8 w-8" />
          </button>
        </div>

        {/* Detalle legible desde 1.5 m en el TV */}
        <div className="border-t border-slate-100 px-7 py-6">
          <div className="mb-3 flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[clamp(0.95rem,2vw,1.35rem)] font-bold ${
                card.available ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  card.available ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              />
              {card.available ? 'Disponible' : 'Agotado'}
            </span>
            <span className="rounded-full bg-slate-100 px-3.5 py-1 text-[clamp(0.9rem,1.8vw,1.25rem)] font-semibold text-slate-600">
              Cód. {card.code}
            </span>
            {scanned ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3.5 py-1 text-[clamp(0.9rem,1.8vw,1.2rem)] font-bold text-sky-800">
                <ScanBarcode className="h-4 w-4" />
                Escaneado
              </span>
            ) : null}
          </div>

          <h2 className="text-[clamp(1.6rem,3.6vw,2.75rem)] font-extrabold leading-tight text-slate-900">
            {card.name}
          </h2>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p
              className={`text-[clamp(2.4rem,5.5vw,4.2rem)] font-extrabold leading-none ${
                card.available ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {card.available ? formatCardPrice(card.price, card.priceUsd) : 'Agotado'}
            </p>
            {card.available ? (
              <span className="rounded-xl bg-emerald-50 px-3 py-1 text-[clamp(1rem,2.1vw,1.5rem)] font-bold text-emerald-700 ring-1 ring-emerald-200">
                Tasa BCV
              </span>
            ) : null}
            {card.available && formatBsPrice(card, exchangeRate) ? (
              <p className="w-full text-[clamp(1.25rem,2.8vw,2rem)] font-bold text-slate-600">
                {formatBsPrice(card, exchangeRate)}
              </p>
            ) : null}
          </div>

          {allowOrdering && card.available && card.productId && onAddToCart ? (
            (() => {
              const alreadyInCart = cartQuantities?.[card.productId] ?? 0;
              const maxTotal = Math.max(1, card.availableQty ?? 1);
              const remaining = Math.max(0, maxTotal - alreadyInCart);
              const unitUsd = card.priceUsd ?? 0;
              const unitBs =
                card.priceBs ??
                (exchangeRate && unitUsd > 0 ? Math.round(unitUsd * exchangeRate * 100) / 100 : null);
              return (
                <div className="mt-5 space-y-3 border-t border-slate-200 pt-4">
                  {remaining > 0 ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="text-[clamp(1rem,2vw,1.35rem)] font-bold text-slate-700">
                            Cantidad:
                          </span>
                          <div className="flex items-center gap-2 rounded-2xl bg-slate-100 p-1.5 ring-1 ring-slate-300">
                            <button
                              type="button"
                              disabled={qty <= 1}
                              onClick={() => {
                                bump();
                                setQty((q) => Math.max(1, q - 1));
                              }}
                              className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-900 shadow-sm active:scale-95 disabled:opacity-35"
                              aria-label="Restar cantidad"
                            >
                              <Minus className="h-6 w-6" />
                            </button>
                            <span className="min-w-[3rem] text-center text-2xl font-extrabold tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              disabled={qty >= remaining}
                              onClick={() => {
                                bump();
                                setQty((q) => Math.min(remaining, q + 1));
                              }}
                              className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm active:scale-95 disabled:opacity-35"
                              aria-label="Sumar cantidad"
                            >
                              <Plus className="h-6 w-6" />
                            </button>
                          </div>
                        </div>
                        <div className="text-right">
                          {unitUsd > 0 ? (
                            <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                              Subtotal: $
                              {(unitUsd * qty).toLocaleString('es-VE', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </p>
                          ) : null}
                          {unitBs !== null ? (
                            <p className="text-sm font-bold text-slate-500 tabular-nums">
                              Bs.{' '}
                              {(unitBs * qty).toLocaleString('es-VE', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            onInteract?.();
                            onClose();
                          }}
                          className="flex-1 rounded-2xl border-2 border-slate-300 bg-white py-4 text-[clamp(1.1rem,2.3vw,1.5rem)] font-extrabold text-slate-800 active:scale-[0.98]"
                        >
                          Cerrar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onInteract?.();
                            onAddToCart(card, qty);
                            onClose();
                          }}
                          className="flex-[2] flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 py-4 text-[clamp(1.2rem,2.5vw,1.7rem)] font-extrabold text-white shadow-lg active:scale-[0.98]"
                        >
                          <ShoppingBag className="h-6 w-6" />
                          Agregar al pedido
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-center text-base font-bold text-amber-800 ring-1 ring-amber-200">
                        Ya agregaste el máximo disponible ({maxTotal}) a tu pedido.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onInteract?.();
                          onClose();
                        }}
                        className="w-full rounded-2xl bg-slate-900 py-4 text-[clamp(1.25rem,2.6vw,1.9rem)] font-extrabold text-white shadow-md transition active:scale-[0.98]"
                      >
                        Cerrar
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <button
              type="button"
              onClick={() => {
                onInteract?.();
                onClose();
              }}
              className="mt-6 w-full rounded-2xl bg-slate-900 py-4 text-[clamp(1.25rem,2.6vw,1.9rem)] font-extrabold text-white shadow-md transition active:scale-[0.98]"
            >
              Cerrar
            </button>
          )}

          {scanned ? (
            <p className="mt-3 text-center text-sm font-medium text-slate-400">
              Escanea otro código en cualquier momento para consultar su precio
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
