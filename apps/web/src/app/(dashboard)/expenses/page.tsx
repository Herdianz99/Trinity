'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Wallet,
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  DollarSign,
  Hash,
  X,
  FileText,
  FileDown,
  FileSpreadsheet,
  ChevronDown,
  Layers,
  PiggyBank,
  AlertTriangle,
  AlertOctagon,
  ArrowRight,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import DynamicKeyModal from '@/components/dynamic-key-modal';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import {
  currentLocalYearMonth,
  fmtPct,
  fmtUsd,
  formatYearMonthEs,
  MonthlyExpenseBudgetView,
  simulateExpenseImpactClient,
} from './budget/_components/types';

interface Expense {
  id: string;
  categoryId: string;
  category: { name: string };
  description: string;
  reference: string | null;
  amountUsd: number;
  amountBs: number;
  exchangeRate: number;
  date: string;
  notes: string | null;
  isCredit?: boolean;
  creditDays?: number | null;
  supplierId?: string | null;
  payable?: { id: string; number: string | null } | null;
  createdById: string;
  createdBy: { name: string };
  createdAt: string;
}

interface SupplierOption {
  id: string;
  isActive: boolean;
  name: string;
  rif: string | null;
  creditDays?: number;
}

interface ExpenseCategory {
  id: string;
  name: string;
}

interface Summary {
  totalUsd: number;
  totalBs: number;
  byCategory: { categoryName: string; totalUsd: number; totalBs: number; count: number }[];
  byMonth: { month: string; totalUsd: number; totalBs: number }[];
}

