'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Mic, ScanBarcode, ShoppingBag, UserRound } from 'lucide-react';
import CloverAvatar, { CloverState } from './clover-avatar';
import ProductCarousel, { TotemCard } from './product-carousel';
import TotemProductModal from './product-modal';
import TotemOrderSheet, { TotemCartItem, TotemOrderReceipt } from './order-sheet';
import { useVoice } from './use-voice';
import { useTotemScanner } from './use-totem-scanner';
import { textForSpeech } from '@/lib/kiosk-speech';
import AttractLoop, { TotemPlaylist, buildSequence } from './attract-loop';
import { jsHeapMb, reportBoot, reportDiag } from './totem-diagnostics';
import { fetchTenantInfo, type TenantInfo } from '@/lib/companies';

const GREETING = '¡Hola! Soy Clover. Mantén presionado el botón verde y dime qué estás buscando.';
const ERROR_TEXT = 'Ahora no puedo responder. Pregúntale a un vendedor, por favor.';
const NOT_HEARD = 'No te escuché bien. Mantén presionado el botón mientras hablas, y suéltalo al terminar.';
const IDLE_RESET_MS = 60_000;
const PLAYLIST_REFRESH_MS = 3 * 60_000; // la publicidad nueva llega sola, sin recargar (recargar quita el permiso de sonido)
const CALL_POLL_MS = 4_000;             // tras llamar al vendedor: ¿ya tocó "Voy yo" alguien?
const CALL_WAIT_MAX_MS = 5 * 60_000;    // si nadie contesta en 5 min, se deja de preguntar y la pantalla vuelve a su ciclo normal

