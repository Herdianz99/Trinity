'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck,
  Plus,
  Send,
  ArrowLeft,
  Loader2,
  MessageSquare,
  CheckCircle2,
  Clock,
  Inbox,
  X,
  Lock,
} from 'lucide-react';

type HrCategory = 'SUGERENCIA' | 'CONSULTA' | 'REPORTE' | 'OTRO';
type HrStatus = 'OPEN' | 'IN_REVIEW' | 'CLOSED';

interface ThreadSummary {
  id: string;
  code: string;
  category: HrCategory;
  subject: string;
  status: HrStatus;
  lastMessageAt: string;
  employeeUnreadCount: number;
  closedAt: string | null;
  createdAt: string;
  messageCount: number;
  lastMessage: {
    id: string;
    senderType: 'EMPLOYEE' | 'HR';
    body: string;
    createdAt: string;
  } | null;
}

interface ThreadMessage {
  id: string;
  senderType: 'EMPLOYEE' | 'HR';
  senderName: string;
  body: string;
  createdAt: string;
}

interface ThreadDetail {
  id: string;
  code: string;
  category: HrCategory;
  subject: string;
  status: HrStatus;
  lastMessageAt: string;
  employeeUnreadCount: number;
  closedAt: string | null;
  createdAt: string;
  messages: ThreadMessage[];
}

const CATEGORY_META: Record<HrCategory, { label: string; cls: string; desc: string }> = {
  SUGERENCIA: {
    label: 'Sugerencia',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    desc: 'Ideas para mejorar el trabajo o el ambiente',
  },
  CONSULTA: {
    label: 'Consulta',
    cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    desc: 'Dudas de nómina, permisos, vacaciones o pagos',
  },
  REPORTE: {
    label: 'Situación laboral',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    desc: 'Reportar una inconformidad o situación delicada',
  },
  OTRO: {
    label: 'Otro',
    cls: 'bg-slate-600/25 text-slate-300 border-slate-500/30',
    desc: 'Cualquier otro asunto para RRHH',
  },
};

