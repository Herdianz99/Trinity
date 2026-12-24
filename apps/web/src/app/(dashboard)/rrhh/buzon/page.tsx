'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  Inbox,
  Plus,
  Search,
  Send,
  Loader2,
  CheckCircle2,
  Clock,
  MessageSquare,
  Building2,
  Briefcase,
  Phone,
  ArrowLeft,
  X,
  Lock,
  RefreshCw,
} from 'lucide-react';

type HrCategory = 'SUGERENCIA' | 'CONSULTA' | 'REPORTE' | 'OTRO';
type HrStatus = 'OPEN' | 'IN_REVIEW' | 'CLOSED';

interface AdminSummary {
  total: number;
  unreadThreads: number;
  open: number;
  inReview: number;
  closed: number;
}

interface AdminThreadRow {
  id: string;
  code: string;
  category: HrCategory;
  subject: string;
  status: HrStatus;
  lastMessageAt: string;
  hrUnreadCount: number;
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
  employee: {
    id: string;
    code: string | null;
    name: string;
    departmentName: string | null;
    positionName: string | null;
  };
}

interface AdminThreadDetail {
  id: string;
  code: string;
  category: HrCategory;
  subject: string;
  status: HrStatus;
  lastMessageAt: string;
  hrUnreadCount: number;
  employeeUnreadCount: number;
  closedAt: string | null;
  closedByName: string | null;
  createdAt: string;
  employee: {
    id: string;
    code: string | null;
    name: string;
    phone: string | null;
    departmentName: string | null;
    positionName: string | null;
  };
  messages: {
    id: string;
    senderType: 'EMPLOYEE' | 'HR';
    senderName: string;
    body: string;
    createdAt: string;
  }[];
}

interface EmployeeOption {
  id: string;
  code: string | null;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  positionName: string | null;
  hasPortalUser: boolean;
}