export default function TotemPage() {
  const {
    supported, interim, startListening, stopListening, speak, stopSpeaking, unlockSpeech,
    voices, voice, setVoiceURI, aiEnabled, aiVoices, activeAiVoice, previewAiVoice,
  } = useVoice();
  const [voicePanel, setVoicePanel] = useState(false);
  const voicePanelRef = useRef(false);
  voicePanelRef.current = voicePanel;
  const voiceHold = useRef<ReturnType<typeof setTimeout>>();
  // Prueba de una voz local del selector (sin esperar a que se guarde la eleccion).
  const speakWith = (v: SpeechSynthesisVoice, text: string) => {
    stopSpeaking();
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(textForSpeech(text));
    u.voice = v;
    u.lang = v.lang;
    synth.speak(u);
  };
  const [state, setState] = useState<CloverState>('idle');
  const [heard, setHeard] = useState('');
  const [answer, setAnswer] = useState(GREETING);
  const [cards, setCards] = useState<TotemCard[]>([]);
  const productModalRef = useRef(false);
  const [cart, setCart] = useState<TotemCartItem[]>([]);
  const [orderOpen, setOrderOpen] = useState(false);
  const orderModalRef = useRef(false);
  orderModalRef.current = orderOpen;
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [scannedCard, setScannedCard] = useState<TotemCard | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [scanRate, setScanRate] = useState<number | null>(null);
  const scannedModalRef = useRef(false);
  scannedModalRef.current = scannedCard !== null || scanning;
  const scanSeqRef = useRef(0);
  const [sellerCalled, setSellerCalled] = useState(false);
  const [sellerName, setSellerName] = useState<string | null>(null); // primer nombre del vendedor que tocó "Voy yo"
  const stateRef = useRef<CloverState>('idle');
  const convId = useRef<string | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>();
  const [playlist, setPlaylist] = useState<TotemPlaylist | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [attract, setAttract] = useState(false);
  const lastActivity = useRef(Date.now());

  const go = (s: CloverState) => { stateRef.current = s; setState(s); };

  useEffect(() => { document.title = 'Clover | Trinity ERP'; }, []);
  useEffect(() => {
    let active = true;
    fetchTenantInfo().then((info) => { if (active) setTenant(info); });
    return () => { active = false; };
  }, []);

  // Sin uso por un minuto: el siguiente cliente empieza de cero (incluyendo carrito abandonado).
  const reset = useCallback(() => {
    stopSpeaking();
    convId.current = null;
    setHeard(''); setAnswer(GREETING); setCards([]); setCart([]); setOrderOpen(false); setAddedNotice(null); setScannedCard(null); setScanning(false); setScanNotice(null); setSellerCalled(false); setSellerName(null); go('idle');
  }, [stopSpeaking]);
  const touch = useCallback(() => {
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(reset, IDLE_RESET_MS);
  }, [reset]);
  useEffect(() => () => clearTimeout(idleTimer.current), []);

  // Diagnóstico invisible (Sesión 192): datos del equipo al cargar y memoria cada 10 min.
  // Una recarga de la página (p. ej. Chrome que se cayó) se ve como un "boot" nuevo en el log.
  useEffect(() => {
    reportBoot();
    const t = setInterval(() => reportDiag('heartbeat', { heapMb: jsHeapMb() }), 10 * 60_000);
    return () => clearInterval(t);
  }, []);

  // Publicidad del modo espera. Si la respuesta no cambia, no se toca el estado (no reinicia el bucle).
  useEffect(() => {
    let last = '';
    const load = () => fetch('/api/proxy/totem/playlist')
      .then((r) => (r.ok ? r.text() : null))
      .then((t) => { if (t && t !== last) { last = t; setPlaylist(JSON.parse(t)); } })
      .catch(() => undefined);
    load();
    const t = setInterval(load, PLAYLIST_REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  // Cualquier toque cuenta como uso.
  useEffect(() => {
    const mark = () => { lastActivity.current = Date.now(); };
    document.addEventListener('pointerdown', mark, true);
    return () => document.removeEventListener('pointerdown', mark, true);
  }, []);

  // Sin uso por X segundos (y Clover callado): arranca la presentacion y la publicidad.
  useEffect(() => {
    if (attract || !playlist || buildSequence(playlist).length === 0) return;
    const t = setInterval(() => {
      if (stateRef.current !== 'idle' || voicePanelRef.current || productModalRef.current || scannedModalRef.current || orderModalRef.current) {
        lastActivity.current = Date.now();
        return;
      }
      if (Date.now() - lastActivity.current >= playlist.idleSeconds * 1000) { reset(); setAttract(true); }
    }, 1000);
    return () => clearInterval(t);
  }, [attract, playlist, reset]);

  const handleCarouselInteract = useCallback(() => {
    lastActivity.current = Date.now();
    touch();
  }, [touch]);

  const handleProductModalChange = useCallback((open: boolean) => {
    productModalRef.current = open;
    lastActivity.current = Date.now();
    if (open) touch();
  }, [touch]);

  const allowOrdering = Boolean(playlist?.allowOrdering);
  const exchangeRate = playlist?.exchangeRate ?? scanRate ?? null;

  useEffect(() => {
    if (!addedNotice) return;
    const t = setTimeout(() => setAddedNotice(null), 2800);
    return () => clearTimeout(t);
  }, [addedNotice]);

  useEffect(() => {
    if (!scanNotice) return;
    const t = setTimeout(() => setScanNotice(null), 6000);
    return () => clearTimeout(t);
  }, [scanNotice]);

  // Escaneo físico de código de barras (funciona tanto en el carrusel de publicidad como en la pantalla principal).
  const handleBarcodeScan = useCallback(
    async (code: string) => {
      const seq = ++scanSeqRef.current;
      stopSpeaking();
      setAttract(false);
      setOrderOpen(false);
      setScanNotice(null);
      setScanning(true);
      lastActivity.current = Date.now();
      touch();

      try {
        const res = await fetch(`/api/proxy/totem/scan?code=${encodeURIComponent(code)}`);
        if (seq !== scanSeqRef.current) return;
        if (!res.ok) throw new Error('scan_error');
        const data = await res.json();
        if (seq !== scanSeqRef.current) return;

        if (!data?.found || !data?.product) {
          setScannedCard(null);
          setScanNotice(`No encontramos el código «${code}». Consulta con un vendedor.`);
          setAnswer(`No encontré ningún producto con el código ${code}. Si quieres, puedes llamar a un vendedor.`);
          return;
        }

        const card: TotemCard = data.product;
        if (typeof data.exchangeRate === 'number' && data.exchangeRate > 0) {
          setScanRate(data.exchangeRate);
        }
        setCards((prev) => [card, ...prev.filter((c) => c.code !== card.code)].slice(0, 8));
        setScannedCard(card);
        setAnswer(
          card.available && typeof card.priceUsd === 'number'
            ? `${card.name}: $${card.priceUsd.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BCV.`
            : `${card.name}: actualmente agotado.`,
        );
      } catch {
        if (seq !== scanSeqRef.current) return;
        setScannedCard(null);
        setScanNotice('No pudimos consultar el código en este momento. Intenta de nuevo o llama a un vendedor.');
      } finally {
        if (seq === scanSeqRef.current) {
          setScanning(false);
          lastActivity.current = Date.now();
          touch();
        }
      }
    },
    [stopSpeaking, touch],
  );

  useTotemScanner(handleBarcodeScan, { enabled: !voicePanel });

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of cart) map[it.productId] = it.quantity;
    return map;
  }, [cart]);

  const cartSummary = useMemo(() => {
    const units = cart.reduce((s, it) => s + it.quantity, 0);
    const usd = cart.reduce((s, it) => s + it.priceUsd * it.quantity, 0);
    const bs = cart.reduce((s, it) => {
      const unitBs = it.priceBs ?? (exchangeRate ? it.priceUsd * exchangeRate : 0);
      return s + unitBs * it.quantity;
    }, 0);
    return { units, usd, bs };
  }, [cart, exchangeRate]);

  const handleAddToCart = useCallback(
    (card: TotemCard, quantity: number) => {
      if (!card.productId || quantity <= 0) return;
      const productId = card.productId;
      const maxQty = Math.max(1, card.availableQty ?? 1);
      setCart((prev) => {
        const idx = prev.findIndex((x) => x.productId === productId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(maxQty, next[idx].quantity + quantity),
            availableQty: maxQty,
          };
          return next;
        }
        return [
          ...prev,
          {
            productId,
            code: card.code,
            name: card.name,
            priceUsd: card.priceUsd ?? 0,
            priceBs: card.priceBs ?? null,
            availableQty: maxQty,
            imageUrl: card.imageUrl,
            quantity: Math.min(maxQty, quantity),
          },
        ];
      });
      setAddedNotice(`Agregado al pedido: ${quantity} × ${card.name}`);
      lastActivity.current = Date.now();
      touch();
    },
    [touch],
  );

  const handleUpdateCartQty = useCallback((productId: string, quantity: number) => {
    setCart((prev) =>
      prev.map((it) => (it.productId === productId ? { ...it, quantity: Math.max(1, Math.min(it.availableQty, quantity)) } : it)),
    );
    lastActivity.current = Date.now();
    touch();
  }, [touch]);

  const handleRemoveCartItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((it) => it.productId !== productId));
    lastActivity.current = Date.now();
    touch();
  }, [touch]);

  const handleOrderCreated = useCallback((receipt: TotemOrderReceipt) => {
    setCart([]);
    const firstName = receipt.customerName.trim().split(/\s+/)[0] || '';
    sayRef.current(
      firstName
        ? `¡Listo, ${firstName}! Tu pedido ya está en caja. Pasa por caja e indica tu nombre y apellido.`
        : '¡Listo! Tu pedido ya está en caja. Pasa por caja e indica tu nombre y apellido.',
    );
  }, []);

  const exitAttract = () => {
    unlockSpeech(); // es un toque: deja lista la voz de Clover
    lastActivity.current = Date.now();
    setAttract(false);
    touch();
  };

  // La pantalla del TV no se apaga sola mientras el totem esta abierto.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const request = async () => {
      try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { /* sin permiso: nada */ }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') request(); };
    request();
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); lock?.release().catch(() => undefined); };
  }, []);

  const say = (text: string) => {
    setAnswer(text);
    go('speaking');
    speak(text, () => { if (stateRef.current === 'speaking') go('idle'); });
  };
  const sayRef = useRef(say);
  sayRef.current = say;

  // Después de llamar al vendedor: se pregunta al API cada pocos segundos si alguien tocó "Voy yo".
  // Mientras se espera, la pantalla no se reinicia ni pasa a la publicidad (se cuenta como uso).
  // Si Clover está escuchando o pensando, el aviso espera al siguiente intento para no pisar al cliente.
  useEffect(() => {
    const id = convId.current;
    if (!sellerCalled || sellerName || !id) return;
    let cancelled = false;
    const startedAt = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - startedAt > CALL_WAIT_MAX_MS) { clearInterval(timer); return; }
      lastActivity.current = Date.now();
      touch();
      try {
        const res = await fetch(`/api/proxy/totem/conversations/${id}/status`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const name: string | null = data?.attendedByName ?? null;
        if (!name || cancelled) return;
        if (stateRef.current === 'listening' || stateRef.current === 'thinking') return; // reintenta en el siguiente ciclo
        clearInterval(timer);
        setSellerName(name);
        sayRef.current(`${name} ya va para allá. Un momento, por favor.`);
        touch();
      } catch { /* sin red: se reintenta */ }
    }, CALL_POLL_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [sellerCalled, sellerName, touch]);

  const newConversation = async () => {
    const res = await fetch('/api/proxy/totem/conversations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    if (!res.ok) throw new Error('no se pudo crear la conversación');
    convId.current = (await res.json()).id as string;
    return convId.current;
  };

  const send = async (text: string) => {
    const post = (id: string) => fetch(`/api/proxy/totem/conversations/${id}/messages`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
    });
    let res = await post(convId.current ?? (await newConversation()));
    // 409: la conversacion ya se paso a un vendedor (o el bot se apago). Otro cliente puede estar
    // hablando: se abre una conversacion nueva y se reintenta una vez.
    if (res.status === 409) {
      setSellerCalled(false);
      setSellerName(null);
      res = await post(await newConversation());
    }
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  };

  const onPressStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (stateRef.current === 'thinking' || stateRef.current === 'listening') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touch();
    go('listening');
    startListening();
  };

  const onPressEnd = async () => {
    if (stateRef.current !== 'listening') return;
    go('thinking');
    const text = await stopListening();
    if (!text) { say(NOT_HEARD); touch(); return; }
    setHeard(text);
    try {
      const data = await send(text);
      setCards(data.productCards ?? []);
      if (data.status && data.status !== 'BOT') setSellerCalled(true);
      say(data.message.text);
    } catch {
      setCards([]);
      say(ERROR_TEXT);
    }
    touch();
  };

  const callSeller = async () => {
    unlockSpeech(); // dentro del toque: iPhone solo deja hablar si la sintesis arranco con un toque
    touch();
    try {
      const id = convId.current ?? (await newConversation());
      await fetch(`/api/proxy/totem/conversations/${id}/call-seller`, { method: 'POST' });
    } catch { /* igual se muestra el aviso */ }
    setSellerCalled(true);
    say('¡Listo! Ya le aviso a un vendedor. Viene en camino.');
  };

  if (!supported) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-8 text-center text-3xl font-semibold">
        Esta pantalla necesita Google Chrome para escuchar. Ábrela en Chrome.
      </div>
    );
  }

  const live = state === 'listening' ? interim : heard;

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[1100px] flex-col items-center px-[4vw] pt-[3vh] pb-[3vh]">
      {attract && playlist && <AttractLoop playlist={playlist} onExit={exitAttract} />}
      {/* Mantener presionada la etiqueta 2 s abre el selector de voz (para el encargado, no para el cliente). */}
      <span
        onPointerDown={() => { voiceHold.current = setTimeout(() => setVoicePanel(true), 2000); }}
        onPointerUp={() => clearTimeout(voiceHold.current)}
        onPointerLeave={() => clearTimeout(voiceHold.current)}
        className="mb-1 rounded-full bg-emerald-500/15 px-4 py-1 text-sm font-bold uppercase tracking-[0.25em] text-emerald-300 ring-1 ring-emerald-400/30"
      >
        {tenant?.brandName ? `Clover · ${tenant.brandName}` : 'Clover · Asistente virtual'}
      </span>

      {voicePanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setVoicePanel(false)}>
          <div className="max-h-[80dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 text-slate-900" onClick={(e) => e.stopPropagation()}>
            <p className="text-2xl font-extrabold">Voz de Clover</p>
            <p className="mb-3 text-sm text-slate-500">
              Toca una voz para escucharla. Se guarda en este equipo.
            </p>
            {aiEnabled && aiVoices.length > 0 && (
              <div className="mb-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">Voces naturales (Google IA)</p>
                {aiVoices.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setVoiceURI(`ai:${v.id}`);
                      previewAiVoice(v.id, '¡Hola! Soy Clover. El cemento gris de 21 kilos está en 10.80$ bcv. ¿Te ayudo con algo más?');
                    }}
                    className={`mb-2 flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
                      activeAiVoice === v.id ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'}`}
                  >
                    <div>
                      <p className="font-bold leading-tight">{v.name}</p>
                      <p className="text-xs text-slate-500">{v.description}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">IA</span>
                  </button>
                ))}
              </div>
            )}
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Voces del navegador (respaldo)</p>
            {voices.length === 0 && <p className="text-slate-500">Este navegador no trae voces en español.</p>}
            {voices.map((v) => (
              <button
                key={v.voiceURI}
                onClick={() => { setVoiceURI(v.voiceURI); speakWith(v, '¡Hola! Soy Clover. El cemento gris de 21 kilos está en 10.80$ bcv. ¿Te ayudo con algo más?'); }}
                className={`mb-2 flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
                  !activeAiVoice && voice?.voiceURI === v.voiceURI ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'}`}
              >
                <span className="font-semibold leading-tight">{v.name}</span>
                <span className="shrink-0 text-sm text-slate-500">{v.lang}</span>
              </button>
            ))}
            <div className="mt-3 flex gap-2">
              <button onClick={() => setVoiceURI(null)} className="flex-1 rounded-2xl border-2 border-slate-200 px-4 py-3 font-bold">Automática</button>
              <button onClick={() => setVoicePanel(false)} className="flex-1 rounded-2xl bg-emerald-600 px-4 py-3 font-bold text-white">Listo</button>
            </div>
          </div>
        </div>
      )}

      <CloverAvatar state={state} compact={cards.length > 0} />

      {/* Globo de dialogo: lo que dice Clover */}
      <div className="relative -mt-4 w-full rounded-[28px] bg-white px-6 py-5 text-center text-slate-900 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)]">
        <span className="absolute -top-3 left-1/2 h-6 w-6 -translate-x-1/2 rotate-45 rounded-sm bg-white" />
        <p className="relative text-[clamp(1.35rem,3.8vw,3rem)] font-semibold leading-snug">{answer}</p>
        {sellerCalled && (
          <p className="relative mt-2 text-lg font-bold text-emerald-700">
            {sellerName ? `${sellerName} va para allá.` : 'Un vendedor viene en camino.'}
          </p>
        )}
      </div>

      {live && (
        <p className="mt-3 max-w-full truncate rounded-full bg-white/10 px-4 py-1.5 text-[clamp(1.125rem,2.4vw,2rem)] text-sky-100">
          <span className="font-bold text-sky-300">{state === 'listening' ? 'Escuchando: ' : 'Tú: '}</span>
          “{live}”
        </p>
      )}

      <ProductCarousel
        cards={cards}
        allowOrdering={allowOrdering}
        exchangeRate={exchangeRate}
        cartQuantities={cartQuantities}
        onAddToCart={handleAddToCart}
        onInteract={handleCarouselInteract}
        onModalChange={handleProductModalChange}
      />

      {addedNotice ? (
        <div className="mt-3 rounded-full bg-emerald-500/20 px-5 py-2 text-[clamp(0.95rem,2vw,1.35rem)] font-bold text-emerald-200 ring-1 ring-emerald-400/40 animate-[card-in_.2s_ease-out_both]">
          ✓ {addedNotice}
        </div>
      ) : null}

      {scanNotice ? (
        <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-amber-500/20 px-5 py-3 text-center text-[clamp(1rem,2.2vw,1.5rem)] font-bold text-amber-100 ring-1 ring-amber-400/50 animate-[card-in_.2s_ease-out_both]">
          <ScanBarcode className="h-6 w-6 shrink-0 text-amber-300" />
          <span>{scanNotice}</span>
        </div>
      ) : null}

      <div className="mt-auto flex w-full flex-col items-center gap-4 pt-5">
        {allowOrdering && cart.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              unlockSpeech();
              lastActivity.current = Date.now();
              touch();
              setOrderOpen(true);
            }}
            className="flex w-full items-center justify-between gap-4 rounded-3xl border-2 border-emerald-300/60 bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 text-left text-white shadow-[0_18px_40px_-14px_rgba(16,185,129,0.65)] transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <ShoppingBag className="h-7 w-7" />
              </span>
              <div>
                <p className="text-[clamp(1.1rem,2.4vw,1.65rem)] font-extrabold leading-tight">
                  Ver mi pedido ({cartSummary.units} {cartSummary.units === 1 ? 'artículo' : 'artículos'})
                </p>
                <p className="text-[clamp(0.9rem,1.8vw,1.25rem)] font-semibold text-emerald-100 tabular-nums">
                  ${cartSummary.usd.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BCV
                  {cartSummary.bs > 0
                    ? ` · Bs. ${cartSummary.bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : ''}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-2xl bg-white px-4 py-2.5 text-[clamp(1rem,2vw,1.35rem)] font-extrabold text-emerald-800 shadow">
              Enviar a caja →
            </span>
          </button>
        ) : null}
        {/* Boton principal con borde de cinta de seguridad (amarillo/negro), como el chaleco de Clover */}
        <div className="w-full rounded-full p-[6px]" style={{ background: 'repeating-linear-gradient(-45deg,#facc15 0 14px,#111827 14px 28px)' }}>
          <button
            onPointerDown={onPressStart}
            onPointerUp={onPressEnd}
            onPointerCancel={onPressEnd}
            onContextMenu={(e) => e.preventDefault()}
            style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
            disabled={state === 'thinking'}
            className={`flex h-[clamp(7rem,9dvh,11rem)] w-full touch-none select-none items-center justify-center gap-4 rounded-full text-[clamp(1.4rem,4vw,3.2rem)] font-extrabold shadow-xl transition-all duration-150 ${
              state === 'listening'
                ? 'scale-[0.97] bg-emerald-400 text-emerald-950'
                : state === 'thinking'
                  ? 'bg-emerald-800 text-white/70'
                  : 'bg-emerald-600 text-white active:scale-[0.97]'}`}
          >
            <Mic className={`h-[clamp(2.75rem,4vw,4.5rem)] w-[clamp(2.75rem,4vw,4.5rem)] ${state === 'listening' ? 'animate-pulse' : ''}`} />
            {state === 'listening' ? 'Te escucho… suelta al terminar'
              : state === 'thinking' ? 'Buscando…'
              : 'Mantén presionado para hablar'}
          </button>
        </div>
        <button
          onClick={callSeller}
          className="flex items-center gap-2 rounded-full border-2 border-white/25 px-[3vw] py-[1.2dvh] text-[clamp(1.25rem,2.6vw,2.2rem)] font-bold text-white/90 transition active:scale-95 active:bg-white/10"
        >
          <UserRound className="h-6 w-6" /> Llamar a un vendedor
        </button>
      </div>

      {/* Overlay breve mientras consulta el código escaneado */}
      {scanning ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040d21]/75 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-white px-10 py-8 text-slate-900 shadow-2xl">
            <Loader2 className="h-12 w-12 animate-spin text-emerald-600" />
            <p className="text-[clamp(1.25rem,3vw,2rem)] font-extrabold">Buscando producto…</p>
          </div>
        </div>
      ) : null}

      {/* Modal del artículo recién escaneado (cierra solo a los 45 s de inactividad) */}
      <TotemProductModal
        card={scannedCard}
        scanned
        allowOrdering={allowOrdering}
        exchangeRate={exchangeRate}
        cartQuantities={cartQuantities}
        autoCloseMs={45_000}
        onAddToCart={handleAddToCart}
        onClose={() => {
          setScannedCard(null);
          lastActivity.current = Date.now();
          touch();
        }}
        onInteract={handleCarouselInteract}
      />

      <TotemOrderSheet
        open={orderOpen}
        items={cart}
        exchangeRate={exchangeRate}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClose={() => {
          setOrderOpen(false);
          lastActivity.current = Date.now();
          touch();
        }}
        onOrderCreated={handleOrderCreated}
        onFinishAndReset={reset}
        onInteract={handleCarouselInteract}
      />

      <style>{`@keyframes card-in { from { opacity: 0; transform: translateY(14px) scale(.97) } to { opacity: 1; transform: none } }`}</style>
    </main>
  );
}
