'use client';
import { useEffect, useRef } from 'react';

const MAX_KEY_GAP_MS = 350; // tolera lectores USB y Bluetooth en placas Android
const MIN_BARCODE_LEN = 3;
const DEDUPE_MS = 1_200;    // ignora doble disparo accidental del mismo codigo

function isEditableElement(el: EventTarget | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(el.isContentEditable);
}

/**
 * Escucha global de lector físico de códigos de barras (USB / Bluetooth tipo teclado HID).
 * Corre siempre en `/totem` —incluso mientras pasa la publicidad (`AttractLoop`)— y se
 * inhibe automáticamente cuando el foco está dentro de un campo editable (ej. cédula/nombre).
 */
export function useTotemScanner(
  onScan: (code: string) => void,
  options: { enabled?: boolean } = {},
) {
  const { enabled = true } = options;
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let lastKeyAt = 0;
    let lastSentCode = '';
    let lastSentAt = 0;
    let clearTimer: ReturnType<typeof setTimeout> | undefined;

    const resetBuffer = () => {
      buffer = '';
      lastKeyAt = 0;
      clearTimeout(clearTimer);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        resetBuffer();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = Date.now();

      if (e.key === 'Enter' || e.key === 'Tab') {
        const code = buffer.trim();
        resetBuffer();
        if (code.length >= MIN_BARCODE_LEN) {
          e.preventDefault();
          e.stopPropagation();
          if (code === lastSentCode && now - lastSentAt < DEDUPE_MS) return;
          lastSentCode = code;
          lastSentAt = now;
          onScanRef.current(code);
        }
        return;
      }

      if (e.key.length === 1) {
        if (lastKeyAt && now - lastKeyAt > MAX_KEY_GAP_MS) {
          buffer = '';
        }
        buffer += e.key;
        lastKeyAt = now;
        clearTimeout(clearTimer);
        clearTimer = setTimeout(() => {
          buffer = '';
          lastKeyAt = 0;
        }, MAX_KEY_GAP_MS + 150);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      clearTimeout(clearTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled]);
}