const CHART_COLORS = [
  '#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#6366f1',
];

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [budgetView, setBudgetView] = useState<MonthlyExpenseBudgetView | null>(null);
  const [modalBudgetView, setModalBudgetView] = useState<MonthlyExpenseBudgetView | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [categoryId, setCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [to, setTo] = useState(() => {
    const d = new Date();
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`;
  });

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'info' | 'payment'>('info');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formData, setFormData] = useState({
    categoryId: '',
    description: '',
    reference: '',
    amountUsd: '',
    amountBs: '',
    exchangeRate: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
    cashSessionId: '',
    methodId: '',
    isCredit: false,
    supplierId: '',
    creditDays: '30',
  });
  const [todayRate, setTodayRate] = useState<number>(0);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [processing, setProcessing] = useState(false);
  const [openSessions, setOpenSessions] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<{ id: string; name: string }[]>([]);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Permissions
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [userRole, setUserRole] = useState('');
  const [userId, setUserId] = useState('');

  useEffect(() => { document.title = 'Gastos | Trinity ERP'; }, []);

  useEffect(() => {
    fetch('/api/proxy/auth/me').then(r => r.json()).then(data => {
      setUserPermissions(data.permissions || []);
      setUserRole(data.role || '');
      setUserId(data.id || '');
    }).catch(() => {});
  }, []);

  const canManage = userPermissions.includes('*') || userPermissions.includes('MANAGE_EXPENSES');
  const isAdmin = userRole === 'ADMIN';

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('limit', '25');
      if (categoryId) params.set('categoryId', categoryId);
      if (search) params.set('search', search);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/proxy/expenses?${params}`);
      const data = await res.json();
      setExpenses(data.data || []);
      setTotal(data.total || 0);
    } catch {
      setMessage({ type: 'error', text: 'Error al cargar gastos' });
    } finally {
      setLoading(false);
    }
  }, [page, categoryId, search, from, to]);

  const budgetMonth = (to || from || '').slice(0, 7) || currentLocalYearMonth();

  const fetchBudget = useCallback(async () => {
    try {
      const res = await fetch(`/api/proxy/expenses/budget?month=${budgetMonth}`);
      if (res.ok) {
        const data: MonthlyExpenseBudgetView = await res.json();
        setBudgetView(data);
      }
    } catch {}
  }, [budgetMonth]);

  const fetchSummary = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/proxy/expenses/summary?${params}`);
      const data = await res.json();
      setSummary(data);
    } catch {}
  }, [from, to]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/proxy/expense-categories/active');
      const data = await res.json();
      setCategories(data);
    } catch {}
  }, []);

  const fetchRate = useCallback(async () => {
    try {
      const res = await fetch('/api/proxy/exchange-rate/today');
      const data = await res.json();
      setTodayRate(data?.rate || 0);
    } catch {}
  }, []);

  useEffect(() => {
    fetchCategories();
    fetchRate();
    fetch('/api/proxy/payment-methods/flat')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setPaymentMethods(data); })
      .catch(() => {});
    // Todos (activos e inactivos): el selector muestra solo activos + el del gasto en edicion.
    fetch('/api/proxy/suppliers')
      .then(r => r.json())
      .then(data => { const list = Array.isArray(data) ? data : data.data || []; setSuppliers(list); })
      .catch(() => {});
  }, [fetchCategories, fetchRate]);
  useEffect(() => { fetchExpenses(); fetchSummary(); fetchBudget(); }, [fetchExpenses, fetchSummary, fetchBudget]);

  // Si el modal tiene una fecha de otro mes distinto al del filtro, cargar el presupuesto de ese mes
  const formMonth = (formData.date || '').slice(0, 7);
  useEffect(() => {
    if (!modalOpen || !budgetView?.enabled || !formMonth) {
      setModalBudgetView(null);
      return;
    }
    if (formMonth === budgetView.budget.yearMonth) {
      setModalBudgetView(budgetView);
      return;
    }
    let cancelled = false;
    fetch(`/api/proxy/expenses/budget?month=${formMonth}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setModalBudgetView(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [modalOpen, budgetView, formMonth]);

  const modalBudgetImpact = useMemo(() => {
    const activeBudget = modalBudgetView || budgetView;
    if (!modalOpen || !activeBudget?.enabled) return null;
    const amt = parseFloat(formData.amountUsd);
    if (!formData.categoryId || !Number.isFinite(amt) || amt <= 0) return null;
    const prevSameMonth =
      editingExpense &&
      editingExpense.categoryId === formData.categoryId &&
      editingExpense.date.slice(0, 7) === activeBudget.budget.yearMonth
        ? editingExpense.amountUsd
        : 0;
    return simulateExpenseImpactClient(activeBudget.budget, formData.categoryId, amt, prevSameMonth);
  }, [modalOpen, modalBudgetView, budgetView, formData.categoryId, formData.amountUsd, editingExpense]);

  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [message]);

  function openCreateModal() {
    setEditingExpense(null);
    setModalTab('info');
    const today = new Date().toISOString().split('T')[0];
    setFormData({
      categoryId: categories[0]?.id || '',
      description: '',
      reference: '',
      amountUsd: '',
      amountBs: '',
      exchangeRate: todayRate ? String(todayRate) : '',
      date: today,
      notes: '',
      cashSessionId: '',
      methodId: '',
      isCredit: false,
      supplierId: '',
      creditDays: '30',
    });
    setModalOpen(true);
    fetchOpenSessions();
    fetchRateForDate(today);
  }

  function openEditModal(exp: Expense) {
    setEditingExpense(exp);
    setModalTab('info');
    setFormData({
      categoryId: exp.categoryId,
      description: exp.description,
      reference: exp.reference || '',
      amountUsd: exp.amountUsd.toString(),
      amountBs: exp.amountBs.toString(),
      exchangeRate: exp.exchangeRate ? String(exp.exchangeRate) : '',
      date: exp.date.split('T')[0],
      notes: exp.notes || '',
      cashSessionId: '',
      methodId: '',
      isCredit: !!exp.isCredit,
      supplierId: exp.supplierId || '',
      creditDays: exp.creditDays != null ? String(exp.creditDays) : '30',
    });
    setModalOpen(true);
  }

  // Trae la tasa guardada de una fecha y la precarga (editable). Si no hay, deja
  // la actual para que el usuario la escriba a mano.
  async function fetchRateForDate(date: string) {
    if (!date) return;
    try {
      const res = await fetch(`/api/proxy/exchange-rate/by-date?date=${date}`);
      const data = res.ok ? await res.json() : null;
      if (data?.rate) {
        setFormData(prev => {
          const usd = parseFloat(prev.amountUsd) || 0;
          return {
            ...prev,
            exchangeRate: String(data.rate),
            amountBs: usd ? (usd * data.rate).toFixed(2) : prev.amountBs,
          };
        });
      }
    } catch { /* ignore */ }
  }

  async function fetchOpenSessions() {
    try {
      const res = await fetch('/api/proxy/cash-sessions?status=OPEN');
      const data = await res.json();
      setOpenSessions(Array.isArray(data) ? data : []);
    } catch {
      setOpenSessions([]);
    }
  }

  function handleAmountUsdChange(val: string) {
    setFormData(prev => {
      const usd = parseFloat(val) || 0;
      const rate = parseFloat(prev.exchangeRate) || 0;
      return { ...prev, amountUsd: val, amountBs: rate ? (usd * rate).toFixed(2) : prev.amountBs };
    });
  }

  function handleAmountBsChange(val: string) {
    setFormData(prev => {
      const bs = parseFloat(val) || 0;
      const rate = parseFloat(prev.exchangeRate) || 0;
      return { ...prev, amountBs: val, amountUsd: rate ? (bs / rate).toFixed(2) : prev.amountUsd };
    });
  }

  // Al editar la tasa, re-derivar Bs desde el USD (ancla).
  function handleRateChange(val: string) {
    setFormData(prev => {
      const rate = parseFloat(val) || 0;
      const usd = parseFloat(prev.amountUsd) || 0;
      return { ...prev, exchangeRate: val, amountBs: rate && usd ? (usd * rate).toFixed(2) : prev.amountBs };
    });
  }

  function handleDateChange(val: string) {
    setFormData(prev => ({ ...prev, date: val }));
    // Al cambiar la fecha, traer la tasa guardada de ese dia (si existe).
    fetchRateForDate(val);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (formData.isCredit && !formData.supplierId) {
      setMessage({ type: 'error', text: 'Un gasto a credito requiere seleccionar el proveedor al que se le debe' });
      return;
    }
    setProcessing(true);
    try {
      const body: any = {
        categoryId: formData.categoryId,
        description: formData.description,
        date: formData.date,
      };
      if (formData.reference) body.reference = formData.reference;
      if (formData.notes) body.notes = formData.notes;
      if (formData.amountUsd) body.amountUsd = parseFloat(formData.amountUsd);
      if (formData.amountBs) body.amountBs = parseFloat(formData.amountBs);
      if (formData.exchangeRate) body.exchangeRate = parseFloat(formData.exchangeRate);
      if (formData.isCredit) {
        body.isCredit = true;
        body.supplierId = formData.supplierId;
        body.creditDays = parseInt(formData.creditDays) || 0;
      } else {
        // Solo contado engancha a caja; a credito nunca toca la caja al crearse.
        if (formData.cashSessionId) body.cashSessionId = formData.cashSessionId;
        if (formData.methodId) body.methodId = formData.methodId;
      }

      const url = editingExpense ? `/api/proxy/expenses/${editingExpense.id}` : '/api/proxy/expenses';
      const method = editingExpense ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Error');
      }

      setMessage({ type: 'success', text: editingExpense ? 'Gasto actualizado' : 'Gasto registrado' });
      setModalOpen(false);
      fetchExpenses();
      fetchSummary();
      fetchBudget();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  }

  function requestDelete(id: string) {
    setPendingDeleteId(id);
    setAuthModalOpen(true);
  }

  async function executeDelete() {
    if (!pendingDeleteId) return;
    try {
      const res = await fetch(`/api/proxy/expenses/${pendingDeleteId}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Error');
      }
      setMessage({ type: 'success', text: 'Gasto eliminado' });
      fetchExpenses();
      fetchSummary();
      fetchBudget();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPendingDeleteId(null);
    }
  }

  const totalPages = Math.ceil(total / 25);

  // Params de reporte con los filtros activos (compartido por ambos reportes).
  function reportParams() {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (categoryId) params.set('categoryId', categoryId);
    return params;
  }

  // Reporte detallado (resumen por categoria + detalle de gastos).
  function openReportPdf() {
    window.open(`/api/proxy/expenses/report-pdf?${reportParams()}`, '_blank');
  }

  // Reporte agrupado por Fijo/Extraordinario -> categoria, con subtotales.
  function openGroupedReportPdf() {
    window.open(`/api/proxy/expenses/report-grouped-pdf?${reportParams()}`, '_blank');
  }

  // Reporte plano en Excel (una fila por gasto), mismos filtros del listado.
  function openReportExcel() {
    window.open(`/api/proxy/expenses/report-excel?${reportParams()}`, '_blank');
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20">
            <Wallet className="text-red-400" size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Control de Gastos</h1>
            <p className="text-sm text-slate-400">{total} gastos en el periodo</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-medium transition-colors"
                title="Reportes de gastos (mismos filtros del listado)"
              >
                <FileText size={16} /> Reportes <ChevronDown size={14} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 text-slate-200 min-w-[260px]">
              <DropdownMenuItem onClick={openReportPdf} className="cursor-pointer text-slate-200 focus:bg-slate-700 focus:text-white gap-2">
                <FileText size={14} /> Reporte detallado
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openGroupedReportPdf} className="cursor-pointer text-slate-200 focus:bg-slate-700 focus:text-white gap-2">
                <Layers size={14} /> Fijo / Extraordinario (por categoria)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openReportExcel} className="cursor-pointer text-emerald-300 focus:bg-slate-700 focus:text-emerald-200 gap-2">
                <FileSpreadsheet size={14} /> Exportar a Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {canManage && (
            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors"
            >
              <Plus size={16} />
              Registrar gasto
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      {message && (
        <div className={`px-4 py-3 rounded-xl border text-sm font-medium ${
          message.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-green-500/10 border-green-500/30 text-green-400'
        }`}>
          {message.text}
        </div>
      )}

      {/* Presupuesto mensual compacto (opt-in) */}
      {budgetView?.enabled && (() => {
        const b = budgetView.budget;
        const isCritical = b.alertLevel === 'OVER_PROFIT';
        const isOver = b.alertLevel === 'OVER_BUDGET';
        const isNear = b.alertLevel === 'NEAR_BUDGET';
        return (
          <div
            className={`rounded-xl border p-4 space-y-2.5 ${
              isCritical
                ? 'bg-red-500/10 border-red-500/40'
                : isOver
                ? 'bg-orange-500/10 border-orange-500/40'
                : isNear
                ? 'bg-amber-500/10 border-amber-500/35'
                : 'bg-slate-800/50 border-slate-700/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                {isCritical ? (
                  <AlertOctagon size={16} className="text-red-400 shrink-0" />
                ) : isOver || isNear ? (
                  <AlertTriangle size={16} className={isOver ? 'text-orange-400 shrink-0' : 'text-amber-400 shrink-0'} />
                ) : (
                  <PiggyBank size={16} className="text-emerald-400 shrink-0" />
                )}
                <span className="font-semibold text-slate-100">
                  Presupuesto {formatYearMonthEs(b.yearMonth)}:
                </span>
                <span className="font-mono text-white font-bold">${fmtUsd(b.spentUsd)}</span>
                <span className="text-slate-400">
                  / ${fmtUsd(b.budgetUsd)} ({fmtPct(b.usedBudgetPct)}%)
                </span>
                {isCritical && (
                  <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/40 text-red-300 font-semibold text-[11px]">
                    Alerta 2: Supero ganancia ant. (${fmtUsd(b.profitCeilingUsd)})
                  </span>
                )}
                {isOver && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 font-semibold text-[11px]">
                    Alerta 1: Excedido en ${fmtUsd(b.overBudgetUsd)}
                  </span>
                )}
                {b.exceededCategoriesCount > 0 && (
                  <span className="text-[11px] text-rose-300 font-medium">
                    · {b.exceededCategoriesCount} cat. excedida{b.exceededCategoriesCount !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <Link
                href="/expenses/budget"
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
              >
                Ver detalle <ArrowRight size={13} />
              </Link>
            </div>
            <div className="h-1.5 rounded-full bg-slate-900/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  isCritical
                    ? 'bg-red-500'
                    : isOver
                    ? 'bg-orange-500'
                    : isNear
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, b.usedBudgetPct)}%` }}
              />
            </div>
          </div>
        );
      })()}

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-800/50 border border-red-500/20">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign size={16} className="text-red-400" />
              <span className="text-xs text-slate-400 uppercase tracking-wide">Total USD</span>
            </div>
            <p className="text-2xl font-bold text-red-400">${summary.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-800/50 border border-red-500/20">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign size={16} className="text-red-400" />
              <span className="text-xs text-slate-400 uppercase tracking-wide">Total Bs</span>
            </div>
            <p className="text-2xl font-bold text-red-400">Bs {summary.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
            <div className="flex items-center gap-2 mb-1">
              <Hash size={16} className="text-slate-400" />
              <span className="text-xs text-slate-400 uppercase tracking-wide">Cantidad</span>
            </div>
            <p className="text-2xl font-bold text-slate-200">{summary.byCategory.reduce((s, c) => s + c.count, 0)}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Categoria</label>
          <select
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
          >
            <option value="">Todas</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Desde</label>
          <input
            type="date"
            value={from}
            onChange={(e) => { setFrom(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Hasta</label>
          <input
            type="date"
            value={to}
            onChange={(e) => { setTo(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
          />
        </div>
        <div className="relative">
          <label className="block text-xs text-slate-400 mb-1">Buscar</label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Descripcion o referencia..."
              value={searchInput}
              onChange={(e) => { setSearchInput(e.target.value); setPage(1); }}
              className="pl-8 pr-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm w-56"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-700/50">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-800/60 border-b border-slate-700/50">
              <th className="text-left px-4 py-3 text-slate-400 font-medium">Fecha</th>
              <th className="text-left px-4 py-3 text-slate-400 font-medium">Categoria</th>
              <th className="text-left px-4 py-3 text-slate-400 font-medium">Descripcion</th>
              <th className="text-left px-4 py-3 text-slate-400 font-medium">Referencia</th>
              <th className="text-right px-4 py-3 text-slate-400 font-medium">USD</th>
              <th className="text-right px-4 py-3 text-slate-400 font-medium">Bs</th>
              <th className="text-left px-4 py-3 text-slate-400 font-medium">Registrado por</th>
              <th className="text-center px-4 py-3 text-slate-400 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-12"><Loader2 className="animate-spin inline-block text-slate-500" size={24} /></td></tr>
            ) : expenses.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-slate-500">No hay gastos registrados en este periodo</td></tr>
            ) : (
              expenses.map((exp) => (
                <tr key={exp.id} className="border-b border-slate-700/30 hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 text-slate-300">{new Date(exp.date).toLocaleDateString('es-VE', { timeZone: 'UTC' })}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-700/50 text-slate-300 border border-slate-600/50">
                      {exp.category.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-200 max-w-[220px]">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate">{exp.description}</span>
                      {exp.payable ? (
                        <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-500/20 text-orange-400 border border-orange-500/30"
                          title="Este gasto viene de una CxP (con retencion). Ya esta contado en Cuentas por Pagar.">
                          {exp.payable.number || 'CxP'}
                        </span>
                      ) : exp.isCredit && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30" title="Gasto a credito (CxP)">
                          CRÉDITO
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{exp.reference || '-'}</td>
                  <td className="px-4 py-3 text-right text-red-400 font-medium">${exp.amountUsd.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-red-300">Bs {exp.amountBs.toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-400">{exp.createdBy.name}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => window.open(`/api/proxy/expenses/${exp.id}/pdf`, '_blank')}
                        className="p-1.5 rounded-lg hover:bg-slate-700/60 text-slate-400 hover:text-emerald-400 transition-colors"
                        title="PDF del gasto (para archivar)"
                      >
                        <FileDown size={14} />
                      </button>
                      {(isAdmin || exp.createdById === userId) && (
                        <button onClick={() => openEditModal(exp)} className="p-1.5 rounded-lg hover:bg-slate-700/60 text-slate-400 hover:text-blue-400 transition-colors" title="Editar">
                          <Pencil size={14} />
                        </button>
                      )}
                      {isAdmin && (
                        <button onClick={() => requestDelete(exp.id)} className="p-1.5 rounded-lg hover:bg-slate-700/60 text-slate-400 hover:text-red-400 transition-colors" title="Eliminar">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-400">{total} gastos total</p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm text-slate-400">Pag {page} de {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Chart by Category */}
      {summary && summary.byCategory.length > 0 && (
        <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Gastos por Categoria (USD)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[...summary.byCategory].sort((a, b) => b.totalUsd - a.totalUsd)} layout="vertical" margin={{ left: 120, right: 20, top: 5, bottom: 5 }}>
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="categoryName" tick={{ fill: '#cbd5e1', fontSize: 12 }} axisLine={false} tickLine={false} width={110} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                  labelStyle={{ color: '#e2e8f0' }}
                  itemStyle={{ color: '#e2e8f0' }}
                  formatter={(value: any) => [`$${Number(value).toFixed(2)}`, 'Total USD']}
                />
                <Bar dataKey="totalUsd" radius={[0, 4, 4, 0]}>
                  {[...summary.byCategory].sort((a, b) => b.totalUsd - a.totalUsd).map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <DynamicKeyModal
        isOpen={authModalOpen}
        onClose={() => { setAuthModalOpen(false); setPendingDeleteId(null); }}
        onAuthorized={executeDelete}
        permission="DELETE_EXPENSE"
        entityType="Expense"
        entityId={pendingDeleteId || undefined}
        action={`Eliminar gasto`}
      />

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-slate-100">
                {editingExpense ? 'Editar gasto' : 'Registrar gasto'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400">
                <X size={18} />
              </button>
            </div>
            {/* Tabs — el pago desde caja no aplica a gastos a credito (no sale plata ahora) */}
            {!editingExpense && !formData.isCredit && (
              <div className="flex gap-1 mb-4 border-b border-slate-700/50">
                <button
                  onClick={() => setModalTab('info')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${modalTab === 'info' ? 'border-red-400 text-red-400' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                  Informacion
                </button>
                <button
                  onClick={() => setModalTab('payment')}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${modalTab === 'payment' ? 'border-red-400 text-red-400' : 'border-transparent text-slate-400 hover:text-white'}`}
                >
                  Pago desde caja
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* INFO TAB */}
              {(modalTab === 'info' || editingExpense) && (
                <>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Categoria *</label>
                    <select
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                    >
                      <option value="">Seleccionar...</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Descripcion *</label>
                    <input
                      type="text"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                      placeholder="Descripcion del gasto"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Referencia</label>
                      <input
                        type="text"
                        value={formData.reference}
                        onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                        placeholder="# comprobante"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Fecha *</label>
                      <input
                        type="date"
                        value={formData.date}
                        onChange={(e) => handleDateChange(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Monto USD</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.amountUsd}
                        onChange={(e) => handleAmountUsdChange(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Monto Bs</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.amountBs}
                        onChange={(e) => handleAmountBsChange(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  {/* Aviso preventivo en vivo contra el presupuesto mensual (no bloqueante) */}
                  {modalBudgetImpact && (modalBudgetImpact.excluded || modalBudgetImpact.exceedsProfit || modalBudgetImpact.exceedsBudget || modalBudgetImpact.categoryExceeded) && (
                    <div
                      className={`rounded-lg border px-3 py-2.5 text-xs space-y-1 ${
                        modalBudgetImpact.excluded
                          ? 'bg-slate-800/60 border-slate-600/60 text-slate-300'
                          : modalBudgetImpact.exceedsProfit
                          ? 'bg-red-500/15 border-red-500/40 text-red-200'
                          : modalBudgetImpact.exceedsBudget
                          ? 'bg-orange-500/15 border-orange-500/40 text-orange-200'
                          : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                      }`}
                    >
                      {modalBudgetImpact.excluded ? (
                        <p>
                          <strong>Categoria excluida del presupuesto:</strong> este gasto no afecta el tope mensual.
                        </p>
                      ) : (
                        <>
                          {modalBudgetImpact.exceedsProfit && (
                            <p className="font-semibold flex items-center gap-1.5">
                              <AlertOctagon size={14} className="shrink-0 text-red-400" />
                              Alerta 2: con este gasto el mes supera toda la ganancia del mes anterior (exceso ${fmtUsd(modalBudgetImpact.overProfitUsd)}).
                            </p>
                          )}
                          {!modalBudgetImpact.exceedsProfit && modalBudgetImpact.exceedsBudget && (
                            <p className="font-semibold flex items-center gap-1.5">
                              <AlertTriangle size={14} className="shrink-0 text-orange-400" />
                              Alerta 1: con este gasto se excede el presupuesto mensual en ${fmtUsd(modalBudgetImpact.overBudgetUsd)}.
                            </p>
                          )}
                          {modalBudgetImpact.categoryExceeded && (
                            <p className="flex items-center gap-1.5">
                              <AlertTriangle size={13} className="shrink-0" />
                              {modalBudgetImpact.isUnassignedPool ? 'La bolsa Otros / Sin asignar' : `La categoria ${modalBudgetImpact.categoryName}`}{' '}
                              quedaria en ${fmtUsd(modalBudgetImpact.projectedCategorySpentUsd)} sobre un tope de $
                              {fmtUsd(modalBudgetImpact.categoryAllocatedUsd)} (+${fmtUsd(modalBudgetImpact.categoryOverrunUsd)}).
                            </p>
                          )}
                          <p className="text-[11px] opacity-80">Aviso preventivo — puedes registrar el gasto normalmente.</p>
                        </>
                      )}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Tasa a cobrar (Bs/USD)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={formData.exchangeRate}
                      onChange={(e) => handleRateChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm font-mono"
                      placeholder="0.0000"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Trae la tasa del dia del gasto. Editala si ese dia no tiene tasa guardada o el gasto se hizo con otra.
                    </p>
                  </div>

                  {/* A credito -> genera CxP */}
                  <div className="rounded-lg border border-slate-700/60 bg-slate-800/30 p-3 space-y-3">
                    <label className={`flex items-center gap-2 select-none ${editingExpense ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        checked={formData.isCredit}
                        disabled={!!editingExpense}
                        onChange={(e) => {
                          const on = e.target.checked;
                          setFormData(prev => ({ ...prev, isCredit: on }));
                          if (on) setModalTab('info');
                        }}
                        className="rounded border-slate-600 bg-slate-700 text-amber-500 focus:ring-amber-500/40"
                      />
                      <span className="text-sm text-slate-200">Gasto a credito (genera cuenta por pagar)</span>
                    </label>
                    {formData.isCredit && (
                      <div className="grid grid-cols-3 gap-3">
                        <div className="col-span-2">
                          <label className="block text-xs text-slate-400 mb-1">Proveedor (a quien se le debe) *</label>
                          <select
                            value={formData.supplierId}
                            disabled={!!editingExpense}
                            onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm disabled:opacity-60"
                          >
                            <option value="">Seleccionar...</option>
                            {suppliers.filter(s => s.isActive || s.id === formData.supplierId).map(s => (
                              <option key={s.id} value={s.id}>{s.name}{s.rif ? ` (${s.rif})` : ''}{s.isActive ? '' : ' — inactivo'}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Dias credito</label>
                          <input
                            type="number"
                            min="0"
                            value={formData.creditDays}
                            disabled={!!editingExpense}
                            onChange={(e) => setFormData({ ...formData, creditDays: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm disabled:opacity-60"
                          />
                        </div>
                      </div>
                    )}
                    {formData.isCredit && (
                      <p className="text-[11px] text-amber-400/90">
                        No sale dinero de la caja ahora. Se paga luego con un recibo de pago (CxP), como una compra a credito.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Notas</label>
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm resize-none"
                      placeholder="Notas adicionales..."
                    />
                  </div>
                </>
              )}

              {/* PAYMENT TAB */}
              {modalTab === 'payment' && !editingExpense && (
                <>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/50">
                    <p className="text-xs text-slate-400">
                      Vincula este gasto a una sesion de caja abierta. Al hacerlo, se creara un movimiento de egreso automatico en la caja seleccionada.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Sesion de caja (opcional)</label>
                    <select
                      value={formData.cashSessionId}
                      onChange={(e) => setFormData({ ...formData, cashSessionId: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                    >
                      <option value="">Sin vincular a caja</option>
                      {openSessions.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.cashRegister?.name || s.cashRegister?.code || 'Caja'} — {s.openedBy?.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {formData.cashSessionId && (
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Metodo de pago</label>
                      <select
                        value={formData.methodId}
                        onChange={(e) => setFormData({ ...formData, methodId: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                      >
                        <option value="">Sin metodo especifico</option>
                        {paymentMethods.map(m => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={processing}
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {processing && <Loader2 size={16} className="animate-spin" />}
                {editingExpense ? 'Actualizar' : 'Registrar'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