const CATEGORY_META: Record<HrCategory, { label: string; cls: string }> = {
  SUGERENCIA: { label: 'Sugerencia', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  CONSULTA: { label: 'Consulta', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  REPORTE: { label: 'Situación laboral', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  OTRO: { label: 'Otro', cls: 'bg-slate-600/25 text-slate-300 border-slate-500/30' },
};

const STATUS_META: Record<HrStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Abierto', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  IN_REVIEW: { label: 'En revisión', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  CLOSED: { label: 'Resuelto', cls: 'bg-slate-700/60 text-slate-400 border-slate-600/50' },
};

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function HrConfidentialInboxPage() {
  const [summary, setSummary] = useState<AdminSummary>({
    total: 0,
    unreadThreads: 0,
    open: 0,
    inReview: 0,
    closed: 0,
  });
  const [departments, setDepartments] = useState<{ id: string; name: string; count: number }[]>([]);
  const [threads, setThreads] = useState<AdminThreadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filtros
  const [statusFilter, setStatusFilter] = useState<'ALL' | HrStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | HrCategory>('ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  // Conversación seleccionada
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminThreadDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Modal nuevo mensaje a empleado
  const [showNew, setShowNew] = useState(false);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [targetEmployeeId, setTargetEmployeeId] = useState('');
  const [newCategory, setNewCategory] = useState<HrCategory>('CONSULTA');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.title = 'Buzón RRHH | Trinity ERP';
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadThreads = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (statusFilter !== 'ALL') params.set('status', statusFilter);
        if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
        if (departmentId) params.set('departmentId', departmentId);
        if (unreadOnly) params.set('unreadOnly', 'true');
        if (search) params.set('search', search);
        const res = await fetch(`/api/proxy/hr-inbox/admin/threads?${params.toString()}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message || 'No se pudo cargar el buzón confidencial');
        }
        const data = await res.json();
        setSummary(data.summary);
        setDepartments(data.departments || []);
        setThreads(data.data || []);
      } catch (e: any) {
        setError(e?.message || 'Error al cargar el buzón');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [statusFilter, categoryFilter, departmentId, unreadOnly, search],
  );

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const openThread = useCallback(async (id: string) => {
    setSelectedId(id);
    setLoadingDetail(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/hr-inbox/admin/threads/${id}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'No se pudo abrir la conversación');
      }
      const data: AdminThreadDetail = await res.json();
      setDetail(data);
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, hrUnreadCount: 0 } : t)));
      setSummary((prev) => {
        const wasUnread = threads.find((t) => t.id === id)?.hrUnreadCount ?? 0;
        if (wasUnread > 0 && prev.unreadThreads > 0) {
          return { ...prev, unreadThreads: prev.unreadThreads - 1 };
        }
        return prev;
      });
      window.dispatchEvent(new Event('trinity-hr-inbox-changed'));
    } catch (e: any) {
      setError(e?.message || 'Error al abrir la conversación');
    } finally {
      setLoadingDetail(false);
    }
  }, [threads]);

  useEffect(() => {
    if (detail?.messages?.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [detail?.messages?.length]);

  async function openNewModal() {
    setFormError('');
    setShowNew(true);
    if (employees.length === 0) {
      try {
        const res = await fetch('/api/proxy/hr-inbox/admin/employees');
        if (res.ok) setEmployees(await res.json());
      } catch {}
    }
  }

  const filteredEmployees = useMemo(() => {
    const q = norm(empSearch.trim());
    if (!q) return employees;
    return employees.filter(
      (e) =>
        norm(e.name).includes(q) ||
        norm(e.code || '').includes(q) ||
        norm(e.departmentName || '').includes(q),
    );
  }, [employees, empSearch]);

  async function handleCreateByHr(e: React.FormEvent) {
    e.preventDefault();
    if (!targetEmployeeId || !newSubject.trim() || !newBody.trim()) {
      setFormError('Selecciona un empleado y completa el asunto y mensaje.');
      return;
    }
    setCreating(true);
    setFormError('');
    try {
      const res = await fetch('/api/proxy/hr-inbox/admin/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: targetEmployeeId,
          category: newCategory,
          subject: newSubject.trim(),
          body: newBody.trim(),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(d.message) ? d.message[0] : d.message || 'Error al enviar mensaje');
      }
      const created = await res.json();
      setShowNew(false);
      setTargetEmployeeId('');
      setEmpSearch('');
      setNewCategory('CONSULTA');
      setNewSubject('');
      setNewBody('');
      await loadThreads(true);
      await openThread(created.id);
    } catch (e: any) {
      setFormError(e?.message || 'Error al enviar mensaje');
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
      const res = await fetch(`/api/proxy/hr-inbox/admin/threads/${detail.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: replyText.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(d.message) ? d.message[0] : d.message || 'No se pudo enviar la respuesta');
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
                  senderType: 'HR',
                  senderName: msg.senderName,
                  body: msg.body,
                  createdAt: msg.createdAt,
                },
              ],
            }
          : prev,
      );
      setReplyText('');
      await loadThreads(true);
      window.dispatchEvent(new Event('trinity-hr-inbox-changed'));
    } catch (e: any) {
      setError(e?.message || 'Error al enviar respuesta');
    } finally {
      setSendingReply(false);
    }
  }

  async function handleStatusChange(nextStatus: HrStatus) {
    if (!detail || updatingStatus || detail.status === nextStatus) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/proxy/hr-inbox/admin/threads/${detail.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'No se pudo actualizar estado');
      setDetail((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      await loadThreads(true);
    } catch (e: any) {
      setError(e?.message || 'Error al cambiar estado');
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
            <ShieldCheck size={22} className="text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              Buzón Confidencial RRHH
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                <Lock size={10} /> Solo RRHH / Admin
              </span>
            </h1>
            <p className="text-sm text-slate-400">
              Canal directo y privado con los empleados (oculto para supervisores)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadThreads()}
            disabled={loading}
            className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
            title="Actualizar bandeja"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="btn-primary inline-flex items-center gap-1.5 text-sm"
          >
            <Plus size={16} /> Nuevo mensaje a empleado
          </button>
        </div>
      </div>

      {/* KPIs clicables */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setUnreadOnly((v) => !v);
            setStatusFilter('ALL');
          }}
          className={`text-left rounded-xl p-4 border transition-colors ${
            unreadOnly
              ? 'bg-rose-500/15 border-rose-500/50'
              : 'bg-slate-900 border-slate-800 hover:border-rose-500/40'
          }`}
        >
          <p className="text-xs text-rose-400 font-medium">Sin leer</p>
          <p className="text-2xl font-bold text-rose-300 tabular-nums mt-0.5">{summary.unreadThreads}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setUnreadOnly(false);
            setStatusFilter(statusFilter === 'OPEN' ? 'ALL' : 'OPEN');
          }}
          className={`text-left rounded-xl p-4 border transition-colors ${
            statusFilter === 'OPEN'
              ? 'bg-emerald-500/15 border-emerald-500/50'
              : 'bg-slate-900 border-slate-800 hover:border-emerald-500/40'
          }`}
        >
          <p className="text-xs text-emerald-400 font-medium">Abiertos</p>
          <p className="text-2xl font-bold text-slate-100 tabular-nums mt-0.5">{summary.open}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setUnreadOnly(false);
            setStatusFilter(statusFilter === 'IN_REVIEW' ? 'ALL' : 'IN_REVIEW');
          }}
          className={`text-left rounded-xl p-4 border transition-colors ${
            statusFilter === 'IN_REVIEW'
              ? 'bg-sky-500/15 border-sky-500/50'
              : 'bg-slate-900 border-slate-800 hover:border-sky-500/40'
          }`}
        >
          <p className="text-xs text-sky-400 font-medium">En revisión</p>
          <p className="text-2xl font-bold text-slate-100 tabular-nums mt-0.5">{summary.inReview}</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setUnreadOnly(false);
            setStatusFilter(statusFilter === 'CLOSED' ? 'ALL' : 'CLOSED');
          }}
          className={`text-left rounded-xl p-4 border transition-colors ${
            statusFilter === 'CLOSED'
              ? 'bg-slate-700/50 border-slate-500/60'
              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
          }`}
        >
          <p className="text-xs text-slate-400 font-medium">Resueltos</p>
          <p className="text-2xl font-bold text-slate-300 tabular-nums mt-0.5">{summary.closed}</p>
        </button>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-lg bg-red-500/15 border border-red-500/25 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Layout maestro-detalle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
        {/* Panel izquierdo: lista de hilos */}
        <div
          className={`lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl flex flex-col overflow-hidden ${
            selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Filtros */}
          <div className="p-3 border-b border-slate-800 space-y-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar empleado, asunto o BZN-…"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | HrCategory)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="ALL">Todas las categorías</option>
                <option value="SUGERENCIA">Sugerencia</option>
                <option value="CONSULTA">Consulta</option>
                <option value="REPORTE">Situación laboral</option>
                <option value="OTRO">Otro</option>
              </select>

              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="">Todos los deptos.</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.count})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lista */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 max-h-[600px]">
            {loading ? (
              <div className="py-16 text-center text-slate-500">
                <Loader2 className="animate-spin mx-auto" />
              </div>
            ) : threads.length === 0 ? (
              <div className="py-16 px-4 text-center text-slate-500">
                <Inbox size={28} className="mx-auto mb-2 opacity-40" />
                <p className="text-sm text-slate-300">No hay conversaciones con estos filtros</p>
              </div>
            ) : (
              threads.map((t) => {
                const active = selectedId === t.id;
                const unread = t.hrUnreadCount > 0;
                const cat = CATEGORY_META[t.category];
                const st = STATUS_META[t.status];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openThread(t.id)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      active
                        ? 'bg-emerald-500/15 border-l-2 border-l-emerald-400'
                        : unread
                          ? 'bg-rose-500/5 hover:bg-slate-800/70'
                          : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {unread && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                          <span className="text-sm font-semibold text-white truncate">
                            {t.employee.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {t.employee.departmentName || 'Sin depto.'}
                          {t.employee.positionName ? ` · ${t.employee.positionName}` : ''}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">
                        {fmtDateTime(t.lastMessageAt)}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-slate-200 mt-1.5 truncate">{t.subject}</p>
                    {t.lastMessage && (
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        {t.lastMessage.senderType === 'HR' ? 'RRHH: ' : ''}
                        {t.lastMessage.body}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-slate-500">{t.code}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${cat.cls}`}>
                          {cat.label}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500">
                        {unread && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-bold">
                            {t.hrUnreadCount}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5">
                          <MessageSquare size={10} /> {t.messageCount}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Panel derecho: conversación */}
        <div
          className={`lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl flex flex-col overflow-hidden ${
            selectedId ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center">
              <ShieldCheck size={36} className="mb-3 opacity-30 text-emerald-400" />
              <p className="text-sm font-medium text-slate-300">Selecciona una conversación</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Aquí puedes leer los mensajes confidenciales de los empleados, responderles directamente y llevar el control de cada caso.
              </p>
            </div>
          ) : loadingDetail ? (
            <div className="flex-1 flex items-center justify-center text-slate-500">
              <Loader2 className="animate-spin" />
            </div>
          ) : detail ? (
            <>
              {/* Cabecera del hilo + ficha del empleado + selector de estado */}
              <div className="p-4 border-b border-slate-800 bg-slate-900/90 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(null);
                        setDetail(null);
                      }}
                      className="lg:hidden p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0 mt-0.5"
                    >
                      <ArrowLeft size={15} />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs text-slate-500">{detail.code}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${CATEGORY_META[detail.category].cls}`}>
                          {CATEGORY_META[detail.category].label}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-white mt-0.5 break-words">
                        {detail.subject}
                      </h2>
                    </div>
                  </div>

                  {/* Cambio rápido de estado */}
                  <div className="flex items-center gap-1 shrink-0 bg-slate-800 p-1 rounded-lg border border-slate-700">
                    {(['OPEN', 'IN_REVIEW', 'CLOSED'] as HrStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange(st)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          detail.status === st
                            ? st === 'CLOSED'
                              ? 'bg-slate-600 text-white'
                              : st === 'IN_REVIEW'
                                ? 'bg-sky-600 text-white'
                                : 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ficha resumida del empleado */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 bg-slate-800/60 border border-slate-700/50 rounded-lg px-3 py-2">
                  <span className="font-semibold text-white">
                    {detail.employee.name}
                    {detail.employee.code ? ` (${detail.employee.code})` : ''}
                  </span>
                  {detail.employee.departmentName && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Building2 size={12} className="text-emerald-400" /> {detail.employee.departmentName}
                    </span>
                  )}
                  {detail.employee.positionName && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Briefcase size={12} className="text-emerald-400" /> {detail.employee.positionName}
                    </span>
                  )}
                  {detail.employee.phone && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Phone size={12} className="text-emerald-400" /> {detail.employee.phone}
                    </span>
                  )}
                </div>
              </div>

              {/* Mensajes */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px]">
                {detail.messages.map((m) => {
                  const isHr = m.senderType === 'HR';
                  return (
                    <div key={m.id} className={`flex ${isHr ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 border ${
                          isHr
                            ? 'bg-sky-600/20 border-sky-500/35 text-slate-100 rounded-br-sm'
                            : 'bg-slate-800 border-slate-700 text-slate-100 rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <span className={`text-[11px] font-semibold ${isHr ? 'text-sky-300' : 'text-emerald-300'}`}>
                            {isHr ? `${m.senderName} (RRHH)` : m.senderName}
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

              {/* Caja de respuesta */}
              <form onSubmit={handleSendReply} className="p-3 border-t border-slate-800 bg-slate-900/80">
                {detail.status === 'CLOSED' && detail.closedAt && (
                  <p className="text-[11px] text-slate-400 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 size={12} className="text-emerald-400" />
                    Marcado como resuelto el {fmtDateTime(detail.closedAt)}
                    {detail.closedByName ? ` por ${detail.closedByName}` : ''}. Responder reabrirá el hilo en revisión.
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
                    placeholder={`Responder a ${detail.employee.name}… (Ctrl+Enter para enviar)`}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/50 resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="btn-primary !px-4 !py-2.5 inline-flex items-center gap-1.5 text-sm disabled:opacity-40 shrink-0"
                  >
                    {sendingReply ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                    Responder
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </div>
      </div>

      {/* Modal nuevo mensaje a empleado */}
      {showNew && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[1px] p-4"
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
                  Iniciar conversación confidencial
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  El empleado recibirá una alerta en su campanita de Mi Perfil.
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

            <form onSubmit={handleCreateByHr} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Empleado</label>
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Filtrar por nombre, código o departamento…"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 mb-1.5"
                />
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-700 bg-slate-950/60 divide-y divide-slate-800/60">
                  {filteredEmployees.length === 0 ? (
                    <p className="p-3 text-xs text-slate-500 text-center">Sin coincidencias</p>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const active = targetEmployeeId === emp.id;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => setTargetEmployeeId(emp.id)}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                            active ? 'bg-emerald-500/20 text-white' : 'text-slate-300 hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-medium block truncate">{emp.name}</span>
                            <span className="text-[10px] text-slate-500">
                              {emp.departmentName || 'Sin depto.'}
                              {emp.positionName ? ` · ${emp.positionName}` : ''}
                            </span>
                          </div>
                          {!emp.hasPortalUser && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                              Sin usuario
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Categoría</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as HrCategory)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
                >
                  <option value="CONSULTA">Consulta</option>
                  <option value="SUGERENCIA">Sugerencia</option>
                  <option value="REPORTE">Situación laboral</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Asunto</label>
                <input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  maxLength={160}
                  placeholder="Ej. Seguimiento de solicitud / Conversación privada"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Mensaje</label>
                <textarea
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  maxLength={4000}
                  rows={4}
                  placeholder="Escribe el mensaje para el empleado…"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
                />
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
                  disabled={creating || !targetEmployeeId || !newSubject.trim() || !newBody.trim()}
                  className="flex-1 btn-primary inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {creating ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  Enviar mensaje
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