const STATUS_META: Record<HrStatus, { label: string; cls: string }> = {
  OPEN: {
    label: 'Abierto',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  IN_REVIEW: {
    label: 'En revisión',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  CLOSED: {
    label: 'Resuelto',
    cls: 'bg-slate-700/60 text-slate-400 border-slate-600/50',
  },
};

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HrInboxTab({ onUnreadChanged }: { onUnreadChanged?: () => void }) {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Hilo abierto
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Respuesta dentro del hilo
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Modal nuevo mensaje
  const [showNew, setShowNew] = useState(false);
  const [newCategory, setNewCategory] = useState<HrCategory>('SUGERENCIA');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/proxy/hr-inbox/me/threads');
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'No se pudo cargar el buzón');
      setThreads(await res.json());
    } catch (e: any) {
      setError(e?.message || 'Error al cargar el buzón');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const openThread = useCallback(
    async (id: string) => {
      setSelectedId(id);
      setLoadingDetail(true);
      setError('');
      try {
        const res = await fetch(`/api/proxy/hr-inbox/me/threads/${id}`);
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'No se pudo abrir la conversación');
        const data: ThreadDetail = await res.json();
        setDetail(data);
        setThreads((prev) =>
          prev.map((t) => (t.id === id ? { ...t, employeeUnreadCount: 0 } : t)),
        );
        onUnreadChanged?.();
        window.dispatchEvent(new Event('trinity-mi-perfil-changed'));
      } catch (e: any) {
        setError(e?.message || 'Error al abrir la conversación');
      } finally {
        setLoadingDetail(false);
      }
    },
    [onUnreadChanged],
  );

  useEffect(() => {
    if (detail?.messages?.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [detail?.messages?.length]);

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubject.trim() || !newBody.trim()) {
      setFormError('Completa el asunto y tu mensaje.');
      return;
    }
    setCreating(true);
    setFormError('');
    try {
      const res = await fetch('/api/proxy/hr-inbox/me/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newCategory,
          subject: newSubject.trim(),
          body: newBody.trim(),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(d.message) ? d.message[0] : d.message || 'No se pudo enviar el mensaje');
      }
      const created = await res.json();
      setShowNew(false);
      setNewCategory('SUGERENCIA');
      setNewSubject('');
      setNewBody('');
      await loadThreads(true);
      await openThread(created.id);
    } catch (e: any) {
      setFormError(e?.message || 'Error al enviar el mensaje');
    } finally {
      setCreating(false);
    }
  }

  async function handleSendReply(e?: React.FormEvent) {
    e?.preventDefault();
    if (!detail || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/hr-inbox/me/threads/${detail.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: replyText.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(d.message) ? d.message[0] : d.message || 'No se pudo enviar tu respuesta');
      }
      const msg = await res.json();
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              status: msg.threadStatus ?? prev.status,
              lastMessageAt: msg.createdAt,
              messages: [
                ...prev.messages,
                {
                  id: msg.id,
                  senderType: 'EMPLOYEE',
                  senderName: 'Tú',
                  body: msg.body,
                  createdAt: msg.createdAt,
                },
              ],
            }
          : prev,
      );
      setReplyText('');
      await loadThreads(true);
    } catch (e: any) {
      setError(e?.message || 'Error al enviar respuesta');
    } finally {
      setSendingReply(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Banner de confidencialidad */}
      <div className="rounded-xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-slate-900/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0 mt-0.5">
            <ShieldCheck size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-200 flex items-center gap-1.5">
              Línea confidencial con Recursos Humanos
              <Lock size={12} className="text-emerald-400" />
            </p>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Tus mensajes llegan directamente a <strong className="text-slate-300">Recursos Humanos y Dirección</strong>.
              No son visibles para supervisores ni otros compañeros.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setShowNew(true);
          }}
          className="btn-primary !px-3.5 !py-2 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <Plus size={15} /> Nuevo mensaje a RRHH
        </button>
      </div>

      {error && (
        <div className="px-3.5 py-2 rounded-lg bg-red-500/15 border border-red-500/25 text-red-300 text-xs">
          {error}
        </div>
      )}

      {/* Vista de conversación abierta */}
      {selectedId ? (
        <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
                title="Volver a mis mensajes"
              >
                <ArrowLeft size={15} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {detail && (
                    <span className="font-mono text-[11px] text-slate-500">{detail.code}</span>
                  )}
                  <h3 className="text-sm font-semibold text-white truncate">
                    {detail?.subject || 'Cargando…'}
                  </h3>
                </div>
                {detail && (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${CATEGORY_META[detail.category].cls}`}>
                      {CATEGORY_META[detail.category].label}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${STATUS_META[detail.status].cls}`}>
                      {STATUS_META[detail.status].label}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {loadingDetail ? (
            <div className="py-12 text-center text-slate-500">
              <Loader2 className="animate-spin mx-auto" />
            </div>
          ) : detail ? (
            <>
              <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
                {detail.messages.map((m) => {
                  const isMine = m.senderType === 'EMPLOYEE';
                  return (
                    <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 border ${
                          isMine
                            ? 'bg-emerald-600/20 border-emerald-500/30 text-slate-100 rounded-br-sm'
                            : 'bg-slate-800/90 border-slate-700 text-slate-100 rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <span className={`text-[11px] font-semibold ${isMine ? 'text-emerald-300' : 'text-sky-300'}`}>
                            {isMine ? 'Tú' : 'Recursos Humanos'}
                          </span>
                          <span className="text-[10px] text-slate-500">{fmtDateTime(m.createdAt)}</span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSendReply} className="p-3 border-t border-slate-800 bg-slate-900/70">
                {detail.status === 'CLOSED' && (
                  <p className="text-[11px] text-slate-400 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 size={12} className="text-emerald-400" />
                    Este caso fue marcado como resuelto. Si envías otro mensaje, se reabrirá automáticamente para RRHH.
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        handleSendReply();
                      }
                    }}
                    rows={2}
                    placeholder="Escribe una respuesta para Recursos Humanos… (Ctrl+Enter para enviar)"
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50 resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="btn-primary !px-3.5 !py-2.5 inline-flex items-center gap-1.5 text-sm disabled:opacity-40 shrink-0"
                  >
                    {sendingReply ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                    Enviar
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>
      ) : loading ? (
        <div className="py-10 text-center text-slate-500">
          <Loader2 className="animate-spin mx-auto" />
        </div>
      ) : threads.length === 0 ? (
        <div className="py-10 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl">
          <Inbox size={26} className="mx-auto mb-2 opacity-40" />
          <p className="text-sm text-slate-300 font-medium">Aún no has enviado mensajes a RRHH</p>
          <p className="text-xs text-slate-500 mt-1">
            Usa el botón &quot;Nuevo mensaje a RRHH&quot; cuando quieras compartir una sugerencia, consulta o situación confidencial.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {threads.map((t) => {
            const cat = CATEGORY_META[t.category];
            const st = STATUS_META[t.status];
            const hasUnread = t.employeeUnreadCount > 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openThread(t.id)}
                className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                  hasUnread
                    ? 'bg-emerald-500/10 border-emerald-500/40 hover:bg-emerald-500/15'
                    : 'bg-slate-800/35 border-slate-700/50 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] text-slate-500">{t.code}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${cat.cls}`}>
                        {cat.label}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${st.cls}`}>
                        {st.label}
                      </span>
                      {hasUnread && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500 text-white font-semibold">
                          {t.employeeUnreadCount} nueva{t.employeeUnreadCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-100 mt-1 truncate">{t.subject}</p>
                    {t.lastMessage && (
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                        <span className="text-slate-500">
                          {t.lastMessage.senderType === 'HR' ? 'RRHH: ' : 'Tú: '}
                        </span>
                        {t.lastMessage.body}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1 justify-end">
                      <Clock size={11} /> {fmtDateTime(t.lastMessageAt)}
                    </div>
                    <div className="flex items-center gap-1 justify-end mt-1 text-slate-400">
                      <MessageSquare size={11} /> {t.messageCount}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal nuevo mensaje — montado en document.body vía portal para escapar de transform/overflow-hidden de Reveal */}
      {showNew &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4"
            onClick={() => setShowNew(false)}
          >
            <div
              className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck size={18} className="text-emerald-400" />
                    Nuevo mensaje confidencial a RRHH
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Solo Recursos Humanos y Dirección verán esta conversación.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateThread} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">Tipo de mensaje</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(CATEGORY_META) as HrCategory[]).map((key) => {
                      const active = newCategory === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setNewCategory(key)}
                          className={`text-left p-2.5 rounded-xl border transition-colors ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                              : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="text-xs font-semibold">{CATEGORY_META[key].label}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                            {CATEGORY_META[key].desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Asunto</label>
                  <input
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    maxLength={160}
                    placeholder="Ej. Sugerencia sobre horario / Consulta de recibo / Situación en piso"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Mensaje</label>
                  <textarea
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    maxLength={4000}
                    rows={5}
                    placeholder="Cuéntanos con confianza lo que necesites comunicar a Recursos Humanos…"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
                  />
                  <div className="text-[10px] text-slate-500 text-right mt-0.5">
                    {newBody.length} / 4000
                  </div>
                </div>

                {formError && (
                  <div className="px-3 py-2 rounded-lg bg-red-500/15 text-red-300 text-xs">
                    {formError}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowNew(false)}
                    className="flex-1 btn-secondary"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !newSubject.trim() || !newBody.trim()}
                    className="flex-1 btn-primary inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {creating ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                    Enviar a RRHH
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
