'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Monitor,
  Search,
  Camera,
  Plus,
  Minus,
  Trash2,
  DollarSign,
  X,
  Loader2,
  User,
  UserCheck,
  ShoppingCart,
  CreditCard,
  Lock,
  Pencil,
  MoreHorizontal,
  Clock,
  PanelRightOpen,
  FileCheck,
  ArrowRightLeft,
  Percent,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  PackageX,
  Image as ImageIcon,
  AlertTriangle,
  Store,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  evaluateCombos,
  localTodayKey,
  computePromoPrice,
  type ComboRule,
  type ComboCartInput,
  type AppliedComboSummary,
  type ComboSuggestion,
} from '@/lib/combo-engine';
import {
  stripIvaUnitPrice,
  netToInternalPriceWithIva,
  canRoleExcludeIva,
  canRoleTogglePosPriceMode,
  buildCategoryBregaLookup,
  computePosForcedBregaPrice,
} from '@/lib/pos-iva';
import { useNavGuard } from '@/components/nav-guard';
import SeniatModal from '@/components/seniat-modal';
import { LostSaleModal } from '@/components/lost-sale-modal';
import DynamicKeyModal from '@/components/dynamic-key-modal';
import QtyInput from '@/components/qty-input';
import CustomerLocationField, { type CustomerLocation } from '@/components/customer-location-field';

const NO_LOCATION: CustomerLocation = { latitude: null, longitude: null, locationAccuracyM: null, locationUpdatedAt: null };

const IVA_RATES: Record<string, number> = {
  EXEMPT: 0,
  REDUCED: 0.08,
  GENERAL: 0.16,
  SPECIAL: 0.31,
};

const IVA_LABELS: Record<string, string> = {
  EXEMPT: 'Exento',
  REDUCED: 'Reducido 8%',
  GENERAL: 'General 16%',
  SPECIAL: 'Especial 31%',
};

// Existencia disponible para la venta = suma del stock de TODOS los almacenes del producto,
// EXCLUYENDO los marcados countsForSale=false (ej: "Articulos dañados"). El producto trae
// su stock como array (un registro por almacen); antes se leia solo stock[0], lo que mostraba
// el almacen equivocado cuando habia stock repartido en varios almacenes.
function sellableStock(product: any): number {
  const rows = Array.isArray(product?.stock) ? product.stock : [];
  return rows.reduce(
    (sum: number, s: any) => sum + (s?.warehouse?.countsForSale === false ? 0 : (s?.quantity || 0)),
    0,
  );
}

interface PaymentMethodData {
  id: string;
  name: string;
  isDivisa: boolean;
  createsReceivable: boolean;
  checkDuplicateRef?: boolean;
  isActive: boolean;
  sortOrder: number;
  fiscalCode: string | null;
  parentId: string | null;
  children?: PaymentMethodData[];
}

const DOC_TYPES = ['V', 'E', 'J', 'G', 'C', 'P'];

// Formato Bs venezolano: 1.234,56 (punto miles, coma decimal)
const fmtBs = (n: number) =>
  (n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface PosRewardProduct {
  id: string;
  code: string;
  supplierRef?: string | null;
  name: string;
  priceDetal: number;
  priceMayor?: number;
  ivaType: string;
  bregaApplies?: boolean;
  costUsd?: number;
  gananciaPct?: number;
  gananciaMayorPct?: number;
  manualPrice?: boolean;
  categoryId: string | null;
  brandId: string | null;
  isService: boolean;
  stock: number;
}

interface CartItem {
  lineKey: string; // clave única por línea (soporta líneas divididas REWARD + normal del mismo productId)
  productId: string;
  code: string;
  supplierRef?: string | null;
  name: string;
  unitPrice: number;
  originalPrice: number;
  priceMayor?: number;
  bregaApplies?: boolean;
  costUsd?: number;
  gananciaPct?: number;
  gananciaMayorPct?: number;
  manualPrice?: boolean;
  quantity: number;
  ivaType: string;
  stock: number;
  priceOverridden: boolean;
  discountPct: number;
  authorizedNegative?: boolean; // línea sin stock autorizada por supervisor (clave dinámica)
  isService?: boolean; // los servicios no manejan inventario (no se avisan por stock)
  categoryId?: string | null;
  brandId?: string | null;
  comboId?: string | null;
  comboName?: string | null;
  comboRole?: 'TRIGGER' | 'REWARD' | null;
  comboOriginalPriceUsd?: number | null;
}

interface CartEvalState {
  items: CartItem[];
  appliedCombos: AppliedComboSummary[];
  suggestions: ComboSuggestion[];
}

interface ComboEvalOpts {
  enabled: boolean;
  combos: ComboRule[];
  categoryParentMap: Map<string, string | null>;
  isGroupCompany: boolean;
}

function roundQty2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Input de descuento (%) por línea del carrito.
 * Mantiene texto local mientras está enfocado para poder escribir varios dígitos y decimales
 * (ej. "10", "12.5", "0.5") sin perder el foco ni borrar el punto decimal.
 */
function LineDiscountInput({
  value,
  disabled,
  onChangePct,
  onExceedMax,
}: {
  value: number;
  disabled?: boolean;
  onChangePct: (pct: number) => void;
  onExceedMax: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(value ? String(value) : '');

  useEffect(() => {
    if (!focused) {
      setDraft(value ? String(value) : '');
    }
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={disabled ? '' : (focused ? draft : (value ? String(value) : ''))}
      disabled={disabled}
      onFocus={(e) => {
        setFocused(true);
        setDraft(value ? String(value) : '');
        e.currentTarget.select();
      }}
      onBlur={() => {
        setFocused(false);
        setDraft(value ? String(value) : '');
      }}
      onChange={(e) => {
        if (disabled) return;
        const raw = e.target.value.replace(',', '.');
        // Permitir vacío o dígitos con un solo punto decimal
        if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
        if (raw === '' || raw === '.') {
          setDraft(raw);
          onChangePct(0);
          return;
        }
        const v = parseFloat(raw);
        if (isNaN(v)) {
          setDraft(raw);
          onChangePct(0);
          return;
        }
        if (v > 90) {
          onExceedMax();
          setDraft('90');
          onChangePct(90);
          return;
        }
        setDraft(raw);
        onChangePct(Math.max(0, v));
      }}
      placeholder="0"
      className={`w-12 px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-orange-400 text-right focus:outline-none focus:border-orange-500/50 ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    />
  );
}

function recomputeCartCombos(rawItems: CartItem[], opts: ComboEvalOpts): CartEvalState {
  const validItems = rawItems.filter((i) => i.quantity > 0);
  if (validItems.length === 0) {
    return { items: [], appliedCombos: [], suggestions: [] };
  }

  if (!opts.enabled || opts.combos.length === 0) {
    const seqByPrefix = new Map<string, number>();
    const normalByProduct = new Map<string, CartItem>();
    const ordered: CartItem[] = [];

    for (const item of validItems) {
      const isManual = item.priceOverridden || (item.discountPct || 0) > 0;
      const prefix = `${item.productId}::LINE::none`;
      if (isManual) {
        const seq = (seqByPrefix.get(prefix) ?? 0) + 1;
        seqByPrefix.set(prefix, seq);
        ordered.push({
          ...item,
          lineKey: `${prefix}::${seq}`,
          comboId: null,
          comboName: null,
          comboRole: null,
          comboOriginalPriceUsd: null,
        });
      } else {
        const existing = normalByProduct.get(item.productId);
        if (existing) {
          existing.quantity = roundQty2(existing.quantity + item.quantity);
          existing.authorizedNegative = existing.authorizedNegative || item.authorizedNegative;
          if (!existing.supplierRef && item.supplierRef) existing.supplierRef = item.supplierRef;
          if (!existing.categoryId && item.categoryId) existing.categoryId = item.categoryId;
          if (!existing.brandId && item.brandId) existing.brandId = item.brandId;
        } else {
          const seq = (seqByPrefix.get(prefix) ?? 0) + 1;
          seqByPrefix.set(prefix, seq);
          const clean: CartItem = {
            ...item,
            lineKey: `${prefix}::${seq}`,
            unitPrice: item.originalPrice,
            priceOverridden: false,
            discountPct: 0,
            comboId: null,
            comboName: null,
            comboRole: null,
            comboOriginalPriceUsd: null,
          };
          normalByProduct.set(item.productId, clean);
          ordered.push(clean);
        }
      }
    }

    return { items: ordered, appliedCombos: [], suggestions: [] };
  }

  // Preservar metadatos de catálogo por productId
  const metaByProduct = new Map<
    string,
    {
      code: string;
      supplierRef: string | null;
      name: string;
      originalPrice: number;
      ivaType: string;
      stock: number;
      authorizedNegative?: boolean;
      isService?: boolean;
      categoryId: string | null;
      brandId: string | null;
    }
  >();

  for (const item of validItems) {
    const prev = metaByProduct.get(item.productId);
    if (prev) {
      prev.authorizedNegative = prev.authorizedNegative || item.authorizedNegative;
      if (!prev.code && item.code) prev.code = item.code;
      if (!prev.supplierRef && item.supplierRef) prev.supplierRef = item.supplierRef;
      if (!prev.categoryId && item.categoryId) prev.categoryId = item.categoryId;
      if (!prev.brandId && item.brandId) prev.brandId = item.brandId;
      if (prev.stock === 999 && item.stock !== 999) prev.stock = item.stock;
    } else {
      metaByProduct.set(item.productId, {
        code: item.code,
        supplierRef: item.supplierRef ?? null,
        name: item.name,
        originalPrice: item.originalPrice,
        ivaType: item.ivaType,
        stock: item.stock,
        authorizedNegative: item.authorizedNegative,
        isService: item.isService,
        categoryId: item.categoryId ?? null,
        brandId: item.brandId ?? null,
      });
    }
  }

  const inputs: ComboCartInput[] = validItems.map((item) => {
    const meta = metaByProduct.get(item.productId)!;
    const isManual = item.priceOverridden || (item.discountPct || 0) > 0;
    return {
      productId: item.productId,
      categoryId: meta.categoryId,
      brandId: meta.brandId,
      priceDetal: meta.originalPrice,
      quantity: item.quantity,
      unitPrice: isManual ? item.unitPrice : meta.originalPrice,
      discountPct: item.discountPct || 0,
      priceOverridden: item.priceOverridden || false,
    };
  });

  const result = evaluateCombos(inputs, opts.combos, {
    todayKey: localTodayKey(),
    isGroupCompany: opts.isGroupCompany,
    categoryParentMap: opts.categoryParentMap,
  });

  const seqByPrefix = new Map<string, number>();
  const nextItems: CartItem[] = result.resolvedItems.map((r) => {
    const meta = metaByProduct.get(r.productId)!;
    const roleTag = r.comboRole ?? 'LINE';
    const prefix = `${r.productId}::${roleTag}::${r.comboId ?? 'none'}`;
    const seq = (seqByPrefix.get(prefix) ?? 0) + 1;
    seqByPrefix.set(prefix, seq);

    return {
      lineKey: `${prefix}::${seq}`,
      productId: r.productId,
      code: meta.code,
      supplierRef: meta.supplierRef,
      name: meta.name,
      unitPrice: r.unitPrice,
      originalPrice: meta.originalPrice,
      quantity: r.quantity,
      ivaType: meta.ivaType,
      stock: meta.stock,
      priceOverridden: r.comboRole === 'REWARD' ? false : r.priceOverridden,
      discountPct: r.discountPct,
      authorizedNegative: meta.authorizedNegative,
      isService: meta.isService,
      categoryId: meta.categoryId,
      brandId: meta.brandId,
      comboId: r.comboId,
      comboName: r.comboName,
      comboRole: r.comboRole,
      comboOriginalPriceUsd: r.comboOriginalPriceUsd,
    };
  });

  return {
    items: nextItems,
    appliedCombos: result.appliedCombos,
    suggestions: result.suggestions,
  };
}

// Payload para POST /invoices y PATCH /invoices/:id/update-items:
// Para líneas NO manuales (!priceOverridden && discountPct === 0) se envía priceOverridden: false
// y unitPrice omitido para que InvoicesService.resolveInvoiceItemsWithCombos calcule y guarde
// el snapshot oficial de combos sin confundirlo con un override manual.
function buildInvoiceItemsPayload(items: CartItem[]) {
  return items.map((i) => {
    const isManual = i.priceOverridden || (i.discountPct || 0) > 0;
    return {
      productId: i.productId,
      quantity: i.quantity,
      ...(isManual ? { unitPrice: i.unitPrice } : {}),
      discountPct: i.discountPct || 0,
      priceOverridden: i.priceOverridden || false,
    };
  });
}

function expandCategoryDescendants(
  categoryId: string,
  parentMap: Map<string, string | null>,
): string[] {
  const childrenMap = new Map<string, string[]>();
  parentMap.forEach((parentId, id) => {
    if (!parentId) return;
    const list = childrenMap.get(parentId) ?? [];
    list.push(id);
    childrenMap.set(parentId, list);
  });
  const visited = new Set<string>();
  const queue: string[] = [categoryId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const children = childrenMap.get(cur);
    if (children) {
      for (const childId of children) {
        if (!visited.has(childId)) queue.push(childId);
      }
    }
  }
  return Array.from(visited);
}

interface PaymentLine {
  methodId: string;
  methodName: string;
  isDivisa: boolean;
  amountUsd: number;
  amountBs: number;
  reference: string;
  createsReceivable?: boolean;
  checkDuplicateRef?: boolean;
}

// Un match de referencia duplicada devuelto por el backend.
interface RefDupMatch {
  source: string;
  docNumber: string | null;
  amountUsd: number;
  amountBs: number;
  createdAt: string;
}

// Input de monto (USD/Bs) que permite escribir el punto decimal sin que se borre.
// Mantiene el texto crudo mientras se edita y avisa el numero parseado en cada cambio
// (para que el campo enlazado USD<->Bs se recalcule en vivo). Al salir, normaliza a numero.
function MoneyInput({
  value,
  onChange,
  className,
  readOnly,
}: {
  value: number;
  onChange: (n: number) => void;
  className?: string;
  readOnly?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // Se muestra formateado con separador de miles "." y decimal "," (ayuda visual al cajero).
  const [text, setText] = useState<string>(value ? fmtBs(value) : '');
  const [editing, setEditing] = useState(false);

  // Si el valor cambia desde afuera (auto-relleno, campo enlazado), refrescar cuando no se edita.
  useEffect(() => {
    if (!editing) setText(value ? fmtBs(value) : '');
  }, [value, editing]);

  return (
    <input
      ref={ref}
      type="text"
      inputMode="decimal"
      value={text}
      readOnly={readOnly}
      onFocus={(e) => {
        if (readOnly) return;
        setEditing(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        // Aceptar "." y "," como decimal (el cajero teclea el "." del teclado numérico).
        // Sin agrupar miles en vivo: así el "." se admite sin ambigüedad y el cursor no
        // salta (el navegador lo mantiene solo). Al salir del campo se reformatea agrupado.
        const raw = e.currentTarget.value.replace(/[^0-9.,]/g, '');
        // El último separador es el decimal; los anteriores son de miles y se descartan.
        const lastSep = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','));
        let ip: string, dp: string | undefined;
        if (lastSep === -1) {
          ip = raw; dp = undefined;
        } else {
          ip = raw.slice(0, lastSep).replace(/[.,]/g, '');
          dp = raw.slice(lastSep + 1).replace(/[.,]/g, '').slice(0, 2); // máx 2 decimales
        }
        ip = ip.replace(/^0+(?=\d)/, ''); // quitar ceros a la izquierda

        const display = dp !== undefined ? `${ip === '' ? '0' : ip},${dp}` : ip;
        setText(display);

        const num = parseFloat(`${ip || '0'}.${dp || '0'}`);
        onChange(isNaN(num) ? 0 : num);
      }}
      onBlur={() => {
        setEditing(false); // el efecto reformatea a 2 decimales ("12," -> "12,00")
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className={className}
    />
  );
}

// RIF/cedula para mostrar con su letra: el cliente guarda la letra en documentType y solo
// digitos en rif (ej. V-17328728). Si un rif viejo ya trae la letra, se respeta tal cual.
function fmtCustomerRif(c?: { rif?: string | null; documentType?: string | null } | null): string {
  const rif = (c?.rif || '').trim();
  if (!rif) return '';
  if (/^[A-Za-z]/.test(rif)) return rif.toUpperCase();
  return `${(c?.documentType || 'V').toUpperCase()}-${rif}`;
}

export default function POSPage() {
  const searchParams = useSearchParams();
  const invoiceId = searchParams.get('invoiceId');
  const retakeParam = searchParams.get('retake');

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [lightbox, setLightbox] = useState<{ url: string; code: string; name: string; description: string | null } | null>(null);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [cartState, setCartState] = useState<CartEvalState>({
    items: [],
    appliedCombos: [],
    suggestions: [],
  });
  const cart = cartState.items;
  const appliedCombos = cartState.appliedCombos;
  const comboSuggestions = cartState.suggestions;

  // Combos y promociones emparejadas (opt-in por CompanyConfig.combosEnabled)
  const [combosEnabled, setCombosEnabled] = useState(false);
  const [combosConfigLoaded, setCombosConfigLoaded] = useState(false);
  const [activeCombos, setActiveCombos] = useState<ComboRule[]>([]);
  const [comboCategoryParents, setComboCategoryParents] = useState<Map<string, string | null>>(() => new Map());
  const [comboRewardProducts, setComboRewardProducts] = useState<Record<string, PosRewardProduct>>({});
  const [comboCategoryNames, setComboCategoryNames] = useState<Record<string, string>>({});
  const [comboBrandNames, setComboBrandNames] = useState<Record<string, string>>({});
  const [comboOptionsModal, setComboOptionsModal] = useState<ComboSuggestion | null>(null);
  const [comboOptionsLoading, setComboOptionsLoading] = useState(false);
  const [comboOptionsProducts, setComboOptionsProducts] = useState<any[]>([]);
  const [comboOptionsSearch, setComboOptionsSearch] = useState('');

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerRif, setCustomerRif] = useState('');
  const [customerIsSpecial, setCustomerIsSpecial] = useState(false);
  const [customerIsDefault, setCustomerIsDefault] = useState(false);
  const [customerIsGroupCompany, setCustomerIsGroupCompany] = useState(false);
  // Aviso (no bloqueante) al aparcar una factura que quedaria con el cliente por defecto
  const [showCustomerReminder, setShowCustomerReminder] = useState(false);
  // Aviso (no bloqueante) al elegir un cliente sin telefono registrado
  const [showPhoneReminder, setShowPhoneReminder] = useState(false);
  const [showAddressReminder, setShowAddressReminder] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<any[]>([]);
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [exchangeRate, setExchangeRate] = useState<number>(0);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payments, setPayments] = useState<PaymentLine[]>([]);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [isCredit, setIsCredit] = useState(false);
  const [creditKeyOpen, setCreditKeyOpen] = useState(false); // modal de clave dinamica para autorizar el credito
  const [creditDays, setCreditDays] = useState(30); // dias de credito (editables por el cajero solo si el cliente tiene 0 dias fijos)
  const [adminCreditDays, setAdminCreditDays] = useState(30); // dias fijos definidos por admin en el cliente (0 = el cajero los coloca manual)
  const [creditStatus, setCreditStatus] = useState<{ availableCredit: number; totalOverdue: number } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [userId, setUserId] = useState('');
  const [userRole, setUserRole] = useState('');
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [companyConfig, setCompanyConfig] = useState<{ isIGTFContributor: boolean; igtfPct: number; fiscalCreditCode?: string; companyName?: string; rif?: string; address?: string; phone?: string; allowNegativeStock?: boolean; requireCustomerAddress?: boolean; customerLocationInPos?: boolean; allowPosExcludeIva?: boolean; bregaGlobalPct?: number; defaultCustomerId?: string | null; combosEnabled?: boolean } | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodData[]>([]);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [scannerActive, setScannerActive] = useState(false);
  const [showLostSale, setShowLostSale] = useState(false);
  const [lostSalePreset, setLostSalePreset] = useState<{ id: string; code: string; name: string } | null>(null);
  // Producto sin stock pendiente de autorizar con clave de supervisor para agregarlo en negativo
  const [negKeyProduct, setNegKeyProduct] = useState<any | null>(null);
  // Autorizacion de venta sin stock AL COBRAR: si el backend bloquea por stock (p. ej. el
  // flag se perdio al mover la factura de una PC/caja a otra), se pide la clave y se reintenta.
  const [negStockKeyOpen, setNegStockKeyOpen] = useState(false);
  const negStockRetryRef = useRef<null | (() => void)>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [existingInvoiceId, setExistingInvoiceId] = useState<string | null>(null);
  const searchTimeout = useRef<any>(null);
  const customerSearchInputRef = useRef<HTMLInputElement>(null);
  // Indices resaltados para navegar los buscadores con el teclado (flechas + Enter)
  const [productHighlight, setProductHighlight] = useState(0);
  const [customerHighlight, setCustomerHighlight] = useState(0);

  // Price override state
  const [editingPriceItemId, setEditingPriceItemId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');

  // Descuento en lote (mismo % a todas las lineas del carrito)
  const [bulkDiscount, setBulkDiscount] = useState('');

  // Modo automático "Quitar IVA" (cajas no fiscales) y "Agregar brecha" (cajas fiscales) en el POS
  // (opt-in compartido CompanyConfig.allowPosExcludeIva). Siempre activo por defecto;
  // únicamente un usuario ADMIN puede desactivarlo en una factura puntual.
  const [adminDisabledPriceMode, setAdminDisabledPriceMode] = useState(false);
  const [categoryBregaMap, setCategoryBregaMap] = useState<Map<string, number>>(() => new Map());

  // Client modal state
  const [showCreateClient, setShowCreateClient] = useState(false);
  const [showEditClient, setShowEditClient] = useState(false);
  const [clientForm, setClientForm] = useState({ documentType: 'V', rif: '', name: '', address: '', phone: '', email: '' });
  // Ubicacion GPS del cliente: solo se muestra y se envia si la empresa activo customerLocationInPos.
  const [clientLocation, setClientLocation] = useState<CustomerLocation>(NO_LOCATION);
  const [savingClient, setSavingClient] = useState(false);
  const [seniatOpen, setSeniatOpen] = useState(false);
  const [clientRifWarning, setClientRifWarning] = useState('');
  const [clientRifMatch, setClientRifMatch] = useState<any>(null);

  // Cash register selection
  const [selectedCashRegister, setSelectedCashRegister] = useState<any>(null);
  const [showCashModal, setShowCashModal] = useState(false);
  const [cashRegisters, setCashRegisters] = useState<any[]>([]);
  const [loadingCash, setLoadingCash] = useState(true);
  const [openingBalanceUsd, setOpeningBalanceUsd] = useState('');
  const [openingBalanceBs, setOpeningBalanceBs] = useState('');
  const [openingCashId, setOpeningCashId] = useState<string | null>(null);

  // Pending invoices drawer
  const [pendingDrawerOpen, setPendingDrawerOpen] = useState(false);
  const [pendingInvoices, setPendingInvoices] = useState<any[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  // Cantidad comprometida por producto en facturas en espera. "Disponible" = stock - reservado.
  const [reservedStock, setReservedStock] = useState<Record<string, number>>({});
  // Aviso suave (no bloquea) cuando se agrega/pone más de lo disponible. onConfirm ejecuta la acción.
  const [stockWarn, setStockWarn] = useState<null | { name: string; available: number; requested: number; onConfirm: () => void }>(null);
  const [confirmRetake, setConfirmRetake] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const [pendingFilterMine, setPendingFilterMine] = useState(true);
  const [pendingSearch, setPendingSearch] = useState(''); // filtro por nombre / cedula del cliente

  // Seller state
  const [sellers, setSellers] = useState<any[]>([]);
  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(null);
  const [userSellerName, setUserSellerName] = useState<string | null>(null);
  const [mySellerId, setMySellerId] = useState<string | null>(null);

  // Pago previsto (Cashea/Crediagro): el vendedor lo marca en la pre-factura para avisar al cajero.
  const [intendedMethod, setIntendedMethod] = useState<{ id: string; name: string } | null>(null);
  // Pedido de la tienda online del que proviene la factura retomada (aviso al cajero + comprobante).
  const [onlineOrderInfo, setOnlineOrderInfo] = useState<{ number: string; paymentRef: string | null; paymentProofUrl: string | null } | null>(null);
  const [onlineProofOpen, setOnlineProofOpen] = useState(false);

  // Credit balance state
  const [creditBalance, setCreditBalance] = useState<{ hasBalance: boolean; totalUsd: number; totalBs: number } | null>(null);
  const [changeMethodId, setChangeMethodId] = useState<string | null>(null);
  // Parte del vuelto que el cajero entrega en efectivo USD (billetes). El resto va en Bs.
  const [changeUsdCash, setChangeUsdCash] = useState<number>(0);

  // Anticipo modal state
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advanceAmountBs, setAdvanceAmountBs] = useState('');
  const [advanceMethodId, setAdvanceMethodId] = useState('');
  const [advanceReference, setAdvanceReference] = useState('');
  const [advanceNotes, setAdvanceNotes] = useState('');
  const [savingAdvance, setSavingAdvance] = useState(false);

  const canOverridePrice = userRole === 'ADMIN' || userRole === 'SUPERVISOR' || userPermissions.includes('OVERRIDE_PRICE');
  const canSelectSeller = (userRole === 'ADMIN' || userRole === 'SUPERVISOR') && !userSellerName;

  // Guard de "salir sin guardar": hay venta cargada si el carrito tiene articulos.
  // "Guardar y salir" = aparcar la pre-factura (doSaveInvoice, que devuelve exito).
  const { setBlocker } = useNavGuard();
  const isPosDirty = cart.length > 0;
  const savePosRef = useRef(doSaveInvoice);
  savePosRef.current = doSaveInvoice;
  useEffect(() => {
    setBlocker(isPosDirty ? { onSave: () => savePosRef.current(), what: 'la venta' } : null);
    return () => setBlocker(null);
  }, [isPosDirty, setBlocker]);

  // Hay alguna linea de pago que genera CxC (cashea/crediagro/etc) sin referencia cargada
  const hasMissingCxcReference = payments.some(p => p.createsReceivable && !p.reference.trim());

  // Derivados de combos aplicados (solo de contado, ahorro total, conflicto con financiamiento)
  const cashOnlyCombos = appliedCombos.filter(c => c.cashOnly);
  const hasCashOnlyCombo = cashOnlyCombos.length > 0;
  const hasFinancingPaymentSelected = payments.some(
    p => p.createsReceivable && (Number(p.amountUsd) > 0 || Number(p.amountBs) > 0),
  );
  const totalComboSavingsUsd = Math.round(
    appliedCombos.reduce((s, c) => s + (c.totalSavingsUsd || 0), 0) * 100,
  ) / 100;

  // Métodos de financiamiento (Cashea/Crediagro) para el selector de "pago previsto" del vendedor.
  const financingMethods = (() => {
    const flat: PaymentMethodData[] = [];
    const walk = (arr: PaymentMethodData[]) => arr.forEach(m => { flat.push(m); if (m.children) walk(m.children); });
    walk(paymentMethods);
    return flat.filter(m => m.createsReceivable && m.isActive);
  })();

  // Chips de "pago previsto" (solo modo vendedor): marca Cashea/Crediagro para avisar al cajero.
  const renderIntendedPayment = () => {
    if (userRole !== 'SELLER' || financingMethods.length === 0) return null;
    return (
      <div className="px-3 py-2 border-t border-slate-700/50">
        <div className="text-[11px] text-slate-500 mb-1.5">Pago previsto (opcional)</div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setIntendedMethod(null)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${!intendedMethod ? 'bg-slate-600/40 border-slate-500 text-white' : 'border-slate-700 text-slate-400 hover:bg-slate-700/40'}`}
          >Ninguno</button>
          {financingMethods.map(m => (
            <button
              key={m.id}
              onClick={() => setIntendedMethod({ id: m.id, name: m.name })}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${intendedMethod?.id === m.id ? 'bg-violet-500/20 border-violet-500/50 text-violet-300' : 'border-slate-700 text-slate-400 hover:bg-slate-700/40'}`}
            >{m.name}</button>
          ))}
        </div>
        {hasCashOnlyCombo && intendedMethod && (
          <p className="mt-1.5 text-[11px] text-amber-300 flex items-center gap-1">
            <AlertTriangle size={12} className="shrink-0" />
            Incluye combo solo de contado — no aplica con {intendedMethod.name}.
          </p>
        )}
      </div>
    );
  };

  // Franja compacta de sugerencias de combo para venta cruzada (vendedor/cajero)
  const renderComboSuggestions = (compact = false) => {
    if (!combosEnabled || comboSuggestions.length === 0) return null;
    return (
      <div className={`${compact ? 'px-3 py-2' : 'px-3 py-2.5'} border-t border-emerald-500/25 bg-gradient-to-r from-emerald-500/[0.08] via-emerald-500/[0.04] to-amber-500/[0.06]`}>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <Sparkles size={12} className="text-amber-300 shrink-0" />
            Combos disponibles ({comboSuggestions.length})
          </span>
        </div>
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
          {comboSuggestions.map((s) => {
            const singleRewardId = s.rewardProductIds.length === 1 ? s.rewardProductIds[0] : null;
            const singleReward = singleRewardId ? comboRewardProducts[singleRewardId] : null;
            const singlePromoPrice = singleReward
              ? computePromoPrice(singleReward.priceDetal, s)
              : null;
            const benefitLabel =
              s.benefitType === 'FIXED_PRICE'
                ? `$${s.benefitValue.toFixed(2)} c/u`
                : `-${s.benefitValue}%`;
            const scopeHint =
              !singleReward && s.rewardProductIds.length === 0
                ? [
                    s.rewardCategoryId ? comboCategoryNames[s.rewardCategoryId] : null,
                    s.rewardBrandId ? comboBrandNames[s.rewardBrandId] : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : null;

            return (
              <div
                key={s.comboId}
                className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-slate-900/70 px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white leading-snug line-clamp-2" title={s.promoText || s.comboName}>
                    {s.promoText || s.comboName}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-slate-400">
                    <span className="text-emerald-300 font-medium">
                      hasta {s.remainingRewardQty} und. · {benefitLabel}
                    </span>
                    {scopeHint && <span className="truncate max-w-[140px] text-slate-400">{scopeHint}</span>}
                    {s.cashOnly && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Solo contado
                      </span>
                    )}
                  </div>
                </div>
                {singleReward && singlePromoPrice !== null ? (
                  <button
                    type="button"
                    onClick={() => addSuggestedProduct(rewardProductToCartInput(singleReward))}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 active:scale-95 transition-all whitespace-nowrap"
                    title={`Agregar ${singleReward.name} (normal $${singleReward.priceDetal.toFixed(2)})`}
                  >
                    + Agregar a ${singlePromoPrice.toFixed(2)}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openComboOptionsModal(s)}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/35 active:scale-95 transition-all whitespace-nowrap"
                  >
                    Ver opciones
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Drawer de facturas en espera: filtro "mis facturas" (solo si el usuario tiene vendedor propio)
  // + buscador por nombre o cedula del cliente (la cedula matchea ignorando el prefijo V-/E-).
  const pendingSearchTrim = pendingSearch.trim().toLowerCase();
  const pendingSearchDigits = pendingSearchTrim.replace(/\D/g, '');
  const visiblePendingInvoices = pendingInvoices
    .filter(inv => (mySellerId && pendingFilterMine) ? inv.seller?.id === mySellerId : true)
    .filter(inv => {
      if (!pendingSearchTrim) return true;
      const name = (inv.customer?.name || '').toLowerCase();
      const rif = (inv.customer?.rif || '').toLowerCase();
      return (
        name.includes(pendingSearchTrim) ||
        rif.includes(pendingSearchTrim) ||
        (pendingSearchDigits.length > 0 && rif.replace(/\D/g, '').includes(pendingSearchDigits))
      );
    });

  // Mobile detection
  const [isMobile, setIsMobile] = useState(false);
  const [mobileView, setMobileView] = useState<'search' | 'cart'>('search');
  const [cartStripCollapsed, setCartStripCollapsed] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const [showSellerModal, setShowSellerModal] = useState(false);

  // Layout de escritorio: ancho del panel de cobro (arrastrable). El de productos ocupa el resto.
  const CHECKOUT_WIDTH_DEFAULT = 420;
  const CHECKOUT_WIDTH_MIN = 360;
  const CHECKOUT_SHOW_CODE_MIN = 480;
  const [isLg, setIsLg] = useState(false);
  const [checkoutWidth, setCheckoutWidth] = useState(CHECKOUT_WIDTH_DEFAULT);
  const showCartCode = isLg && checkoutWidth >= CHECKOUT_SHOW_CODE_MIN;

  // Ancho maximo del panel de cobro para dejar sitio al de productos (segun ventana).
  const checkoutMaxWidth = () => Math.min((typeof window !== 'undefined' ? window.innerWidth : 1440) - 380, 1100);

  useEffect(() => {
    const saved = Number(localStorage.getItem('posCheckoutWidth'));
    if (saved && !isNaN(saved)) {
      setCheckoutWidth(Math.max(CHECKOUT_WIDTH_MIN, Math.min(saved, checkoutMaxWidth())));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const check = () => {
      setIsMobile(window.innerWidth < 768);
      const lg = window.innerWidth >= 1024;
      setIsLg(lg);
      // Al achicar la ventana, reencuadrar el panel para no aplastar el de productos.
      if (lg) setCheckoutWidth((w) => Math.max(CHECKOUT_WIDTH_MIN, Math.min(w, checkoutMaxWidth())));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Arrastre del divisor: mover a la IZQUIERDA agranda el panel de cobro. Usa pointer events
  // (mouse + tactil) y persiste el ancho final en localStorage. Doble clic resetea al default.
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = checkoutWidth;
    let latest = startWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(CHECKOUT_WIDTH_MIN, Math.min(startWidth - (ev.clientX - startX), checkoutMaxWidth()));
      latest = next;
      setCheckoutWidth(next);
    };
    const onUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      try { localStorage.setItem('posCheckoutWidth', String(Math.round(latest))); } catch {}
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const resetCheckoutWidth = () => {
    setCheckoutWidth(CHECKOUT_WIDTH_DEFAULT);
    try { localStorage.removeItem('posCheckoutWidth'); } catch {}
  };

  useEffect(() => { document.title = 'POS | Trinity ERP'; }, []);

  // Fetch exchange rate and user info on load
  useEffect(() => {
    fetch('/api/proxy/exchange-rate/today')
      .then(r => r.text())
      .then(text => {
        if (text) { try { const data = JSON.parse(text); if (data?.rate) setExchangeRate(data.rate); } catch {} }
      });
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(data => {
        if (data?.id) setUserId(data.id);
        if (data?.role) setUserRole(data.role);
        if (data?.permissions) setUserPermissions(data.permissions || []);
        // Fetch user's linked seller
        if (data?.seller) {
          setSelectedSellerId(data.seller.id);
          setUserSellerName(data.seller.name);
          setMySellerId(data.seller.id);
        }
        // Fetch all sellers for ADMIN/SUPERVISOR dropdown
        if (data?.role === 'ADMIN' || data?.role === 'SUPERVISOR') {
          fetch('/api/proxy/sellers?isActive=true')
            .then(r2 => r2.json())
            .then(sellersData => {
              if (Array.isArray(sellersData)) setSellers(sellersData);
            })
            .catch(() => {});
        }
      });
    fetch('/api/proxy/config')
      .then(r => r.json())
      .then(data => {
        if (data) {
          setCompanyConfig({
            isIGTFContributor: data.isIGTFContributor || false,
            igtfPct: data.igtfPct ?? 3,
            fiscalCreditCode: data.fiscalCreditCode || '10',
            companyName: data.companyName || '',
            rif: data.rif || '',
            address: data.address || '',
            phone: data.phone || '',
            allowNegativeStock: data.allowNegativeStock ?? true,
            requireCustomerAddress: data.requireCustomerAddress ?? false,
            customerLocationInPos: data.customerLocationInPos ?? false,
            allowPosExcludeIva: !!data.allowPosExcludeIva,
            bregaGlobalPct: Number(data.bregaGlobalPct || 0),
            defaultCustomerId: data.defaultCustomerId || null,
            combosEnabled: !!data.combosEnabled,
          });
          if (data.allowPosExcludeIva) {
            fetch('/api/proxy/categories')
              .then(rCat => (rCat.ok ? rCat.json() : null))
              .then(catData => {
                const list = Array.isArray(catData) ? catData : Array.isArray(catData?.data) ? catData.data : [];
                setCategoryBregaMap(buildCategoryBregaLookup(list));
              })
              .catch(() => {});
          }
          if (data.combosEnabled) {
            fetch('/api/proxy/combos/active')
              .then(r2 => (r2.ok ? r2.json() : null))
              .then(cData => {
                if (cData?.enabled) {
                  setCombosEnabled(true);
                  setActiveCombos(Array.isArray(cData.combos) ? cData.combos : []);
                  setComboCategoryParents(
                    new Map<string, string | null>(Object.entries(cData.categoryParents || {})),
                  );
                  setComboRewardProducts(cData.rewardProducts || {});
                  setComboCategoryNames(cData.categoryNames || {});
                  setComboBrandNames(cData.brandNames || {});
                } else {
                  setCombosEnabled(false);
                }
              })
              .catch(() => { setCombosEnabled(false); })
              .finally(() => setCombosConfigLoaded(true));
          } else {
            setCombosEnabled(false);
            setCombosConfigLoaded(true);
          }
        } else {
          setCombosConfigLoaded(true);
        }
      })
      .catch(() => { setCombosConfigLoaded(true); });
    fetch('/api/proxy/payment-methods')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setPaymentMethods(data);
      })
      .catch(() => {});
  }, []);

  // Contexto actual de evaluación de combos (ref para evitar stale closures en callbacks)
  const comboEvalCtxRef = useRef<ComboEvalOpts>({
    enabled: false,
    combos: [],
    categoryParentMap: new Map(),
    isGroupCompany: false,
  });
  comboEvalCtxRef.current = {
    enabled: combosEnabled,
    combos: activeCombos,
    categoryParentMap: comboCategoryParents,
    isGroupCompany: customerIsGroupCompany,
  };

  const applyCartUpdate = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setCartState((prev) => recomputeCartCombos(updater(prev.items), comboEvalCtxRef.current));
  }, []);

  const clearCart = useCallback(() => {
    setCartState({ items: [], appliedCombos: [], suggestions: [] });
    setAdminDisabledPriceMode(false);
  }, []);

  // Re-evaluar carrito automáticamente si cambia la configuración de combos o el cliente (isGroupCompany)
  useEffect(() => {
    if (!combosConfigLoaded) return;
    setCartState((prev) => {
      if (prev.items.length === 0) {
        return prev.appliedCombos.length === 0 && prev.suggestions.length === 0
          ? prev
          : { items: [], appliedCombos: [], suggestions: [] };
      }
      return recomputeCartCombos(prev.items, {
        enabled: combosEnabled,
        combos: activeCombos,
        categoryParentMap: comboCategoryParents,
        isGroupCompany: customerIsGroupCompany,
      });
    });
  }, [combosConfigLoaded, combosEnabled, activeCombos, comboCategoryParents, customerIsGroupCompany]);

  // Al retomar una pre-factura, los items del backend pueden no traer categoryId/brandId/stock:
  // enriquecemos en paralelo esos metadatos para que el motor de combos (categoría/marca) y stock funcionen al instante.
  const enrichRetakenItemsMetadata = useCallback(
    async (items: CartItem[], rewardCatalog: Record<string, PosRewardProduct>) => {
      const uniqueIds = Array.from(new Set(items.map((i) => i.productId)));
      if (uniqueIds.length === 0) return;

      const metaMap = new Map<
        string,
        {
          categoryId: string | null;
          brandId: string | null;
          code?: string;
          supplierRef?: string | null;
          stock?: number;
          isService?: boolean;
          priceMayor?: number;
          bregaApplies?: boolean;
          costUsd?: number;
          gananciaPct?: number;
          gananciaMayorPct?: number;
          manualPrice?: boolean;
        }
      >();
      const missingIds: string[] = [];

      for (const pid of uniqueIds) {
        const rp = rewardCatalog[pid];
        if (rp) {
          metaMap.set(pid, {
            categoryId: rp.categoryId,
            brandId: rp.brandId,
            code: rp.code,
            supplierRef: rp.supplierRef ?? null,
            isService: rp.isService,
            priceMayor: rp.priceMayor,
            bregaApplies: rp.bregaApplies,
            costUsd: rp.costUsd,
            gananciaPct: rp.gananciaPct,
            gananciaMayorPct: rp.gananciaMayorPct,
            manualPrice: rp.manualPrice,
          });
        } else {
          missingIds.push(pid);
        }
      }

      if (missingIds.length > 0) {
        const fetched = await Promise.all(
          missingIds.map((pid) =>
            fetch(`/api/proxy/products/${pid}`)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
          ),
        );
        for (const p of fetched) {
          if (!p?.id) continue;
          metaMap.set(p.id, {
            categoryId: p.categoryId ?? null,
            brandId: p.brandId ?? null,
            code: p.code || '',
            supplierRef: p.supplierRef ?? null,
            stock: sellableStock(p),
            isService: !!p.isService,
            priceMayor: p.priceMayor,
            bregaApplies: p.bregaApplies,
            costUsd: p.costUsd,
            gananciaPct: p.gananciaPct,
            gananciaMayorPct: p.gananciaMayorPct,
            manualPrice: p.manualPrice,
          });
        }
      }

      if (metaMap.size === 0) return;
      setCartState((prev) => {
        if (prev.items.length === 0) return prev;
        const enriched = prev.items.map((item) => {
          const m = metaMap.get(item.productId);
          if (!m) return item;
          return {
            ...item,
            categoryId: m.categoryId,
            brandId: m.brandId,
            code: item.code || m.code || '',
            supplierRef: item.supplierRef ?? m.supplierRef ?? null,
            stock: m.stock !== undefined ? m.stock : item.stock,
            isService: m.isService !== undefined ? m.isService : item.isService,
            priceMayor: item.priceMayor !== undefined ? item.priceMayor : m.priceMayor,
            bregaApplies: item.bregaApplies !== undefined ? item.bregaApplies : m.bregaApplies,
            costUsd: item.costUsd !== undefined ? item.costUsd : m.costUsd,
            gananciaPct: item.gananciaPct !== undefined ? item.gananciaPct : m.gananciaPct,
            gananciaMayorPct: item.gananciaMayorPct !== undefined ? item.gananciaMayorPct : m.gananciaMayorPct,
            manualPrice: item.manualPrice !== undefined ? item.manualPrice : m.manualPrice,
          };
        });
        return recomputeCartCombos(enriched, comboEvalCtxRef.current);
      });
    },
    [],
  );

  // Cash register selection — check localStorage on mount
  // SELLER role: no cash modal needed, they can't charge
  const isSeller = userRole === 'SELLER';
  // ADMIN/SUPERVISOR entran al POS sin caja (por lo general no cobran; solo ven o cambian
  // precios). Al cobrar eligen una caja abierta disponible. Como el vendedor, no se les
  // fuerza el modal de caja al entrar.
  const canEnterWithoutCash = isSeller || userRole === 'ADMIN' || userRole === 'SUPERVISOR';

  // Abre el modal de cobro reseteando pagos/vuelto (misma accion que el boton "Cobrar").
  const openPayModal = useCallback(() => {
    // Admin/Supervisor pueden estar sin caja: para cobrar primero deben elegir una caja abierta.
    if (!isSeller && !selectedCashRegister) {
      setShowCashModal(true);
      return;
    }
    setPayments([]);
    setChangeMethodId(null);
    setChangeUsdCash(0);
    setPayModalOpen(true);
  }, [isSeller, selectedCashRegister]);

  // Atajo de teclado: F9 abre el cobro (los cajeros ya estan acostumbrados a esa tecla).
  // No aplica a vendedores (no cobran) ni con modales/otros procesos abiertos o carrito vacio.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'F9') return;
      e.preventDefault();
      if (isSeller || processing || cart.length === 0) return;
      if (payModalOpen || creditModalOpen || creditKeyOpen || negStockKeyOpen ||
          showCashModal || advanceModalOpen || showCreateClient || showEditClient || comboOptionsModal) return;
      openPayModal();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isSeller, processing, cart.length, payModalOpen, creditModalOpen, creditKeyOpen,
      negStockKeyOpen, showCashModal, advanceModalOpen, showCreateClient, showEditClient, comboOptionsModal, openPayModal]);

  const fetchCashRegisters = useCallback(async () => {
    try {
      const res = await fetch('/api/proxy/cash-registers/available');
      const data = await res.json();
      if (Array.isArray(data)) setCashRegisters(data);
    } catch {}
    setLoadingCash(false);
  }, []);

  useEffect(() => {
    if (isSeller) { setLoadingCash(false); return; }
    const savedId = localStorage.getItem('selectedCashRegisterId');
    if (savedId) {
      fetch(`/api/proxy/cash-registers/${savedId}`)
        .then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then(data => {
          // Verify register still has open session
          if (data.sessions?.length > 0) {
            setSelectedCashRegister(data);
          } else {
            localStorage.removeItem('selectedCashRegisterId');
            if (!canEnterWithoutCash) setShowCashModal(true);
            fetchCashRegisters();
          }
          setLoadingCash(false);
        })
        .catch(() => { localStorage.removeItem('selectedCashRegisterId'); if (!canEnterWithoutCash) setShowCashModal(true); fetchCashRegisters(); });
    } else if (canEnterWithoutCash) {
      // Admin/Supervisor: entran sin caja; se cargan las cajas abiertas por si van a cobrar.
      fetchCashRegisters();
      setLoadingCash(false);
    } else {
      setShowCashModal(true);
      fetchCashRegisters();
    }
  }, [fetchCashRegisters, isSeller, canEnterWithoutCash]);

  function selectCashRegister(cr: any) {
    setSelectedCashRegister(cr);
    localStorage.setItem('selectedCashRegisterId', cr.id);
    setShowCashModal(false);
    // Al cambiar de caja, reactivar el modo automático correspondiente (fiscal -> brecha, no fiscal -> sin IVA)
    setAdminDisabledPriceMode(false);
  }

  // Si cambia la caja seleccionada, restaurar el modo automático correspondiente a la nueva caja.
  useEffect(() => {
    setAdminDisabledPriceMode(false);
  }, [selectedCashRegister?.id]);

  async function openCashSession(cashRegisterId: string) {
    try {
      const res = await fetch(`/api/proxy/cash-registers/${cashRegisterId}/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          openingBalanceUsd: parseFloat(openingBalanceUsd) || 0,
          openingBalanceBs: parseFloat(openingBalanceBs) || 0,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al abrir sesion');
      }
      setOpeningBalanceUsd('');
      setOpeningBalanceBs('');
      setOpeningCashId(null);
      await fetchCashRegisters();
      const detail = await fetch(`/api/proxy/cash-registers/${cashRegisterId}`).then(r => r.json());
      selectCashRegister(detail);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  // Load pre-invoice if invoiceId is provided
  useEffect(() => {
    if (!invoiceId) return;
    setLoadingInvoice(true);
    fetch(`/api/proxy/invoices/${invoiceId}`)
      .then(r => r.json())
      .then(data => {
        if (data?.items) {
          setExistingInvoiceId(data.id);
          const wasExcludeIva = !!data.excludeIva;
          const wasApplyBrecha = !!data.applyBrecha;
          // Solo ADMIN conserva una excepción manual si la pre-factura venía sin el ajuste de la caja actual;
          // para los demás roles siempre se aplica el modo automático de la caja seleccionada.
          if (canRoleTogglePosPriceMode(userRole)) {
            const isFiscalReg = selectedCashRegister?.serie?.isFiscal === true;
            const isExemptReg = selectedCashRegister?.serie?.isVatExempt === true;
            if (isFiscalReg) {
              setAdminDisabledPriceMode(!wasApplyBrecha && !wasExcludeIva);
            } else if (!isExemptReg) {
              setAdminDisabledPriceMode(!wasExcludeIva && !wasApplyBrecha);
            } else {
              setAdminDisabledPriceMode(false);
            }
          } else {
            setAdminDisabledPriceMode(false);
          }
          const loadedItems: CartItem[] = data.items.map((item: any, idx: number) => {
            const catalogIvaType = item.productIvaType || item.ivaType || 'GENERAL';
            const storedIvaRate = IVA_RATES[item.ivaType] || 0;
            const storedPriceWithIva = wasExcludeIva
              ? netToInternalPriceWithIva(item.unitPrice, catalogIvaType)
              : Math.round(item.unitPrice * (1 + storedIvaRate) * 100) / 100;
            const isReward = item.comboRole === 'REWARD';
            const originalPrice =
              item.priceDetal != null
                ? item.priceDetal
                : isReward && item.comboOriginalPriceUsd != null
                  ? item.comboOriginalPriceUsd
                  : storedPriceWithIva;
            const priceWithIva = isReward
              ? storedPriceWithIva
              : item.priceDetal != null && !item.priceOverridden
                ? item.priceDetal
                : storedPriceWithIva;
            return {
              lineKey: `${item.productId}::${item.comboRole ?? 'LOADED'}::${item.comboId ?? 'none'}::${idx + 1}`,
              productId: item.productId,
              code: item.productCode || '',
              supplierRef: item.supplierRef || null,
              name: item.productName,
              unitPrice: priceWithIva,
              originalPrice,
              priceMayor: item.priceMayor ?? undefined,
              bregaApplies: item.productBregaApplies !== undefined ? !!item.productBregaApplies : undefined,
              costUsd: item.productCostUsd ?? undefined,
              gananciaPct: item.productGananciaPct ?? undefined,
              gananciaMayorPct: item.productGananciaMayorPct ?? undefined,
              manualPrice: item.productManualPrice ?? undefined,
              quantity: item.quantity,
              ivaType: catalogIvaType,
              stock: 999,
              priceOverridden: isReward ? false : (item.priceOverridden || false),
              discountPct: item.discountPct || 0,
              isService: item.productIsService ?? false,
              categoryId: item.productCategoryId ?? item.categoryId ?? null,
              brandId: item.brandId ?? null,
              comboId: item.comboId ?? null,
              comboName: item.comboName ?? null,
              comboRole: item.comboRole ?? null,
              comboOriginalPriceUsd: item.comboOriginalPriceUsd ?? null,
            };
          });
          if (data.customer) {
            setCustomerId(data.customer.id);
            setCustomerName(data.customer.name);
            setCustomerRif(fmtCustomerRif(data.customer));
            setCustomerIsGroupCompany(!!data.customer.isGroupCompany);
            comboEvalCtxRef.current = {
              ...comboEvalCtxRef.current,
              isGroupCompany: !!data.customer.isGroupCompany,
            };
          }
          if (data.exchangeRate) setExchangeRate(data.exchangeRate);
          setCartState({ items: loadedItems, appliedCombos: [], suggestions: [] });
          void enrichRetakenItemsMetadata(loadedItems, comboRewardProducts);
        }
      })
      .finally(() => setLoadingInvoice(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  // Fetch pending invoices count (polling every 30s)
  const fetchPending = useCallback(async () => {
    try {
      const [pendRes, reservedRes] = await Promise.all([
        fetch('/api/proxy/invoices/pending?today=true'),
        fetch('/api/proxy/invoices/reserved-stock'),
      ]);
      const data = await pendRes.json();
      if (Array.isArray(data)) {
        setPendingInvoices(data);
        setPendingCount(data.length);
      }
      if (reservedRes.ok) {
        const map = await reservedRes.json();
        if (map && typeof map === 'object') setReservedStock(map);
      }
    } catch {}
  }, []);

  // Desde "Pedidos de clientes" -> "Abrir en el POS": retomar (y BLOQUEAR) esa factura en espera.
  useEffect(() => {
    if (!retakeParam) return;
    retakeInvoice({ id: retakeParam });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retakeParam]);

  useEffect(() => {
    fetchPending();
    const interval = setInterval(fetchPending, 30000);
    return () => clearInterval(interval);
  }, [fetchPending]);

  // Product search with debounce
  const handleProductSearch = useCallback((query: string) => {
    setSearchQuery(query);
    setProductHighlight(0);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!query.trim()) { setSearchResults([]); setSearchTotal(0); return; }
    searchTimeout.current = setTimeout(async () => {
      setSearching(true);
      try {
        // Tope alto (no 10): el cajero scrollea todos los resultados de su busqueda.
        // 500 = "todos" para cualquier busqueda real; protege de pintar miles si el termino es muy generico.
        const res = await fetch(`/api/proxy/products?search=${encodeURIComponent(query)}&limit=500&onSaleFirst=true`);
        const data = await res.json();
        setSearchResults(data.data || []);
        setSearchTotal(data.total || 0);
        setProductHighlight(0);
      } catch {} finally {
        setSearching(false);
      }
    }, 300);
  }, []);

  // Customer search
  useEffect(() => {
    setCustomerHighlight(0);
    if (!customerSearch.trim()) { setCustomerResults([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/proxy/customers?search=${encodeURIComponent(customerSearch)}&limit=50&isActive=true`);
        const data = await res.json();
        setCustomerResults(data.data || []);
        setCustomerHighlight(0);
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [customerSearch]);

  // Check for duplicate RIF in client form
  useEffect(() => {
    const rif = clientForm.rif?.replace(/[-\s]/g, '') || '';
    if (rif.length < 5) { setClientRifWarning(''); setClientRifMatch(null); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/proxy/customers?search=${encodeURIComponent(rif)}&limit=50&isActive=true`);
        const data = await res.json();
        const match = (data.data || []).find((c: any) =>
          c.id !== customerId
          && c.rif && c.rif.replace(/[-\s]/g, '').toUpperCase() === rif.toUpperCase()
          && c.documentType === clientForm.documentType
        );
        setClientRifWarning(match ? `Ya existe un cliente con este documento: ${match.name}` : '');
        setClientRifMatch(match || null);
      } catch { setClientRifWarning(''); setClientRifMatch(null); }
    }, 500);
    return () => clearTimeout(t);
  }, [clientForm.rif, clientForm.documentType, customerId]);

  // Fetch credit balance when customer changes
  const refreshCreditBalance = useCallback(() => {
    if (!customerId) { setCreditBalance(null); return; }
    fetch(`/api/proxy/customers/${customerId}/credit-balance`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setCreditBalance(data); })
      .catch(() => setCreditBalance(null));
  }, [customerId]);

  useEffect(() => { refreshCreditBalance(); }, [refreshCreditBalance]);

  // Fetch contribuyente especial / cliente default / empresa del grupo + dias de credito when customer changes
  useEffect(() => {
    if (!customerId) {
      setCustomerIsSpecial(false);
      setCustomerIsDefault(false);
      setCustomerIsGroupCompany(false);
      setCreditDays(30);
      setAdminCreditDays(30);
      return;
    }
    fetch(`/api/proxy/customers/${customerId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setCustomerIsSpecial(!!data.isSpecialTaxpayer);
          setCustomerIsDefault(!!data.isDefault);
          setCustomerIsGroupCompany(!!data.isGroupCompany);
          const days = data.creditDays ?? 0; // dias fijos definidos por administracion
          setCreditDays(days);
          setAdminCreditDays(days);
        }
      })
      .catch(() => { /* ignore */ });
  }, [customerId]);

  // Estado de credito del cliente (cupo disponible + vencidos) para el flujo de credito
  useEffect(() => {
    if (!customerId) { setCreditStatus(null); return; }
    fetch(`/api/proxy/receivables/customer/${customerId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setCreditStatus({ availableCredit: data.availableCredit ?? 0, totalOverdue: data.totalOverdue ?? 0 }); })
      .catch(() => setCreditStatus(null));
  }, [customerId]);

  const toggleSpecialTaxpayer = async () => {
    if (!customerId || customerIsDefault) return;
    const newValue = !customerIsSpecial;
    setCustomerIsSpecial(newValue); // optimista
    try {
      const res = await fetch(`/api/proxy/customers/${customerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isSpecialTaxpayer: newValue }),
      });
      if (!res.ok) setCustomerIsSpecial(!newValue); // revertir
    } catch {
      setCustomerIsSpecial(!newValue);
    }
  };

  async function submitAdvance() {
    if (!customerId || !advanceAmount || !advanceMethodId) return;
    const posSessionId = selectedCashRegister?.sessions?.[0]?.id;
    if (!posSessionId) {
      setMessage({ type: 'error', text: 'No hay sesion de caja abierta' });
      return;
    }
    setSavingAdvance(true);
    try {
      const res = await fetch('/api/proxy/customer-advances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          amountUsd: Number(advanceAmount),
          methodId: advanceMethodId,
          cashSessionId: posSessionId,
          reference: advanceReference || undefined,
          notes: advanceNotes || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Error al registrar anticipo');
      }
      setMessage({ type: 'success', text: 'Anticipo registrado exitosamente' });
      setAdvanceModalOpen(false);
      setAdvanceAmount('');
      setAdvanceAmountBs('');
      setAdvanceMethodId('');
      setAdvanceReference('');
      setAdvanceNotes('');
      refreshCreditBalance();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSavingAdvance(false);
    }
  }

  // Agrega de verdad al carrito (sin el aviso de stock). Lo llaman addToCart (tras pasar
  // el aviso) y el onConfirm del modal de aviso.
  function doAddToCart(product: any, authorizedNegative = false, clearSearch = true) {
    const stockQty = sellableStock(product);
    applyCartUpdate(prev => {
      const existingIdx = prev.findIndex(
        i => i.productId === product.id && !i.priceOverridden && (i.discountPct || 0) === 0,
      );
      if (existingIdx >= 0) {
        return prev.map((i, idx) =>
          idx === existingIdx
            ? {
                ...i,
                quantity: roundQty2(i.quantity + 1),
                authorizedNegative: i.authorizedNegative || authorizedNegative,
                supplierRef: i.supplierRef ?? product.supplierRef ?? null,
                categoryId: i.categoryId ?? product.categoryId ?? null,
                brandId: i.brandId ?? product.brandId ?? null,
              }
            : i,
        );
      }
      return [{
        lineKey: `${product.id}::NEW::${Date.now()}`,
        productId: product.id,
        code: product.code || '',
        supplierRef: product.supplierRef || null,
        name: product.name,
        unitPrice: product.priceDetal,
        originalPrice: product.priceDetal,
        priceMayor: product.priceMayor ?? undefined,
        bregaApplies: product.bregaApplies !== undefined ? !!product.bregaApplies : true,
        costUsd: product.costUsd ?? 0,
        gananciaPct: product.gananciaPct ?? 0,
        gananciaMayorPct: product.gananciaMayorPct ?? 0,
        manualPrice: !!product.manualPrice,
        quantity: 1,
        ivaType: product.ivaType || 'GENERAL',
        stock: stockQty,
        priceOverridden: false,
        discountPct: 0,
        authorizedNegative,
        isService: !!product.isService,
        categoryId: product.categoryId ?? null,
        brandId: product.brandId ?? null,
      }, ...prev];
    });
    if (clearSearch) {
      setSearchQuery('');
      setSearchResults([]);
      setSearchTotal(0);
    }
  }

  function addToCart(product: any, authorizedNegative = false, clearSearch = true) {
    // Bloqueado para la venta: se muestra en el POS pero no se puede facturar.
    if (product.saleBlocked) {
      setMessage({ type: 'error', text: `"${product.name}" esta bloqueado para la venta` });
      return;
    }
    // La maquina fiscal rechaza articulos en 0 -> no dejar agregarlos al carrito
    if (product.priceDetal == null || product.priceDetal <= 0) {
      setMessage({ type: 'error', text: `"${product.name}" no tiene precio (esta en 0). Configurale un precio antes de venderlo: la maquina fiscal rechaza articulos en 0.` });
      return;
    }
    const stockQty = sellableStock(product);
    // Los servicios (flete, mano de obra...) no manejan inventario: nunca se bloquean por stock.
    const blockNoStock = companyConfig?.allowNegativeStock === false && !product.isService;

    // Bloquea sin stock SALVO que un supervisor lo haya autorizado (clave dinamica)
    if (blockNoStock && stockQty <= 0 && !authorizedNegative) return;

    // Aviso SUAVE (no bloquea) contra el disponible = stock - reservado. No aplica a
    // servicios ni cuando ya se autorizo el negativo con clave. El usuario decide.
    if (!product.isService && !authorizedNegative) {
      const available = stockQty - (reservedStock[product.id] || 0);
      const currentProductQty = cart
        .filter(i => i.productId === product.id)
        .reduce((sum, i) => sum + i.quantity, 0);
      const resultQty = roundQty2(currentProductQty + 1);
      if (resultQty > available) {
        setStockWarn({
          name: product.name,
          available,
          requested: resultQty,
          onConfirm: () => { setStockWarn(null); doAddToCart(product, authorizedNegative, clearSearch); },
        });
        return;
      }
    }

    doAddToCart(product, authorizedNegative, clearSearch);
  }

  // Convierte un PosRewardProduct (del endpoint /combos/active, donde stock ya descuenta reservado)
  // a un producto compatible con addToCart / pickProduct.
  function rewardProductToCartInput(rp: PosRewardProduct) {
    const reserved = reservedStock[rp.id] || 0;
    return {
      id: rp.id,
      code: rp.code,
      supplierRef: rp.supplierRef ?? null,
      name: rp.name,
      priceDetal: rp.priceDetal,
      priceMayor: rp.priceMayor,
      ivaType: rp.ivaType,
      bregaApplies: rp.bregaApplies,
      costUsd: rp.costUsd,
      gananciaPct: rp.gananciaPct,
      gananciaMayorPct: rp.gananciaMayorPct,
      manualPrice: rp.manualPrice,
      categoryId: rp.categoryId,
      brandId: rp.brandId,
      isService: rp.isService,
      saleBlocked: false,
      // rp.stock ya viene descontando reservado; sumamos reserved para que sellableStock - reserved === rp.stock
      stock: [{ quantity: rp.stock + reserved, warehouse: { countsForSale: true } }],
    };
  }

  function addSuggestedProduct(product: any, closeOptionsModal = false) {
    const prodStock = sellableStock(product);
    const blockNoStock = companyConfig?.allowNegativeStock === false && prodStock <= 0 && !product.isService;
    if (blockNoStock) {
      setNegKeyProduct(product);
      if (closeOptionsModal) setComboOptionsModal(null);
      return;
    }
    addToCart(product, false, false);
    if (closeOptionsModal) setComboOptionsModal(null);
  }

  async function openComboOptionsModal(suggestion: ComboSuggestion) {
    setComboOptionsModal(suggestion);
    setComboOptionsSearch('');
    setComboOptionsProducts([]);

    // Caso 1: lista explícita de productos beneficio — usar catálogo ya cargado en comboRewardProducts
    if (suggestion.rewardProductIds.length > 0) {
      const list = suggestion.rewardProductIds
        .map((id) => comboRewardProducts[id])
        .filter((rp): rp is PosRewardProduct => !!rp)
        .filter((rp) => rp.priceDetal > 0 && computePromoPrice(rp.priceDetal, suggestion) !== null)
        .map((rp) => rewardProductToCartInput(rp));
      setComboOptionsProducts(list);
      setComboOptionsLoading(false);
      return;
    }

    // Caso 2: por categoría y/o marca — consultar /api/proxy/products (incluyendo subcategorías hijas)
    setComboOptionsLoading(true);
    try {
      const catIds = suggestion.rewardCategoryId
        ? expandCategoryDescendants(suggestion.rewardCategoryId, comboCategoryParents)
        : [null];

      const responses = await Promise.all(
        catIds.map((catId) => {
          const params = new URLSearchParams({ limit: '100', inStock: 'true' });
          if (catId) params.set('categoryId', catId);
          if (suggestion.rewardBrandId) params.set('brandId', suggestion.rewardBrandId);
          return fetch(`/api/proxy/products?${params.toString()}`)
            .then((r) => (r.ok ? r.json() : { data: [] }))
            .catch(() => ({ data: [] }));
        }),
      );

      const seen = new Set<string>();
      const combined: any[] = [];
      for (const res of responses) {
        const rows = Array.isArray(res?.data) ? res.data : [];
        for (const p of rows) {
          if (!p?.id || seen.has(p.id)) continue;
          if (p.saleBlocked || !p.priceDetal || p.priceDetal <= 0) continue;
          if (computePromoPrice(p.priceDetal, suggestion) === null) continue;
          seen.add(p.id);
          combined.push(p);
        }
      }
      combined.sort((a, b) => a.priceDetal - b.priceDetal);
      setComboOptionsProducts(combined);
    } finally {
      setComboOptionsLoading(false);
    }
  }

  // Selecciona un producto de los resultados (click o Enter): sin stock -> venta perdida,
  // con stock -> al carrito. Mismo comportamiento que el listado desktop.
  function pickProduct(product: any) {
    if (product.saleBlocked) {
      setMessage({ type: 'error', text: `"${product.name}" esta bloqueado para la venta` });
      return;
    }
    const prodStock = sellableStock(product);
    const blockNoStock = companyConfig?.allowNegativeStock === false && prodStock <= 0 && !product.isService;
    if (blockNoStock) {
      setLostSalePreset({ id: product.id, code: product.code, name: product.name });
      setShowLostSale(true);
    } else {
      addToCart(product);
    }
  }

  function pickCustomer(c: any) {
    setCustomerId(c.id);
    setCustomerName(c.name);
    setCustomerRif(fmtCustomerRif(c));
    setCustomerIsGroupCompany(!!c.isGroupCompany);
    setCustomerSearch('');
    setCustomerResults([]);
    setShowCustomerSearch(false);
    // Recordatorio: si el cliente (real, no el por defecto) no tiene direccion/telefono, invitar a agregarlo.
    // La direccion solo se exige si la empresa activo el flag requireCustomerAddress (opt-in).
    // Se prioriza el aviso de direccion para no encimar dos modales a la vez.
    const isDefault = c.id === companyConfig?.defaultCustomerId || c.isDefault;
    const needAddress = companyConfig?.requireCustomerAddress && !isDefault && !String(c.address || '').trim();
    const needPhone = !isDefault && !String(c.phone || '').trim();
    if (needAddress) {
      setShowAddressReminder(true);
    } else if (needPhone) {
      setShowPhoneReminder(true);
    }
  }

  function applyQuantity(lineKey: string, newQty: number) {
    applyCartUpdate(prev => prev.map(i => i.lineKey === lineKey ? { ...i, quantity: newQty } : i));
  }

  function updateQuantity(lineKey: string, delta: number) {
    const item = cart.find(i => i.lineKey === lineKey);
    if (!item) return;
    const newQty = Math.max(0.01, roundQty2(item.quantity + delta));
    // Aviso suave al SUBIR por encima del disponible (no en servicios ni al bajar).
    if (delta > 0 && !item.isService) {
      const available = item.stock - (reservedStock[item.productId] || 0);
      const otherQty = cart
        .filter(i => i.productId === item.productId && i.lineKey !== lineKey)
        .reduce((sum, i) => sum + i.quantity, 0);
      const totalRequested = roundQty2(otherQty + newQty);
      if (totalRequested > available) {
        setStockWarn({ name: item.name, available, requested: totalRequested,
          onConfirm: () => { setStockWarn(null); applyQuantity(lineKey, newQty); } });
        return;
      }
    }
    applyQuantity(lineKey, newQty);
  }

  function setQuantity(lineKey: string, qty: number) {
    const item = cart.find(i => i.lineKey === lineKey);
    if (!item) return;
    const newQty = Math.max(0.01, roundQty2(qty));
    // Aviso suave si excede el disponible y ademas AUMENTA (evita re-avisar al bajar).
    if (!item.isService && newQty > item.quantity) {
      const available = item.stock - (reservedStock[item.productId] || 0);
      const otherQty = cart
        .filter(i => i.productId === item.productId && i.lineKey !== lineKey)
        .reduce((sum, i) => sum + i.quantity, 0);
      const totalRequested = roundQty2(otherQty + newQty);
      if (totalRequested > available) {
        setStockWarn({ name: item.name, available, requested: totalRequested,
          onConfirm: () => { setStockWarn(null); applyQuantity(lineKey, newQty); } });
        return;
      }
    }
    applyQuantity(lineKey, newQty);
  }

  function confirmPriceOverride(lineKey: string) {
    const val = parseFloat(editingPriceValue);
    // No permitir precio 0 (la maquina fiscal lo rechaza)
    if (!isNaN(val) && val <= 0) {
      setMessage({ type: 'error', text: 'El precio no puede quedar en 0: la maquina fiscal rechaza articulos en 0.' });
      return;
    }
    if (!isNaN(val) && val > 0) {
      applyCartUpdate(prev =>
        prev.map(i => {
          if (i.lineKey !== lineKey || i.comboRole === 'REWARD') return i;
          if (isExcludeIvaActive) {
            const origNet = stripIvaUnitPrice(i.originalPrice, i.ivaType);
            const isOverridden = Math.abs(val - origNet) > 0.001;
            return {
              ...i,
              unitPrice: isOverridden ? netToInternalPriceWithIva(val, i.ivaType) : i.originalPrice,
              priceOverridden: isOverridden,
            };
          }
          if (isApplyBrechaActive) {
            const forced = computeItemForcedBrega(i, i.originalPrice);
            const isOverridden = Math.abs(val - forced.priceWithBrega) > 0.001;
            return {
              ...i,
              unitPrice: isOverridden ? val : i.originalPrice,
              priceOverridden: isOverridden,
            };
          }
          return {
            ...i,
            unitPrice: val,
            priceOverridden: Math.abs(val - i.originalPrice) > 0.001,
          };
        }),
      );
    }
    setEditingPriceItemId(null);
  }

  function removeItem(lineKey: string) {
    if (editingPriceItemId === lineKey) setEditingPriceItemId(null);
    applyCartUpdate(prev => prev.filter(i => i.lineKey !== lineKey));
  }

  // Aplica el mismo descuento a las lineas editables del carrito (las lineas REWARD de combo
  // conservan su precio promocional cuando se aplica un % > 0; con 0 se limpia en todas).
  function applyBulkDiscount(pct: number) {
    if (pct > 90) setMessage({ type: 'error', text: 'El descuento maximo permitido es 90%.' });
    const clamped = Math.min(90, Math.max(0, pct));
    applyCartUpdate(prev =>
      prev.map(i =>
        clamped > 0 && i.comboRole === 'REWARD'
          ? i
          : { ...i, discountPct: clamped },
      ),
    );
  }

  // Calculate totals — priceDetal includes IVA, extract base for proper breakdown
  const serieIsVatExempt = selectedCashRegister?.serie?.isVatExempt === true;
  const serieIsFiscal = selectedCashRegister?.serie?.isFiscal === true;
  const bregaGlobalPct = Number(companyConfig?.bregaGlobalPct || 0);
  const canUsePosPriceMode =
    !!companyConfig?.allowPosExcludeIva && canRoleExcludeIva(userRole);
  const canTogglePosPriceMode = canRoleTogglePosPriceMode(userRole);
  const showExcludeIvaToggle = canUsePosPriceMode && !serieIsFiscal && !serieIsVatExempt;
  const showApplyBrechaToggle = canUsePosPriceMode && serieIsFiscal;
  const effectiveAdminOverrideOff = canTogglePosPriceMode && adminDisabledPriceMode;
  const isExcludeIvaActive = showExcludeIvaToggle && !effectiveAdminOverrideOff;
  const isApplyBrechaActive = showApplyBrechaToggle && !effectiveAdminOverrideOff;
  const effectiveNoIva = serieIsVatExempt || isExcludeIvaActive;

  const computeItemForcedBrega = (item: CartItem, basePriceOverride?: number) => {
    const basePrice = basePriceOverride ?? item.unitPrice;
    if (item.priceOverridden && basePriceOverride === undefined) {
      return { priceWithBrega: basePrice, appliedExtraBregaPct: 0 };
    }
    // En combos de precio fijo (REWARD), no se altera el precio promocional fijo ya calculado
    if (item.comboRole === 'REWARD') {
      return { priceWithBrega: basePrice, appliedExtraBregaPct: 0 };
    }
    const isMayorPrice =
      item.priceMayor != null &&
      Math.abs(basePrice - item.priceMayor) < 0.005 &&
      Math.abs(item.priceMayor - item.originalPrice) >= 0.005;
    const catBregaPct = item.categoryId ? (categoryBregaMap.get(item.categoryId) ?? 0) : 0;
    return computePosForcedBregaPrice({
      basePrice,
      costUsd: item.costUsd,
      gananciaPct: item.gananciaPct,
      gananciaMayorPct: item.gananciaMayorPct,
      priceType: isMayorPrice ? 'MAYOR' : 'DETAL',
      ivaType: item.ivaType,
      manualPrice: item.manualPrice,
      isService: item.isService,
      bregaApplies: item.bregaApplies,
      categoryBregaPct: catBregaPct,
      bregaGlobalPct,
    });
  };

  const getItemBrechaInfo = (item: CartItem) =>
    isApplyBrechaActive
      ? computeItemForcedBrega(item)
      : { priceWithBrega: item.unitPrice, appliedExtraBregaPct: 0 };

  const getDisplayUnitPrice = (item: CartItem) => {
    if (isExcludeIvaActive) return stripIvaUnitPrice(item.unitPrice, item.ivaType);
    if (isApplyBrechaActive) return computeItemForcedBrega(item).priceWithBrega;
    return item.unitPrice;
  };

  let brechaAffectedCount = 0;
  const ivaByType: Record<string, number> = {};
  const productQtyMap = new Map<string, number>();
  let subtotalUsd = 0;
  let subtotalBsAccum = 0;
  let ivaBsAccum = 0;
  cart.forEach(i => {
    productQtyMap.set(i.productId, roundQty2((productQtyMap.get(i.productId) || 0) + i.quantity));
    const brechaInfo = getItemBrechaInfo(i);
    if (brechaInfo.appliedExtraBregaPct > 0) brechaAffectedCount++;
    const effectivePriceWithIva = isApplyBrechaActive ? brechaInfo.priceWithBrega : i.unitPrice;
    const originalRate = IVA_RATES[i.ivaType] || 0;
    const effectiveRate = effectiveNoIva ? 0 : originalRate;
    const discountMultiplier = 1 - (i.discountPct || 0) / 100;
    // Always extract base using original product IVA rate (priceDetal includes IVA).
    // Con "Quitar IVA" activo se redondea la unidad neta a 2 decimales (ej. $9.40 -> $8.10)
    // para que precioUnitario × cantidad cuadre exacto con lo mostrado en pantalla y el API.
    const baseUnitPrice = isExcludeIvaActive
      ? stripIvaUnitPrice(i.unitPrice, i.ivaType)
      : effectivePriceWithIva / (1 + originalRate);
    const basePrice = baseUnitPrice * discountMultiplier;
    const lineSubtotal = basePrice * i.quantity;
    const iva = lineSubtotal * effectiveRate;
    subtotalUsd += lineSubtotal;
    const effectiveIvaType = effectiveNoIva ? 'EXEMPT' : i.ivaType;
    ivaByType[effectiveIvaType] = (ivaByType[effectiveIvaType] || 0) + iva;
    // Bs driven: calculate from rounded Bs subtotal to match fiscal printer
    const lineSubtotalBs = Math.round(lineSubtotal * exchangeRate * 100) / 100;
    const lineIvaBs = Math.round(lineSubtotalBs * effectiveRate * 100) / 100;
    subtotalBsAccum += lineSubtotalBs;
    ivaBsAccum += lineIvaBs;
  });
  const totalIva = Object.values(ivaByType).reduce((s, v) => s + v, 0);
  const totalUsd = subtotalUsd + totalIva;
  const totalBs = Math.round((subtotalBsAccum + ivaBsAccum) * 100) / 100;

  // Control contextual en cabecera del carrito (opt-in CompanyConfig.allowPosExcludeIva):
  // - Caja NO fiscal (no exenta): "Quitar IVA" activo automáticamente
  // - Caja FISCAL: "Agregar brecha" activo automáticamente
  // - Únicamente ADMIN puede desactivarlo en una factura puntual; los demás roles lo ven bloqueado.
  const renderExcludeIvaToggle = (compact = false) => {
    if (showApplyBrechaToggle) {
      return (
        <div className={compact ? 'px-3 pt-2' : 'px-3 pt-2.5'}>
          <button
            type="button"
            role="switch"
            aria-checked={isApplyBrechaActive}
            disabled={!canTogglePosPriceMode}
            onClick={() => {
              if (!canTogglePosPriceMode) return;
              setAdminDisabledPriceMode(prev => !prev);
              setEditingPriceItemId(null);
            }}
            title={
              !canTogglePosPriceMode
                ? 'Activo automáticamente en cajas fiscales · Solo un administrador puede desactivarlo'
                : isApplyBrechaActive
                  ? 'Haz clic para desactivar la brecha adicional solo en esta factura (Admin)'
                  : 'Haz clic para reactivar "Agregar brecha" en esta factura'
            }
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-all ${
              !canTogglePosPriceMode ? 'cursor-default' : ''
            } ${
              isApplyBrechaActive
                ? 'bg-sky-500/15 border-sky-500/50 text-sky-200 shadow-sm shadow-sky-500/10'
                : 'bg-slate-800/60 border-slate-700/70 text-slate-300 hover:border-sky-500/40 hover:bg-slate-800'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span>{isApplyBrechaActive ? 'Brecha activa' : 'Agregar brecha (desactivado)'}</span>
                {bregaGlobalPct > 0 && (
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full border ${
                    isApplyBrechaActive
                      ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                      : 'bg-slate-700/60 text-slate-400 border-slate-600/60'
                  }`}>
                    +{bregaGlobalPct}%
                  </span>
                )}
              </div>
              <p className={`text-[10px] leading-tight mt-0.5 ${isApplyBrechaActive ? 'text-sky-300/80' : 'text-slate-500'}`}>
                {!canTogglePosPriceMode
                  ? brechaAffectedCount > 0
                    ? `Automático · Aplicada a ${brechaAffectedCount} ${brechaAffectedCount === 1 ? 'artículo' : 'artículos'} sin brecha (solo Admin puede desactivar)`
                    : 'Automático en caja fiscal · Solo Admin puede desactivar'
                  : isApplyBrechaActive
                    ? brechaAffectedCount > 0
                      ? `Brecha aplicada a ${brechaAffectedCount} ${brechaAffectedCount === 1 ? 'artículo' : 'artículos'} sin brecha (los que ya tienen no se duplican)`
                      : 'Activo automáticamente · Ningún artículo del carrito requería brecha adicional'
                    : 'Desactivado manualmente por Admin para esta factura'}
              </p>
            </div>
            {canTogglePosPriceMode ? (
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  isApplyBrechaActive ? 'bg-sky-500' : 'bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    isApplyBrechaActive ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-[10px] font-semibold text-sky-200">
                <Lock size={10} /> Auto
              </span>
            )}
          </button>
        </div>
      );
    }

    if (!showExcludeIvaToggle) return null;
    return (
      <div className={compact ? 'px-3 pt-2' : 'px-3 pt-2.5'}>
        <button
          type="button"
          role="switch"
          aria-checked={isExcludeIvaActive}
          disabled={!canTogglePosPriceMode}
          onClick={() => {
            if (!canTogglePosPriceMode) return;
            setAdminDisabledPriceMode(prev => !prev);
            setEditingPriceItemId(null);
          }}
          title={
            !canTogglePosPriceMode
              ? 'Activo automáticamente en cajas no fiscales · Solo un administrador puede desactivarlo'
              : isExcludeIvaActive
                ? 'Haz clic para volver a los precios con IVA solo en esta factura (Admin)'
                : 'Haz clic para reactivar "Quitar IVA" en esta factura'
          }
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-all ${
            !canTogglePosPriceMode ? 'cursor-default' : ''
          } ${
            isExcludeIvaActive
              ? 'bg-amber-500/15 border-amber-500/50 text-amber-200 shadow-sm shadow-amber-500/10'
              : 'bg-slate-800/60 border-slate-700/70 text-slate-300 hover:border-amber-500/40 hover:bg-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span>{isExcludeIvaActive ? 'Sin IVA activo' : 'Quitar IVA (desactivado)'}</span>
            </div>
            <p className={`text-[10px] leading-tight mt-0.5 ${isExcludeIvaActive ? 'text-amber-300/80' : 'text-slate-500'}`}>
              {!canTogglePosPriceMode
                ? 'Automático · Precios netos sin IVA ($0,00 IVA · solo Admin puede desactivar)'
                : isExcludeIvaActive
                  ? 'Precios netos sin IVA · Factura exenta ($0,00 IVA)'
                  : 'Desactivado manualmente por Admin para esta factura'}
            </p>
          </div>
          {canTogglePosPriceMode ? (
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                isExcludeIvaActive ? 'bg-amber-500' : 'bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  isExcludeIvaActive ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-semibold text-amber-200">
              <Lock size={10} /> Auto
            </span>
          )}
        </button>
      </div>
    );
  };

  // IGTF (solo caja fiscal): 3% sobre la divisa que REALMENTE paga la factura, NO el vuelto.
  // Base = min(divisa pagada, total bienes+IVA - lo cubierto por otros metodos), topada al total.
  const divisaPaidUsdForIgtf = payments.filter(p => p.isDivisa).reduce((s, p) => s + Number(p.amountUsd || 0), 0);
  const nonDivisaPaidUsdForIgtf = payments.filter(p => !p.isDivisa).reduce((s, p) => s + Number(p.amountUsd || 0), 0);
  const igtfBaseUsd = Math.max(0, Math.min(divisaPaidUsdForIgtf, totalUsd - nonDivisaPaidUsdForIgtf));
  const isIGTFApplicable = companyConfig?.isIGTFContributor && selectedCashRegister?.serie?.isFiscal && igtfBaseUsd > 0;
  const igtfUsd = isIGTFApplicable
    ? Math.round(igtfBaseUsd * ((companyConfig?.igtfPct || 3) / 100) * 100) / 100
    : 0;
  const igtfBs = Math.round(igtfUsd * exchangeRate * 100) / 100;
  const grandTotalUsd = totalUsd + igtfUsd;
  const grandTotalBs = totalBs + igtfBs;

  // Payment calculations
  const totalPaidUsd = payments.reduce((s, p) => s + p.amountUsd, 0);
  const remaining = Math.round((grandTotalUsd - totalPaidUsd) * 100) / 100;
  const totalPaidBs = payments.reduce((s, p) => s + p.amountBs, 0);
  const remainingBs = Math.round((grandTotalBs - totalPaidBs) * 100) / 100;

  // Change (vuelto) calculation: hay vuelto cuando lo pagado supera el total Y el excedente
  // viene de la divisa. Cubre pagos MIXTOS (Cashea/Crediagro financian el resto + el cliente
  // paga la inicial en efectivo y da de mas): el sobrepago se mide contra lo que falta por
  // cobrar (total - lo cubierto por otros metodos), no contra el total completo.
  const totalPaidDivisaUsd = payments
    .filter(p => p.isDivisa)
    .reduce((s, p) => s + p.amountUsd, 0);
  const nonDivisaPaidUsdForChange = payments
    .filter(p => !p.isDivisa)
    .reduce((s, p) => s + Number(p.amountUsd || 0), 0);
  const hasOverpay =
    totalPaidUsd > grandTotalUsd + 0.01 &&
    nonDivisaPaidUsdForChange <= grandTotalUsd + 0.01 &&
    totalPaidDivisaUsd > 0.01;
  const changeUsd = hasOverpay
    ? Math.round((totalPaidUsd - grandTotalUsd) * 100) / 100
    : 0;
  const changeBsCalc = Math.round(changeUsd * exchangeRate * 100) / 100;
  const hasChange = changeUsd > 0.01;
  // El cajero puede dar parte del vuelto en efectivo USD (topado al vuelto total);
  // el resto se entrega en Bs con el metodo seleccionado.
  const changeUsdCashApplied = Math.min(Math.max(0, changeUsdCash), changeUsd);
  const changeBsRemaining = Math.round((changeUsd - changeUsdCashApplied) * exchangeRate * 100) / 100;
  const needsBsChange = changeUsd - changeUsdCashApplied > 0.01;

  // --- Chequeo de referencia duplicada (Pago Movil/transferencia): alerta si esa referencia
  // ya se cobro en los ultimos dias (posible cobro doble). Solo para metodos marcados. No bloquea.
  const [refDupCache, setRefDupCache] = useState<Record<string, RefDupMatch[]>>({});
  const [refDupChecking, setRefDupChecking] = useState<Record<string, boolean>>({});
  const normRef = (s: string) => (s || '').replace(/\s+/g, '').toUpperCase();
  const refDupKey = (methodId: string, reference: string) => `${methodId}|${normRef(reference)}`;

  async function checkRefDuplicate(methodId: string, reference: string) {
    const norm = normRef(reference);
    if (!methodId || !norm) return;
    const key = refDupKey(methodId, reference);
    // No se cachea "vacio": entre facturas la BD cambia (la factura previa ya se cobro con
    // esta ref), asi que hay que reconsultar en cada blur. Solo se evita lanzar 2 en paralelo.
    if (refDupChecking[key]) return;
    setRefDupChecking(s => ({ ...s, [key]: true }));
    try {
      const res = await fetch(`/api/proxy/payment-methods/check-reference?methodId=${encodeURIComponent(methodId)}&reference=${encodeURIComponent(reference)}`);
      const data = res.ok ? await res.json() : { matches: [] };
      setRefDupCache(s => ({ ...s, [key]: data.matches || [] }));
    } catch {
      setRefDupCache(s => ({ ...s, [key]: [] }));
    } finally {
      setRefDupChecking(s => { const n = { ...s }; delete n[key]; return n; });
    }
  }

  function addPayment(pm: PaymentMethodData) {
    if (pm.isDivisa) {
      // USD method: fill with remaining USD, derive Bs
      const amountUsd = Math.round(Math.max(0, remaining) * 100) / 100;
      setPayments(prev => [...prev, {
        methodId: pm.id,
        methodName: pm.name,
        isDivisa: true,
        amountUsd,
        amountBs: Math.round(amountUsd * exchangeRate * 100) / 100,
        reference: '',
        createsReceivable: pm.createsReceivable,
        checkDuplicateRef: pm.checkDuplicateRef,
      }]);
    } else {
      // Bs method: fill with remaining Bs, use remaining USD directly to avoid rounding discrepancy
      const amountBs = Math.round(Math.max(0, remainingBs) * 100) / 100;
      const amountUsd = Math.round(Math.max(0, remaining) * 100) / 100;
      setPayments(prev => [...prev, {
        methodId: pm.id,
        methodName: pm.name,
        isDivisa: false,
        amountUsd,
        amountBs,
        reference: '',
        createsReceivable: pm.createsReceivable,
        checkDuplicateRef: pm.checkDuplicateRef,
      }]);
    }
    setExpandedGroup(null);
  }

  function updatePayment(idx: number, field: string, value: any) {
    setPayments(prev => prev.map((p, i) => {
      if (i !== idx) return p;
      let numValue = Number(value);
      // Cap saldo a favor to available balance
      if (p.methodId === 'pm_saldo_favor' && field === 'amountUsd' && creditBalance) {
        numValue = Math.min(numValue, creditBalance.totalUsd);
      }
      const updated = { ...p, [field]: p.methodId === 'pm_saldo_favor' && field === 'amountUsd' ? numValue : value };
      // El saldo a favor esta denominado en USD (aunque isDivisa=false): el monto se
      // ingresa en USD y el Bs se deriva, igual que un pago en divisa.
      // Ambos campos (USD y Bs) son editables en CUALQUIER método: el que se escribe maneja
      // al otro con la tasa. Caso de uso: Cashea indica la inicial en USD y el cliente paga en
      // Bs; el cajero escribe 20.50 en USD y el Bs se calcula solo (antes el USD era readonly
      // en métodos Bs). "Saldo a favor" sigue siendo solo-USD (su campo Bs queda readonly).
      if (field === 'amountUsd') {
        updated.amountBs = Math.round(Number(updated.amountUsd) * exchangeRate * 100) / 100;
      } else if (field === 'amountBs') {
        updated.amountUsd = exchangeRate > 0 ? Math.round(Number(value) / exchangeRate * 100) / 100 : 0;
      }
      return updated;
    }));
  }

  function removePayment(idx: number) {
    setPayments(prev => prev.filter((_, i) => i !== idx));
  }

  // Guardar/Aparcar: si la factura quedaria con el cliente por defecto (sin cliente
  // elegido -> el backend le asigna el por defecto, o con el cliente marcado por defecto),
  // avisar al vendedor antes de aparcar. Es solo informativo: NO bloquea el aparcado.
  function handleSaveInvoice() {
    if (cart.length === 0) return;
    // La factura queda con el cliente por defecto si: no hay cliente elegido (el backend
    // le asigna config.defaultCustomerId), o el cliente actual ES ese por defecto (caso al
    // retomar una factura ya aparcada). Se compara contra config.defaultCustomerId — el flag
    // Customer.isDefault no es confiable (el "Cliente Final" lo tiene en false).
    const isDefaultCustomer =
      !customerId || customerIsDefault || customerId === companyConfig?.defaultCustomerId;
    if (isDefaultCustomer) {
      setShowCustomerReminder(true);
      return;
    }
    doSaveInvoice();
  }

  // Abre el buscador de cliente en el sitio que corresponde al dispositivo:
  // en movil/tablet el modal "Seleccionar Cliente" a pantalla completa; en PC el
  // buscador del carrito (al limpiar el cliente por defecto queda visible el input).
  function goAssignCustomer() {
    setShowCustomerReminder(false);
    setCustomerId(null);
    setCustomerName(''); setCustomerRif('');
    setShowCustomerSearch(true);
    // En PC el buscador del carrito queda visible al limpiar el cliente: lo enfocamos
    // (en movil/tablet el modal full-screen ya hace autoFocus). El timeout deja
    // montar el input tras el re-render.
    setTimeout(() => customerSearchInputRef.current?.focus(), 100);
  }

  async function doSaveInvoice(): Promise<boolean> {
    if (cart.length === 0) return false;
    setProcessing(true);
    setMessage(null);
    try {
      const invoiceBody = {
        customerId: customerId || undefined,
        cashRegisterId: selectedCashRegister?.id || undefined,
        sellerId: selectedSellerId || undefined,
        intendedPaymentMethodId: intendedMethod?.id || undefined,
        excludeIva: isExcludeIvaActive,
        applyBrecha: isApplyBrechaActive,
        items: buildInvoiceItemsPayload(cart),
      };

      let res: Response;
      if (existingInvoiceId) {
        // Update existing invoice items and release lock
        res = await fetch(`/api/proxy/invoices/${existingInvoiceId}/update-items`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invoiceBody),
        });
      } else {
        // Create new invoice
        res = await fetch('/api/proxy/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invoiceBody),
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al guardar');
      }
      const data = await res.json();
      clearCart();
      setCustomerId(null);
      setCustomerName(''); setCustomerRif('');
      setExistingInvoiceId(null);
      // Volver al vendedor propio: si esta factura era retomada de otro vendedor, su
      // sellerId quedo "pegado" en la sesion; sin este reset se colaria a la proxima venta.
      setSelectedSellerId(mySellerId);
      setIntendedMethod(null);
      setOnlineOrderInfo(null);
      setMobileView('search'); // volver a la pantalla de busqueda para la siguiente factura
      setMessage({ type: 'success', text: 'Factura guardada en espera' });
      fetchPending();
      return true;
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
      return false;
    } finally {
      setProcessing(false);
    }
  }

  async function handleSaveQuotation() {
    if (cart.length === 0) return;
    setProcessing(true);
    setMessage(null);
    try {
      const res = await fetch('/api/proxy/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customerId || undefined,
          sellerId: selectedSellerId || undefined,
          excludeIva: isExcludeIvaActive || undefined,
          applyBrecha: isApplyBrechaActive || undefined,
          items: cart.map(i => ({
            productId: i.productId,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            discountPct: i.discountPct || 0,
            priceOverridden: !!i.priceOverridden,
          })),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al guardar cotizacion');
      }
      const data = await res.json();
      setMessage({ type: 'success', text: `Cotizacion ${data.number} guardada` });
      if (confirm('¿Limpiar carrito para nueva venta?')) {
        clearCart();
        setCustomerId(null);
        setCustomerName(''); setCustomerRif('');
        setExistingInvoiceId(null);
        setSelectedSellerId(mySellerId);
        setOnlineOrderInfo(null);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  }

  // Empuja el carrito actual (descuentos/cantidades/precios editados) a una factura
  // que YA existe en la BD, antes de cobrar. Sin esto, pay() valida el pago contra el
  // total guardado (viejo) y rechaza el cobro con "El monto pagado es menor al total".
  async function syncExistingInvoiceItems(targetInvoiceId: string) {
    const res = await fetch(`/api/proxy/invoices/${targetInvoiceId}/update-items`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: customerId || undefined,
        cashRegisterId: selectedCashRegister?.id || undefined,
        sellerId: selectedSellerId || undefined,
        excludeIva: isExcludeIvaActive,
        applyBrecha: isApplyBrechaActive,
        items: buildInvoiceItemsPayload(cart),
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Error al actualizar la factura antes de cobrar');
    }
  }

  // onConfirmCreditClick decide: si el cliente tiene vencidos o excede el cupo, pide la clave
  // dinamica OVERRIDE_CREDIT_BLOCK; si no, procesa directo (credito pre-aprobado, sin clave).
  function onConfirmCreditClick() {
    if (!customerId) { setMessage({ type: 'error', text: 'Debe asignar un cliente para facturar a credito' }); return; }
    const overdue = (creditStatus?.totalOverdue || 0) > 0.01;
    const overLimit = creditStatus ? totalUsd > (creditStatus.availableCredit + 0.01) : false;
    if (overdue || overLimit) {
      setCreditKeyOpen(true); // pedira OVERRIDE_CREDIT_BLOCK
    } else {
      handleConfirmCredit(false);
    }
  }

  async function handleConfirmCredit(override = false, forceNegAuth = false, retryInvoiceId?: string) {
    if (!customerId) {
      setMessage({ type: 'error', text: 'Debe asignar un cliente para facturar a credito' });
      return;
    }
    setProcessing(true);
    setMessage(null);
    try {
      let targetInvoiceId = retryInvoiceId || existingInvoiceId;

      if (!targetInvoiceId) {
        const createRes = await fetch('/api/proxy/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerId,
            cashRegisterId: selectedCashRegister?.id || undefined,
            sellerId: selectedSellerId || undefined,
            excludeIva: isExcludeIvaActive,
            applyBrecha: isApplyBrechaActive,
            items: buildInvoiceItemsPayload(cart),
          }),
        });
        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({}));
          throw new Error(err.message || 'Error al crear factura');
        }
        const created = await createRes.json();
        targetInvoiceId = created.id;
      } else {
        // Factura existente (retomada/cargada): sincronizar el carrito antes de cobrar
        await syncExistingInvoiceItems(targetInvoiceId);
      }

      const payRes = await fetch(`/api/proxy/invoices/${targetInvoiceId}/pay`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payments: [],
          isCredit: true,
          // Dias de credito manuales del cajero (solo se usan si el cliente tiene 0 dias fijos).
          creditDays,
          cashRegisterId: selectedCashRegister?.id || undefined,
          negativeStockAuthorized: forceNegAuth || cart.some(i => i.authorizedNegative) || undefined,
          overrideCreditBlockAuthorized: override || undefined,
        }),
      });
      if (!payRes.ok) {
        const err = await payRes.json().catch(() => ({}));
        // Bloqueo por stock negativo: pedir la clave SELL_NEGATIVE_STOCK y reintentar el cobro
        // reutilizando la MISMA factura (capturada), para no duplicarla.
        if (!forceNegAuth && (err.code === 'NEGATIVE_STOCK' || /stock insuficiente/i.test(err.message || ''))) {
          const capturedId = targetInvoiceId || undefined;
          negStockRetryRef.current = () => handleConfirmCredit(override, true, capturedId);
          setNegStockKeyOpen(true);
          return;
        }
        throw new Error(err.message || 'Error al procesar credito');
      }
      const result = await payRes.json();

      // Fiscal register: generate fiscal commands; otherwise print thermal receipt
      if (selectedCashRegister?.serie?.isFiscal) {
        if (!selectedCashRegister?.serie?.comPort) {
          setMessage({ type: 'error', text: 'Configura el puerto COM en la serie de esta caja antes de imprimir fiscalmente' });
          return;
        }
        try {
          const { buildFiscalCommands, sendToFiscalPrinter } = await import('@/lib/fiscal-printer');
          const cartCodeMap = new Map(cart.map(c => [c.productId, c.code]));
          const enrichedResult = {
            ...result,
            items: (result.items || []).map((item: any) => ({
              ...item,
              productCode: cartCodeMap.get(item.productId) || '',
            })),
          };
          const commands = buildFiscalCommands(enrichedResult, companyConfig || {});
          console.log('[FISCAL-CREDITO] Comandos:', JSON.stringify(commands));
          const fiscal = await sendToFiscalPrinter(commands, selectedCashRegister?.serie?.comPort, true);

          if (fiscal) {
            try {
              await fetch(`/api/proxy/invoices/${result.id}/fiscal-info`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  fiscalNumber: fiscal.invoiceFiscalNumber,
                  machineSerial: fiscal.machineSerial,
                }),
              });
            } catch {}
          }
        } catch (fiscalErr: any) {
          console.error('[FISCAL-CREDITO] ERROR:', fiscalErr.message);
        }
      } else if (selectedCashRegister) {
        try {
          const { printReceipt } = await import('@/lib/print-receipt');
          await printReceipt(result, companyConfig || {});
        } catch {}
      }

      clearCart();
      setCustomerId(null);
      setCustomerName(''); setCustomerRif('');
      setCreditModalOpen(false);
      setExistingInvoiceId(null);
      setSelectedSellerId(mySellerId);
      setOnlineOrderInfo(null);
      setMessage({ type: 'success', text: `Factura ${result.number} registrada a credito` });
      fetchPending();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmPayment(forceNegAuth = false, retryInvoiceId?: string) {
    if (payments.length === 0) return;

    // Build final payments adjusting last one to close tiny USD/Bs rounding gaps.
    // Descartar filas en cero: al agregar un metodo cuando el restante ya es 0,
    // se pre-llena en $0 y se persistiria como "pago fantasma" que ensucia los
    // reportes por metodo de pago. Solo enviamos pagos con monto real.
    const finalPayments = payments
      .filter(p => Number(p.amountUsd) > 0 || Number(p.amountBs) > 0)
      .map(p => ({
        methodId: p.methodId,
        amountUsd: Number(p.amountUsd),
        amountBs: Number(p.amountBs),
        reference: p.reference || undefined,
      }));
    if (finalPayments.length === 0) return;
    if (finalPayments.length > 0) {
      const lastIdx = finalPayments.length - 1;
      const prevUsd = finalPayments.slice(0, lastIdx).reduce((s, p) => s + p.amountUsd, 0);
      const prevBs = finalPayments.slice(0, lastIdx).reduce((s, p) => s + p.amountBs, 0);
      const gapUsd = Math.round((grandTotalUsd - prevUsd) * 100) / 100;
      const gapBs = Math.round((grandTotalBs - prevBs) * 100) / 100;
      const diffUsd = Math.abs(gapUsd - finalPayments[lastIdx].amountUsd);
      const diffBs = Math.abs(gapBs - finalPayments[lastIdx].amountBs);
      if (diffUsd <= 0.02 && diffBs <= 0.02 && gapUsd >= 0 && gapBs >= 0) {
        finalPayments[lastIdx].amountUsd = gapUsd;
        finalPayments[lastIdx].amountBs = gapBs;
      }
    }

    // Vuelto en efectivo USD: el cajero devuelve billetes USD, asi que a la caja
    // entra el NETO (recibido - vuelto USD). Restamos ese monto del pago en divisa
    // para guardar lo que realmente queda en gaveta; la logica de vuelto del backend
    // calcula sola el resto en Bs. Sin campo nuevo ni migracion.
    if (hasChange && changeUsdCashApplied > 0.001) {
      const divisaMethodIds = new Set(payments.filter(p => p.isDivisa).map(p => p.methodId));
      let toReduce = changeUsdCashApplied;
      for (let i = finalPayments.length - 1; i >= 0 && toReduce > 0.001; i--) {
        const fp = finalPayments[i];
        if (!divisaMethodIds.has(fp.methodId)) continue;
        const cut = Math.min(fp.amountUsd, toReduce);
        fp.amountUsd = Math.round((fp.amountUsd - cut) * 100) / 100;
        fp.amountBs = Math.round(fp.amountUsd * exchangeRate * 100) / 100;
        toReduce = Math.round((toReduce - cut) * 100) / 100;
      }
      // Quitar pagos que quedaron en cero tras la reduccion (evita pagos fantasma)
      for (let i = finalPayments.length - 1; i >= 0; i--) {
        if (finalPayments[i].amountUsd <= 0.001 && finalPayments[i].amountBs <= 0.001) {
          finalPayments.splice(i, 1);
        }
      }
    }

    const finalPaidUsd = finalPayments.reduce((s, p) => s + p.amountUsd, 0);
    const finalRemaining = grandTotalUsd - finalPaidUsd;
    if (finalRemaining > 0.01 && !hasChange) {
      setMessage({ type: 'error', text: 'El monto pagado no cubre el total' });
      return;
    }
    // Guard anti "monto sin la coma" (ej: 2196 en vez de 21.96). Los pagos que NO son
    // efectivo en divisa (punto de venta, transferencia, Bs) nunca generan vuelto, asi
    // que si superan el total siempre es un error de tipeo. Se bloquea antes de inflar
    // la caja y el reporte por metodo de pago.
    const nonDivisaPaidUsd = payments
      .filter(p => !p.isDivisa)
      .reduce((s, p) => s + Number(p.amountUsd || 0), 0);
    if (nonDivisaPaidUsd - grandTotalUsd > 0.5) {
      setMessage({
        type: 'error',
        text: `Los pagos que no son efectivo en divisa suman $${nonDivisaPaidUsd.toFixed(2)}, mayor que el total de $${grandTotalUsd.toFixed(2)}. Revise los montos (¿falto la coma decimal?).`,
      });
      return;
    }
    // Vuelto implausible: un monto en divisa sin la coma (ej: 4392 en vez de 43.92)
    // dispara un vuelto gigante. El vuelto es legitimo, asi que no se bloquea, pero se
    // pide confirmacion para que el cajero no lo pase por error.
    if (hasChange && changeUsd > grandTotalUsd + 100 && changeUsd > grandTotalUsd * 3) {
      const ok = confirm(
        `El vuelto es $${changeUsd.toFixed(2)}, mucho mayor que el total de $${grandTotalUsd.toFixed(2)}.\n¿El cliente realmente pago de mas en efectivo? Revise que no falte la coma decimal.`,
      );
      if (!ok) return;
    }
    if (hasChange && needsBsChange && !changeMethodId) {
      setMessage({ type: 'error', text: 'Seleccione un metodo de vuelto' });
      return;
    }
    setProcessing(true);
    setMessage(null);
    try {
      let targetInvoiceId = retryInvoiceId || existingInvoiceId;

      if (!targetInvoiceId) {
        const createRes = await fetch('/api/proxy/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerId: customerId || undefined,
            cashRegisterId: selectedCashRegister?.id || undefined,
            sellerId: selectedSellerId || undefined,
            excludeIva: isExcludeIvaActive,
            applyBrecha: isApplyBrechaActive,
            items: buildInvoiceItemsPayload(cart),
          }),
        });
        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({}));
          throw new Error(err.message || 'Error al crear factura');
        }
        const created = await createRes.json();
        targetInvoiceId = created.id;
      } else {
        // Factura existente (retomada/cargada): sincronizar el carrito antes de cobrar
        await syncExistingInvoiceItems(targetInvoiceId);
      }

      const payRes = await fetch(`/api/proxy/invoices/${targetInvoiceId}/pay`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payments: finalPayments,
          isCredit: false,
          changeMethodId: hasChange && needsBsChange ? changeMethodId : undefined,
          cashRegisterId: selectedCashRegister?.id || undefined,
          negativeStockAuthorized: forceNegAuth || cart.some(i => i.authorizedNegative) || undefined,
        }),
      });
      if (!payRes.ok) {
        const err = await payRes.json().catch(() => ({}));
        // Bloqueo por stock negativo: pedir la clave SELL_NEGATIVE_STOCK y reintentar el cobro
        // reutilizando la MISMA factura (capturada), para no duplicarla.
        if (!forceNegAuth && (err.code === 'NEGATIVE_STOCK' || /stock insuficiente/i.test(err.message || ''))) {
          const capturedId = targetInvoiceId || undefined;
          negStockRetryRef.current = () => handleConfirmPayment(true, capturedId);
          setNegStockKeyOpen(true);
          return;
        }
        throw new Error(err.message || 'Error al procesar pago');
      }
      const result = await payRes.json();

      // Fiscal register: generate fiscal commands; otherwise print thermal receipt
      if (selectedCashRegister?.serie?.isFiscal) {
        if (!selectedCashRegister?.serie?.comPort) {
          setMessage({ type: 'error', text: 'Configura el puerto COM en la serie de esta caja antes de imprimir fiscalmente' });
          return;
        }
        try {
          const { buildFiscalCommands, sendToFiscalPrinter } = await import('@/lib/fiscal-printer');
          // Enrich invoice items with product codes from cart
          const cartCodeMap = new Map(cart.map(c => [c.productId, c.code]));
          const enrichedResult = {
            ...result,
            items: (result.items || []).map((item: any) => ({
              ...item,
              productCode: cartCodeMap.get(item.productId) || '',
            })),
          };
          const commands = buildFiscalCommands(enrichedResult, companyConfig || {});
          console.log('[FISCAL-CONTADO] Comandos:', JSON.stringify(commands));
          const fiscal = await sendToFiscalPrinter(commands, selectedCashRegister?.serie?.comPort, true);

          if (fiscal) {
            try {
              await fetch(`/api/proxy/invoices/${result.id}/fiscal-info`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  fiscalNumber: fiscal.invoiceFiscalNumber,
                  machineSerial: fiscal.machineSerial,
                }),
              });
            } catch {}
          }
        } catch (fiscalErr: any) {
          console.error('[FISCAL-CONTADO] ERROR:', fiscalErr.message);
        }
      } else if (selectedCashRegister) {
        try {
          const { printReceipt } = await import('@/lib/print-receipt');
          await printReceipt(result, companyConfig || {});
        } catch {}
      }

      clearCart();
      setCustomerId(null);
      setCustomerName(''); setCustomerRif('');
      setPayments([]);
      setChangeMethodId(null);
      setChangeUsdCash(0);
      setPayModalOpen(false);
      setExistingInvoiceId(null);
      setSelectedSellerId(mySellerId);
      setOnlineOrderInfo(null);
      setMessage({ type: 'success', text: `Factura ${result.number} cobrada exitosamente` });
      fetchPending();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setProcessing(false);
    }
  }

  // SENIAT lookup from POS client modal
  function handleSeniatResult(data: { name: string; documentType: string; documentNumber: string }) {
    setClientForm(f => ({
      ...f,
      name: data.name,
      documentType: data.documentType || f.documentType,
      rif: data.documentNumber || f.rif,
    }));
    setMessage({ type: 'success', text: 'Datos importados del SENIAT' });
  }

  // Client modal functions
  // Abre el modal de nuevo cliente precargando lo escrito en la busqueda.
  // Si parece documento (prefijo opcional V/E/J/G/C/P + 5+ digitos) lo pone en RIF; si no, en Nombre.
  function openCreateClient() {
    const raw = customerSearch.trim();
    const cleaned = raw.replace(/[\s.\-]/g, '');
    const m = cleaned.match(/^([VEJGCP])?(\d{5,})$/i);
    if (m) {
      setClientForm({ documentType: (m[1] || 'V').toUpperCase(), rif: m[2], name: '', address: '', phone: '', email: '' });
    } else {
      setClientForm({ documentType: 'V', rif: '', name: raw, address: '', phone: '', email: '' });
    }
    setClientLocation(NO_LOCATION);
    setShowCreateClient(true);
  }

  async function handleSaveClient(isEdit: boolean) {
    // La maquina fiscal da error al imprimir si el cliente no tiene RIF.
    if (!(clientForm.rif || '').trim()) {
      setMessage({ type: 'error', text: 'El RIF / Documento del cliente es obligatorio' });
      return;
    }
    if (!clientForm.phone.trim()) {
      setMessage({ type: 'error', text: 'El telefono del cliente es obligatorio' });
      return;
    }
    // Direccion obligatoria solo si la empresa activo el flag (opt-in).
    if (companyConfig?.requireCustomerAddress && !clientForm.address.trim()) {
      setMessage({ type: 'error', text: 'La direccion del cliente es obligatoria' });
      return;
    }
    setSavingClient(true);
    try {
      const url = isEdit ? `/api/proxy/customers/${customerId}` : '/api/proxy/customers';
      const method = isEdit ? 'PATCH' : 'POST';
      // Sin el flag no se mandan las coordenadas: la API no toca la ubicacion que ya tenga el cliente.
      const { latitude, longitude, locationAccuracyM } = clientLocation;
      const body = companyConfig?.customerLocationInPos
        ? { ...clientForm, latitude, longitude, locationAccuracyM }
        : clientForm;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al guardar cliente');
      }
      const data = await res.json();
      setCustomerId(data.id);
      setCustomerName(data.name);
      setCustomerRif(fmtCustomerRif(data));
      setCustomerIsGroupCompany(!!data.isGroupCompany);
      setShowCreateClient(false);
      setShowEditClient(false);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSavingClient(false);
    }
  }

  function openEditClient() {
    if (!customerId) return;
    fetch(`/api/proxy/customers/${customerId}`)
      .then(r => r.json())
      .then(data => {
        setClientForm({
          documentType: data.documentType || 'V',
          rif: data.rif || '',
          name: data.name || '',
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
        });
        setClientLocation({
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          locationAccuracyM: data.locationAccuracyM ?? null,
          locationUpdatedAt: data.locationUpdatedAt ?? null,
        });
        setShowEditClient(true);
      });
  }

  // Retake pending invoice — lock it first
  async function retakeInvoice(inv: any) {
    try {
      const res = await fetch(`/api/proxy/invoices/${inv.id}/retake`, { method: 'PATCH' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'No se pudo retomar la factura');
      }
      const fullInvoice = await res.json();
      const wasExcludeIva = !!fullInvoice.excludeIva;
      const wasApplyBrecha = !!fullInvoice.applyBrecha;
      const loadedItems: CartItem[] = (fullInvoice.items || []).map((item: any, idx: number) => {
        const catalogIvaType = item.productIvaType || item.ivaType || 'GENERAL';
        const storedIvaRate = IVA_RATES[item.ivaType] || 0;
        const storedPriceWithIva = wasExcludeIva
          ? netToInternalPriceWithIva(item.unitPrice, catalogIvaType)
          : Math.round(item.unitPrice * (1 + storedIvaRate) * 100) / 100;
        const isReward = item.comboRole === 'REWARD';
        const originalPrice =
          item.priceDetal != null
            ? item.priceDetal
            : isReward && item.comboOriginalPriceUsd != null
              ? item.comboOriginalPriceUsd
              : storedPriceWithIva;
        const priceWithIva = isReward
          ? storedPriceWithIva
          : item.priceDetal != null && !item.priceOverridden
            ? item.priceDetal
            : storedPriceWithIva;
        return {
          lineKey: `${item.productId}::${item.comboRole ?? 'LOADED'}::${item.comboId ?? 'none'}::${idx + 1}`,
          productId: item.productId,
          code: item.productCode || '',
          supplierRef: item.supplierRef || null,
          name: item.productName,
          unitPrice: priceWithIva,
          originalPrice,
          priceMayor: item.priceMayor ?? undefined,
          bregaApplies: item.productBregaApplies !== undefined ? !!item.productBregaApplies : undefined,
          costUsd: item.productCostUsd ?? undefined,
          gananciaPct: item.productGananciaPct ?? undefined,
          gananciaMayorPct: item.productGananciaMayorPct ?? undefined,
          manualPrice: item.productManualPrice ?? undefined,
          quantity: item.quantity,
          ivaType: catalogIvaType,
          stock: 999,
          priceOverridden: isReward ? false : (item.priceOverridden || false),
          discountPct: item.discountPct || 0,
          isService: item.productIsService ?? false,
          categoryId: item.productCategoryId ?? item.categoryId ?? null,
          brandId: item.brandId ?? null,
          comboId: item.comboId ?? null,
          comboName: item.comboName ?? null,
          comboRole: item.comboRole ?? null,
          comboOriginalPriceUsd: item.comboOriginalPriceUsd ?? null,
        };
      });
      if (canRoleTogglePosPriceMode(userRole)) {
        const isFiscalReg = selectedCashRegister?.serie?.isFiscal === true;
        const isExemptReg = selectedCashRegister?.serie?.isVatExempt === true;
        if (isFiscalReg) {
          if (wasExcludeIva) {
            setAdminDisabledPriceMode(false);
            setMessage({ type: 'error', text: 'Esta pre-factura estaba "Sin IVA", pero la caja actual es fiscal. Se activó "Agregar brecha" automáticamente.' });
          } else {
            setAdminDisabledPriceMode(!wasApplyBrecha);
          }
        } else if (!isExemptReg) {
          if (wasApplyBrecha) {
            setAdminDisabledPriceMode(false);
            setMessage({ type: 'error', text: 'Esta pre-factura estaba con "Agregar brecha", pero la caja actual no es fiscal. Se activó "Quitar IVA" automáticamente.' });
          } else {
            setAdminDisabledPriceMode(!wasExcludeIva);
          }
        } else {
          setAdminDisabledPriceMode(false);
        }
      } else {
        setAdminDisabledPriceMode(false);
      }
      const nextIsGroup = !!fullInvoice.customer?.isGroupCompany;
      if (fullInvoice.customer) {
        setCustomerId(fullInvoice.customer.id);
        setCustomerName(fullInvoice.customer.name);
        setCustomerRif(fmtCustomerRif(fullInvoice.customer));
        setCustomerIsGroupCompany(nextIsGroup);
      } else {
        setCustomerId(null);
        setCustomerName(''); setCustomerRif('');
        setCustomerIsGroupCompany(false);
      }
      comboEvalCtxRef.current = {
        ...comboEvalCtxRef.current,
        isGroupCompany: nextIsGroup,
      };
      if (combosConfigLoaded) {
        setCartState(recomputeCartCombos(loadedItems, comboEvalCtxRef.current));
      } else {
        setCartState({ items: loadedItems, appliedCombos: [], suggestions: [] });
      }
      void enrichRetakenItemsMetadata(loadedItems, comboRewardProducts);
      // Preserve the original seller so commissions stay with whoever sold it
      setSelectedSellerId(fullInvoice.seller?.id ?? null);
      // Traer el pago previsto que marcó el vendedor (aviso al cajero)
      setIntendedMethod(fullInvoice.intendedPaymentMethod ? { id: fullInvoice.intendedPaymentMethod.id, name: fullInvoice.intendedPaymentMethod.name } : null);
      // Si la factura viene de la tienda online, traer el pedido (Ref. Pago Móvil + comprobante)
      setOnlineOrderInfo(fullInvoice.onlineOrder ?? null);
      setExistingInvoiceId(inv.id);
      setPendingDrawerOpen(false);
      setConfirmRetake(null);
      fetchPending();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
      setConfirmRetake(null);
    }
  }

  async function deletePendingInvoice(id: string) {
    try {
      await fetch(`/api/proxy/invoices/${id}`, { method: 'DELETE' });
      fetchPending();
      setConfirmCancel(null);
    } catch {}
  }

  // Time ago helper
  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Ahora';
    if (mins < 60) return `${mins}min`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}min`;
  }

  // ── Escaner de codigos de barras HIBRIDO ──────────────────────────────────
  // Usa el motor NATIVO del navegador (BarcodeDetector) cuando existe — instantaneo
  // en Android/Chrome (tablets y telefonos), el mismo tipo de motor que usan las
  // apps nativas. En iPhone/Safari (sin BarcodeDetector) cae a ZXing calibrado.
  // En ambos: formatos restringidos a los 1D de tienda, camara trasera forzada y
  // confirmacion de 2 lecturas iguales seguidas (evita lecturas erroneas).
  const scannerControlsRef = useRef<{ stop: () => void } | null>(null);
  const lastScanRef = useRef<{ code: string; count: number }>({ code: '', count: 0 });

  // Formatos nativos (BarcodeDetector) — EAN/UPC de fabrica + CODE-128/39 para etiquetas propias
  const NATIVE_BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'];
  // Restriccion de camara: trasera + buena resolucion para enfocar el codigo nitido
  const SCANNER_VIDEO_CONSTRAINTS: MediaStreamConstraints = {
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  };

  function stopScanner() {
    if (scannerControlsRef.current) {
      scannerControlsRef.current.stop();
      scannerControlsRef.current = null;
    }
    lastScanRef.current = { code: '', count: 0 };
  }

  // Exige 2 lecturas identicas seguidas antes de aceptar (mata los falsos positivos)
  function confirmScan(code: string): boolean {
    if (lastScanRef.current.code === code) {
      lastScanRef.current.count += 1;
    } else {
      lastScanRef.current = { code, count: 1 };
    }
    return lastScanRef.current.count >= 2;
  }

  function finishScan(code: string) {
    handleProductSearch(code);
    setScannerActive(false);
    stopScanner();
  }

  // Intenta el motor nativo. Devuelve true si arranco, false si no esta soportado.
  async function startNativeDetector(): Promise<boolean> {
    const BD = (window as any).BarcodeDetector;
    if (!BD) return false;
    let formats = NATIVE_BARCODE_FORMATS;
    try {
      const supported: string[] = await BD.getSupportedFormats();
      formats = NATIVE_BARCODE_FORMATS.filter((f) => supported.includes(f));
      if (formats.length === 0) return false;
    } catch {
      // si getSupportedFormats falla, intentamos con la lista por defecto
    }
    const detector = new BD({ formats });
    const stream = await navigator.mediaDevices.getUserMedia(SCANNER_VIDEO_CONSTRAINTS);
    if (!videoRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    videoRef.current.srcObject = stream;
    await videoRef.current.play().catch(() => {});

    let stopped = false;
    let rafId = 0;
    const tick = async () => {
      if (stopped || !videoRef.current) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes && codes.length > 0) {
          const code = codes[0].rawValue as string;
          if (code && confirmScan(code)) {
            finishScan(code);
            return;
          }
        }
      } catch {
        // errores por frame (video no listo, etc.) se ignoran
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    scannerControlsRef.current = {
      stop: () => {
        stopped = true;
        cancelAnimationFrame(rafId);
        stream.getTracks().forEach((t) => t.stop());
        if (videoRef.current) videoRef.current.srcObject = null;
      },
    };
    return true;
  }

  // Fallback ZXing calibrado (iPhone/Safari y navegadores viejos)
  async function startZxingScanner() {
    const { BrowserMultiFormatReader } = await import('@zxing/browser');
    const { DecodeHintType, BarcodeFormat } = await import('@zxing/library');
    const hints = new Map<number, any>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
    ]);
    const codeReader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100 });
    if (!videoRef.current) throw new Error('No se pudo inicializar el video');
    const controls = await codeReader.decodeFromConstraints(
      SCANNER_VIDEO_CONSTRAINTS,
      videoRef.current,
      (result) => {
        if (result) {
          const code = result.getText();
          if (code && confirmScan(code)) finishScan(code);
        }
      },
    );
    scannerControlsRef.current = { stop: () => controls.stop() };
  }

  async function toggleScanner() {
    if (scannerActive) {
      setScannerActive(false);
      stopScanner();
      return;
    }

    // getUserMedia requires HTTPS (secure context) on mobile browsers
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setMessage({ type: 'error', text: 'La camara requiere conexion HTTPS. No funciona en HTTP.' });
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMessage({ type: 'error', text: 'Este navegador no soporta acceso a la camara' });
      return;
    }

    try {
      lastScanRef.current = { code: '', count: 0 };
      setScannerActive(true);

      // Wait for React to render the <video> element before attaching the stream
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Motor nativo primero (Android -> instantaneo); si no, ZXing (iPhone)
      const startedNative = await startNativeDetector();
      if (!startedNative) {
        await startZxingScanner();
      }
    } catch (err) {
      console.error('Scanner error:', err);
      const errorMsg = err instanceof DOMException && err.name === 'NotAllowedError'
        ? 'Permiso de camara denegado. Verifica los permisos del navegador.'
        : err instanceof DOMException && err.name === 'NotFoundError'
        ? 'No se encontro ninguna camara en este dispositivo.'
        : 'No se pudo acceder a la camara';
      setMessage({ type: 'error', text: errorMsg });
      setScannerActive(false);
      stopScanner();
    }
  }

  useEffect(() => {
    return () => {
      if (scannerControlsRef.current) {
        scannerControlsRef.current.stop();
      }
    };
  }, []);

  if (loadingInvoice || loadingCash) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <Loader2 className="animate-spin text-green-500" size={32} />
      </div>
    );
  }

  // Cash register selection modal (fullscreen, non-dismissable)
  if (showCashModal && !isSeller) {
    return (
      // Scroll propio: en el teléfono la lista de cajas (admin ve todas) no cabía y tapaba la X y "Entrar sin caja"
      <div className="fixed inset-0 z-50 bg-slate-900/98 overflow-y-auto">
        <div className="min-h-full flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-2xl py-10 sm:py-0">
          {/* Admin/Supervisor no están obligados a elegir caja: pueden cerrar y entrar sin caja */}
          {canEnterWithoutCash && (
            <button
              onClick={() => setShowCashModal(false)}
              className="fixed top-3 right-3 sm:top-5 sm:right-5 z-10 p-2 rounded-lg bg-slate-800/90 sm:bg-transparent text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
              title="Entrar sin caja"
            >
              <X size={22} />
            </button>
          )}
          <div className="text-center mb-6 sm:mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-green-500/10 border border-green-500/20 mb-4">
              <Monitor className="text-green-400" size={32} />
            </div>
            <h2 className="text-2xl font-bold text-white">
              {canEnterWithoutCash ? 'Elige una caja para cobrar' : 'Selecciona una caja para comenzar'}
            </h2>
            <p className="text-slate-400 mt-2">
              {canEnterWithoutCash ? 'Elige la caja abierta donde entrará el cobro' : 'Elige la caja donde vas a operar'}
            </p>
          </div>

          {/* Available registers (from /available endpoint — user's own + shared) */}
          {cashRegisters.length > 0 && (
            <div className="mb-6">
              <div className="grid gap-3">
                {cashRegisters.map(cr => (
                  <div key={cr.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-green-500/30 transition-colors">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{cr.name}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">Cod: {cr.code}</span>
                        {cr.serie?.isFiscal && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400">Fiscal</span>}
                        {!cr.serie && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400">Sin serie</span>}
                        {cr.isShared && <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400">Compartida</span>}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {cr.sessions?.map((s: any) => s.openedBy?.name).join(', ')}
                      </p>
                    </div>
                    <button onClick={() => selectCashRegister(cr)} className="btn-primary text-sm px-4 py-2 shrink-0">Usar esta caja</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {cashRegisters.length === 0 && (
            <div className="text-center py-8">
              <p className="text-slate-400 mb-4">
                {canEnterWithoutCash
                  ? 'No hay cajas abiertas. Puedes entrar sin caja solo para ver o cambiar precios.'
                  : 'No hay cajas abiertas disponibles. Abre una caja primero.'}
              </p>
              <button onClick={() => window.location.href = '/cash'} className="btn-primary px-6 py-2">Ir a cajas</button>
            </div>
          )}

          {/* Admin/Supervisor: opción de entrar sin caja (solo ver / cambiar precios) */}
          {canEnterWithoutCash && (
            <div className="text-center mt-6 pt-6 border-t border-slate-700/60">
              <button
                onClick={() => setShowCashModal(false)}
                className="text-sm text-slate-300 hover:text-white underline underline-offset-4"
              >
                Entrar sin caja (solo ver / cambiar precios)
              </button>
            </div>
          )}
        </div>
        </div>
      </div>
    );
  }

  // ── Mobile POS Render ────────────────────────────────────────────────────
  const renderMobileLayout = () => (
    <div className="h-[calc(100vh-64px)] flex flex-col relative">
      {message && (
        <div className={`mx-3 mt-2 px-3 py-2 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
          {message.text}
        </div>
      )}

      {mobileView === 'search' ? (
        /* ═══ Mobile Search View ═══ */
        <div className="flex-1 flex flex-col min-h-0 px-3 pt-2 pb-32">
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-white">POS</h1>
              {selectedCashRegister && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700/60 border border-slate-600 text-slate-400">{selectedCashRegister.name}</span>
              )}
            </div>
            <button
              onClick={() => setMobileOptionsOpen(true)}
              className="p-2 rounded-lg bg-slate-700/50 border border-slate-600 text-slate-400"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>

          {/* Search bar */}
          <div className="flex gap-2 mb-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
              <input
                type="text"
                placeholder="Buscar producto..."
                value={searchQuery}
                onChange={e => handleProductSearch(e.target.value)}
                className="input-field pl-9 !py-3 text-base w-full"
                autoFocus
              />
              {searching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-500" size={16} />}
            </div>
            <button onClick={toggleScanner} className={`p-3 rounded-lg border ${scannerActive ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-slate-700/50 border-slate-600 text-slate-400'}`}>
              <Camera size={20} />
            </button>
            <button onClick={() => { setLostSalePreset(null); setShowLostSale(true); }} className="p-3 rounded-lg border border-slate-600 bg-slate-700/50 text-slate-400 hover:text-amber-400 hover:border-amber-500/30" title="Registrar venta perdida">
              <PackageX size={20} />
            </button>
          </div>

          {scannerActive && (
            <div className="mb-2 rounded-lg overflow-hidden border border-slate-700">
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-32 object-cover" />
            </div>
          )}

          {/* Product results grid */}
          <div className={`flex-1 overflow-y-auto ${cart.length > 0 ? 'pb-64' : ''}`}>
            {searchResults.length > 0 ? (
              <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2">
                {searchResults.map(product => {
                  const prodStock = sellableStock(product);
                  const reserved = reservedStock[product.id] || 0;
                  const available = prodStock - reserved;
                  const blockNoStock = companyConfig?.allowNegativeStock === false && prodStock <= 0 && !product.isService;
                  return (
                    <button
                      key={product.id}
                      onClick={() => (blockNoStock && !product.saleBlocked) ? setNegKeyProduct(product) : addToCart(product)}
                      className={`w-full text-left p-3 rounded-xl border transition-all active:scale-95 flex items-start gap-3 min-[520px]:block ${product.saleBlocked ? 'border-red-500/40 bg-red-500/5' : blockNoStock ? 'border-amber-500/30 bg-amber-500/5' : product.isOnSale ? 'border-amber-400/60 bg-amber-400/10 ring-1 ring-amber-400/40 hover:border-amber-400' : 'border-slate-700/50 bg-slate-800/50 hover:border-green-500/30'}`}
                    >
                      {product.primaryImageThumbUrl ? (
                        <img
                          src={product.primaryImageThumbUrl}
                          alt=""
                          onClick={(e) => { e.stopPropagation(); setLightbox({ url: product.primaryImageMediumUrl || product.primaryImageThumbUrl, code: product.code, name: product.name, description: product.description ?? null }); }}
                          className="w-12 h-12 min-[520px]:w-10 min-[520px]:h-10 shrink-0 rounded-lg object-cover border border-slate-700 min-[520px]:mb-2 cursor-zoom-in"
                        />
                      ) : (
                        <div className="w-12 h-12 min-[520px]:w-10 min-[520px]:h-10 shrink-0 rounded-lg bg-slate-700/50 flex items-center justify-center min-[520px]:mb-2">
                          <ImageIcon size={16} className="text-slate-600" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white font-medium leading-snug min-[520px]:line-clamp-2 min-[520px]:leading-tight">{product.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{product.code}{product.supplierRef ? ` - ${product.supplierRef}` : ''}</p>
                        {product.isOnSale && <span className="text-[10px] mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-semibold text-amber-950 bg-amber-400">🏷️ Oferta</span>}
                        {product.saleBlocked && <p className="text-[10px] text-red-400 mt-0.5 inline-flex items-center gap-1"><Lock size={10} /> Bloqueado para venta</p>}
                        <div className="flex items-center justify-between gap-2 mt-1.5 min-[520px]:mt-1">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-green-400">${product.priceDetal?.toFixed(2)}</p>
                            {exchangeRate > 0 && (
                              <p className="text-[10px] text-slate-500 leading-tight">Bs {fmtBs((product.priceDetal || 0) * exchangeRate)}</p>
                            )}
                          </div>
                          {!blockNoStock && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${prodStock > 0 ? 'text-green-400 bg-green-500/10' : 'text-amber-400 bg-amber-500/10'}`}>Stock: {prodStock}</span>
                          )}
                        </div>
                        {!blockNoStock && reserved > 0 && (
                          <p className="text-xs font-semibold mt-0.5 text-red-500">Disponible: {available} <span className="text-red-400 font-normal">({reserved} en espera)</span></p>
                        )}
                        {blockNoStock && <p className="text-[10px] text-amber-400 mt-0.5 inline-flex items-center gap-1"><Lock size={10} /> Sin stock · Autorizar</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center min-h-[200px]">
                <div className="text-center">
                  <ShoppingCart className="mx-auto text-slate-700 mb-2" size={40} />
                  <p className="text-slate-500 text-sm">Busca un producto</p>
                </div>
              </div>
            )}
            {searchTotal > searchResults.length && (
              <p className="text-center text-xs text-amber-400 mt-3 px-2">
                Mostrando {searchResults.length} de {searchTotal}. Refiná la búsqueda para ver el resto.
              </p>
            )}
          </div>
        </div>
      ) : (
        /* ═══ Mobile Cart View ═══ */
        <div className="flex-1 flex flex-col min-h-0 pb-[240px]">
          {/* Header */}
          <div className="flex items-center gap-3 px-3 py-2 border-b border-slate-700/50">
            <button onClick={() => setMobileView('search')} className="text-sm text-emerald-400 flex items-center gap-1">
              ← Agregar
            </button>
            <h2 className="text-lg font-bold text-white flex-1">Mi carrito</h2>
            <span className="text-xs text-slate-400">{cart.length} items</span>
          </div>

          {/* Customer section */}
          <div className="px-3 py-2 border-b border-slate-700/30">
            {customerId ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap">
                  <User size={14} className="text-green-400" />
                  <span className="text-sm text-white">{customerName}</span>
                  {!customerIsDefault && (
                    <button
                      onClick={toggleSpecialTaxpayer}
                      title="Contribuyente especial: el sistema generará la retención de IVA al facturar a crédito"
                      className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                        customerIsSpecial
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                          : 'bg-slate-700/40 border-slate-600 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {customerIsSpecial ? '✓ Contribuyente especial' : 'Contribuyente?'}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button onClick={openEditClient} className="text-xs text-blue-400 flex items-center gap-1" title="Editar cliente">
                    <Pencil size={13} /> Editar
                  </button>
                  <button onClick={() => { setCustomerId(null); setCustomerName(''); setCustomerRif(''); }} className="text-xs text-red-400">Quitar</button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowCustomerSearch(true)}
                className="text-sm text-slate-400 flex items-center gap-1.5 py-1"
              >
                <Plus size={14} /> Agregar cliente
              </button>
            )}
          </div>

          {/* Interruptor Quitar IVA (movil) */}
          {renderExcludeIvaToggle(true)}

          {/* Descuento en lote (aplica a todas las lineas) */}
          {cart.length > 1 && (
            <div className="px-3 pt-2 flex items-center gap-2">
              <span className="text-[11px] text-slate-500 flex items-center gap-1 shrink-0">
                <Percent size={12} className="text-slate-500" /> Desc. a todos
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={bulkDiscount}
                onChange={e => setBulkDiscount(e.target.value)}
                placeholder="0"
                className="w-14 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sm text-orange-400 text-right focus:outline-none focus:border-orange-500/50"
                step="0.5"
                min="0"
                max="90"
              />
              <button
                onClick={() => { const v = parseFloat(bulkDiscount); if (!isNaN(v)) applyBulkDiscount(v); }}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-orange-500/20 text-orange-300 border border-orange-500/30 active:scale-95 transition-transform"
              >
                Aplicar a todos
              </button>
              <button
                onClick={() => { setBulkDiscount(''); applyBulkDiscount(0); }}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-400 border border-slate-600 active:scale-95 transition-transform"
              >
                Quitar
              </button>
            </div>
          )}

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {cart.length === 0 ? (
              <p className="text-center text-slate-500 text-sm py-8">Carrito vacio</p>
            ) : cart.map(item => {
              const discountMult = 1 - (item.discountPct || 0) / 100;
              const unitShown = getDisplayUnitPrice(item);
              const lineTotal = unitShown * item.quantity * discountMult;
              const isReward = item.comboRole === 'REWARD';
              const isTrigger = item.comboRole === 'TRIGGER';
              const origPrice = item.comboOriginalPriceUsd ?? item.originalPrice;
              const strippedIva = isExcludeIvaActive && (IVA_RATES[item.ivaType] || 0) > 0;
              const brechaInfo = getItemBrechaInfo(item);
              const addedBrecha = isApplyBrechaActive && brechaInfo.appliedExtraBregaPct > 0;
              return (
                <div
                  key={item.lineKey}
                  className={`rounded-xl p-3 border ${isReward ? 'bg-emerald-500/[0.06] border-emerald-500/30' : 'bg-slate-800/50 border-slate-700/40'}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0 mr-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-medium text-white line-clamp-2 leading-tight" title={item.name}>{item.name}</p>
                        {isReward && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            <Tag size={10} /> Combo: {item.comboName}
                          </span>
                        )}
                        {isTrigger && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            <Sparkles size={10} /> Activa combo
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {strippedIva && item.unitPrice > unitShown + 0.001 ? (
                          <span className="line-through text-slate-500">${item.unitPrice.toFixed(2)}</span>
                        ) : addedBrecha && unitShown > item.unitPrice + 0.001 ? (
                          <span className="line-through text-slate-500">${item.unitPrice.toFixed(2)}</span>
                        ) : isReward && origPrice > unitShown + 0.001 ? (
                          <span className="line-through text-slate-500">${origPrice.toFixed(2)}</span>
                        ) : null}
                        <span className={strippedIva ? 'text-amber-300 font-semibold' : addedBrecha ? 'text-sky-300 font-semibold' : isReward ? 'text-emerald-400 font-semibold' : ''}>
                          ${unitShown.toFixed(2)}
                        </span>
                        {strippedIva && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            Sin IVA
                          </span>
                        )}
                        {addedBrecha && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            Brecha +{brechaInfo.appliedExtraBregaPct}%
                          </span>
                        )}
                        {exchangeRate > 0 && <> · Bs {fmtBs(unitShown * exchangeRate)}</>} c/u
                      </p>
                    </div>
                    <button onClick={() => removeItem(item.lineKey)} className="p-1 text-red-400">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQuantity(item.lineKey, -1)} className="w-8 h-8 rounded-lg bg-slate-700/60 border border-slate-600 flex items-center justify-center text-white active:scale-90">
                        <Minus size={14} />
                      </button>
                      <QtyInput
                        value={item.quantity}
                        onCommit={(q) => setQuantity(item.lineKey, q)}
                        className="w-14 text-center text-sm font-semibold text-white bg-slate-700/60 border border-slate-600 rounded-lg px-1 py-1 focus:outline-none focus:border-green-500/50"
                      />
                      <button onClick={() => updateQuantity(item.lineKey, 1)} className="w-8 h-8 rounded-lg bg-slate-700/60 border border-slate-600 flex items-center justify-center text-white active:scale-90">
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="text-right">
                      <span className="block text-sm font-bold text-green-400">${lineTotal.toFixed(2)}</span>
                      {exchangeRate > 0 && <span className="text-[10px] text-slate-500">Bs {fmtBs(lineTotal * exchangeRate)}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
            {renderComboSuggestions(true)}
          </div>

          {/* Fixed bottom: totals + actions */}
          <div className="fixed bottom-14 left-0 right-0 bg-slate-900/95 backdrop-blur-sm border-t border-slate-700/50 px-4 py-3 z-30">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-400">Subtotal</span><span className="text-white">${subtotalUsd.toFixed(2)}</span>
            </div>
            {Object.entries(ivaByType).filter(([, v]) => v > 0).map(([type, amount]) => (
              <div key={type} className="flex justify-between text-xs">
                <span className="text-slate-500">IVA {IVA_LABELS[type]}</span><span className="text-slate-400">${(amount as number).toFixed(2)}</span>
              </div>
            ))}
            {isExcludeIvaActive && (
              <div className="flex justify-between text-xs text-amber-300">
                <span>IVA (Sin IVA aplicado)</span><span>$0.00</span>
              </div>
            )}
            {totalComboSavingsUsd > 0 && (
              <div className="flex justify-between text-xs text-emerald-400 font-medium mt-0.5">
                <span className="flex items-center gap-1"><Tag size={11} /> Ahorro por combos</span>
                <span>-${totalComboSavingsUsd.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline text-lg font-bold mt-1 mb-3">
              <span className="text-white">Total</span>
              <span className="text-right">
                <span className="block text-green-400">${totalUsd.toFixed(2)}</span>
                {exchangeRate > 0 && <span className="block text-xs font-normal text-slate-400">Bs {fmtBs(totalUsd * exchangeRate)}</span>}
              </span>
            </div>
            {renderIntendedPayment()}
            {userRole === 'SELLER' ? (
              <button
                onClick={handleSaveInvoice}
                disabled={cart.length === 0 || processing}
                className="w-full py-3.5 rounded-xl bg-green-500 text-white font-bold text-base disabled:opacity-50 active:scale-[0.98] transition-transform"
              >
                {processing ? 'Guardando...' : 'Guardar pre-factura'}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={handleSaveInvoice}
                  disabled={cart.length === 0 || processing}
                  className="py-3.5 px-4 rounded-xl border border-slate-600 text-slate-300 text-sm disabled:opacity-50"
                >
                  <Clock size={16} />
                </button>
                <button
                  onClick={openPayModal}
                  disabled={cart.length === 0 || processing}
                  className="flex-1 py-3.5 rounded-xl bg-green-500 text-white font-bold text-base disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  Cobrar ${totalUsd.toFixed(2)}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tira de agregados (solo en la vista de busqueda) */}
      {mobileView === 'search' && cart.length > 0 && (
        <div className="fixed bottom-14 left-0 right-0 z-30 bg-slate-900/95 backdrop-blur-sm border-t border-slate-700/50">
          {/* Cliente (visible mientras se cargan articulos; tocar para cambiarlo o editarlo) */}
          <div className="w-full flex items-center gap-1 px-4 py-2 border-b border-slate-700/40">
            <button
              onClick={() => setShowCustomerSearch(true)}
              className="flex items-center gap-2 flex-1 min-w-0 text-left"
            >
              <User size={14} className="text-green-400 shrink-0" />
              <span className={`text-xs truncate min-w-0 ${customerIsDefault ? 'text-amber-400' : 'text-white font-medium'}`}>
                {customerName || 'Cliente final'}
              </span>
              {!customerIsDefault && creditStatus && (
                <span className={`text-[11px] font-medium shrink-0 ${creditStatus.availableCredit >= totalUsd ? 'text-green-400' : 'text-red-400'}`}>
                  Cupo: ${creditStatus.availableCredit.toFixed(2)}
                </span>
              )}
              <span className="ml-auto text-[10px] text-slate-500 shrink-0 flex items-center gap-1">
                Cambiar <ChevronRight size={12} />
              </span>
            </button>
            {customerId && !customerIsDefault && (
              <button onClick={openEditClient} className="shrink-0 p-1.5 rounded text-blue-400 active:bg-slate-700" title="Editar cliente">
                <Pencil size={15} />
              </button>
            )}
          </div>

          {/* Pago previsto (visible en la vista de busqueda para el vendedor, sin abrir el carrito) */}
          {renderIntendedPayment()}

          {/* Cabecera / toggle */}
          <button
            onClick={() => setCartStripCollapsed(c => !c)}
            className="w-full flex items-center justify-between px-4 py-2"
          >
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              En esta factura ({cart.length})
              {isExcludeIvaActive && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/35">Sin IVA</span>
              )}
              {isApplyBrechaActive && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/35">Brecha</span>
              )}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="text-right leading-tight">
                <span className="block">${totalUsd.toFixed(2)}</span>
                {exchangeRate > 0 && <span className="block text-[10px] text-slate-500">Bs {fmtBs(totalUsd * exchangeRate)}</span>}
              </span>
              {cartStripCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </span>
          </button>

          {/* Lista de items (expandida) */}
          {!cartStripCollapsed && (
            <div className="max-h-52 overflow-y-auto px-3 pb-2 space-y-1.5">
              {cart.map(item => {
                const lineTot = getDisplayUnitPrice(item) * item.quantity * (1 - (item.discountPct || 0) / 100);
                const isReward = item.comboRole === 'REWARD';
                const isTrigger = item.comboRole === 'TRIGGER';
                return (
                  <div
                    key={item.lineKey}
                    className={`rounded-lg px-2.5 py-2 border ${isReward ? 'bg-emerald-500/[0.06] border-emerald-500/30' : 'bg-slate-800/50 border-slate-700/40'}`}
                  >
                    {/* Linea 1: nombre + badge combo + eliminar */}
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="flex-1 min-w-0 text-xs text-white truncate" title={item.name}>{item.name}</span>
                      {isReward && (
                        <span className="shrink-0 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          Combo
                        </span>
                      )}
                      {isTrigger && (
                        <span className="shrink-0 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          Activa
                        </span>
                      )}
                      <button onClick={() => removeItem(item.lineKey)} className="shrink-0 p-1 text-red-400 active:scale-90" aria-label="Eliminar articulo">
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {/* Linea 2: cantidad + total ($ y Bs) */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => updateQuantity(item.lineKey, -1)} className="w-7 h-7 rounded-md bg-slate-700/60 border border-slate-600 flex items-center justify-center text-white active:scale-90">
                          <Minus size={12} />
                        </button>
                        <QtyInput
                          value={item.quantity}
                          onCommit={(q) => setQuantity(item.lineKey, q)}
                          className="w-12 text-center text-xs font-semibold text-white bg-slate-700/60 border border-slate-600 rounded-md px-1 py-1 focus:outline-none focus:border-green-500/50"
                        />
                        <button onClick={() => updateQuantity(item.lineKey, 1)} className="w-7 h-7 rounded-md bg-slate-700/60 border border-slate-600 flex items-center justify-center text-white active:scale-90">
                          <Plus size={12} />
                        </button>
                      </div>
                      <div className="text-right">
                        <span className="block text-xs font-bold text-green-400">${lineTot.toFixed(2)}</span>
                        {exchangeRate > 0 && <span className="text-[10px] text-slate-500">Bs {fmtBs(lineTot * exchangeRate)}</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
              {renderComboSuggestions(true)}
            </div>
          )}

          {/* Guardar pre-factura + Ir a cobrar */}
          <div className="px-3 pb-2 flex gap-2">
            <button
              onClick={handleSaveInvoice}
              disabled={cart.length === 0 || processing}
              className="shrink-0 py-2.5 px-3 rounded-xl border border-slate-600 text-slate-200 font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.98] transition-transform"
            >
              <Clock size={16} /> {processing ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              onClick={() => setMobileView('cart')}
              className="flex-1 py-2.5 rounded-xl bg-green-500 text-white font-bold text-sm flex flex-col items-center justify-center leading-tight active:scale-[0.98] transition-transform"
            >
              <span className="flex items-center gap-2"><ShoppingCart size={16} /> Ir a cobrar — ${totalUsd.toFixed(2)}</span>
              {exchangeRate > 0 && <span className="text-[11px] font-medium text-green-50/90">Bs {fmtBs(totalUsd * exchangeRate)}</span>}
            </button>
          </div>
        </div>
      )}

      {/* Mobile options bottom sheet */}
      {mobileOptionsOpen && (
        <div className="fixed inset-0 z-50">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOptionsOpen(false)} />
          <div className="fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 rounded-t-2xl p-4 pb-8 z-50 animate-in slide-in-from-bottom safe-area-bottom">
            <div className="w-10 h-1 rounded-full bg-slate-600 mx-auto mb-4" />
            <div className="space-y-1">
              <button onClick={() => { setMobileOptionsOpen(false); setShowCustomerSearch(true); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left text-slate-200 hover:bg-slate-700/50 active:bg-slate-700/70">
                <User size={18} className="text-blue-400" /> Seleccionar cliente
              </button>
              <button onClick={() => { setMobileOptionsOpen(false); fetchPending(); setPendingDrawerOpen(true); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left text-slate-200 hover:bg-slate-700/50 active:bg-slate-700/70">
                <Clock size={18} className="text-amber-400" /> Facturas en espera
                {pendingCount > 0 && <span className="ml-auto px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-black">{pendingCount}</span>}
              </button>
              <button onClick={() => { setMobileOptionsOpen(false); handleSaveQuotation(); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left text-slate-200 hover:bg-slate-700/50 active:bg-slate-700/70">
                <FileCheck size={18} className="text-cyan-400" /> Guardar cotizacion
              </button>
              <button onClick={() => { setMobileOptionsOpen(false); fetchCashRegisters(); setShowCashModal(true); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left text-slate-200 hover:bg-slate-700/50 active:bg-slate-700/70">
                <Monitor size={18} className="text-green-400" /> Cambiar caja
              </button>
              {canSelectSeller && (
                <button onClick={() => { setMobileOptionsOpen(false); setShowSellerModal(true); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left text-slate-200 hover:bg-slate-700/50 active:bg-slate-700/70">
                  <User size={18} className="text-violet-400" /> Cambiar vendedor
                  {selectedSellerId && sellers.length > 0 && (
                    <span className="ml-auto text-xs text-slate-500">{sellers.find(s => s.id === selectedSellerId)?.name || ''}</span>
                  )}
                </button>
              )}
            </div>
            <button onClick={() => setMobileOptionsOpen(false)} className="w-full mt-3 py-3 rounded-xl border border-slate-600 text-slate-400 text-sm">
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // ── Shared Modals (rendered in both mobile & desktop) ─────────────────
  const renderSharedModals = () => (
    <>
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4"
        >
          <div className="flex flex-col items-center gap-3 max-w-2xl w-full">
            <img src={lightbox.url} alt={lightbox.name} className="max-w-full max-h-[65vh] rounded-lg object-contain" />
            <div className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-4 py-3 text-center">
              <div className="text-xs font-mono text-slate-500">{lightbox.code}</div>
              <div className="text-sm font-semibold text-white">{lightbox.name}</div>
              {lightbox.description && (
                <p className="mt-1.5 text-sm text-slate-300 whitespace-pre-wrap">{lightbox.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
      {showLostSale && (
        <LostSaleModal
          initialProduct={lostSalePreset}
          onClose={() => { setShowLostSale(false); setLostSalePreset(null); }}
        />
      )}

      {/* Payment Modal — full-screen on mobile */}
      {payModalOpen && (
        <div className="fixed inset-0 z-50 flex md:items-start md:justify-center md:pt-4 md:px-4">
          <div className="hidden md:block fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setPayModalOpen(false)} />
          <div className="relative bg-slate-800 w-full h-full md:h-auto md:border md:border-slate-700 md:rounded-2xl md:shadow-2xl md:max-w-2xl md:max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-slate-800 border-b border-slate-700/50 px-4 md:px-6 py-4 flex items-center justify-between md:rounded-t-2xl z-10">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  Cobrar Factura
                  {isExcludeIvaActive && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      Sin IVA
                    </span>
                  )}
                  {isApplyBrechaActive && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                      Brecha activa
                    </span>
                  )}
                </h2>
                <div className="flex gap-4 mt-1">
                  <span className="text-sm text-green-400 font-medium">${grandTotalUsd.toFixed(2)} USD</span>
                  <span className="text-sm text-slate-400">Bs {grandTotalBs.toFixed(2)}</span>
                  <span className="text-xs text-slate-500">Tasa: {exchangeRate.toFixed(4)}</span>
                </div>
              </div>
              <button onClick={() => setPayModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400"><X size={18} /></button>
            </div>

            {/* Franja con el cliente: el RIF es lo que importa (va fijo, sin recortar) y el
                nombre se trunca para que nunca ocupe 2 lineas en el modal. */}
            {(customerRif || customerName) && (
              <div className="px-4 md:px-6 py-2.5 bg-slate-900/60 border-b border-slate-700/50 flex items-center gap-2">
                <span className="font-mono font-bold text-white text-base md:text-lg tracking-wide shrink-0">{customerRif || 'Sin RIF'}</span>
                {customerName && <span className="text-sm text-slate-300 font-medium truncate">- {customerName}</span>}
              </div>
            )}

            <div className="p-4 md:p-6 space-y-5">
              {hasCashOnlyCombo && (
                <div className={`px-4 py-3 rounded-xl border ${hasFinancingPaymentSelected ? 'bg-red-500/15 border-red-500/40 text-red-200' : 'bg-amber-500/15 border-amber-500/40 text-amber-200'}`}>
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle size={18} className={`shrink-0 mt-0.5 ${hasFinancingPaymentSelected ? 'text-red-300' : 'text-amber-300'}`} />
                    <div className="text-sm">
                      <p className="font-semibold">
                        Incluye combo solo de contado — no aplica con crédito ni Cashea/Crediagro
                      </p>
                      <p className="text-xs opacity-85 mt-0.5">
                        {cashOnlyCombos.map(c => c.comboName).join(', ')}
                      </p>
                      {hasFinancingPaymentSelected && (
                        <p className="text-xs font-semibold text-red-300 mt-1">
                          Has agregado un método con financiamiento/CxC. Retíralo o usa un método de contado para poder cobrar.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {intendedMethod && (
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-violet-500/15 border border-violet-500/40 text-violet-200">
                  <CreditCard size={18} className="shrink-0" />
                  <span className="text-sm font-medium">El cliente indicó que pagará con <span className="font-bold">{intendedMethod.name}</span></span>
                </div>
              )}
              {onlineOrderInfo && (
                <div className="px-4 py-3 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-100">
                  <div className="flex items-center gap-2">
                    <Store size={18} className="shrink-0 text-cyan-300" />
                    <span className="text-sm font-medium">
                      Esta factura viene de la <span className="font-bold">tienda online</span>
                      <span className="text-cyan-300/80 font-mono ml-1">({onlineOrderInfo.number})</span>
                    </span>
                  </div>
                  <div className="mt-2 flex items-start gap-3">
                    <div className="flex-1 text-sm">
                      <span className="text-cyan-300/80">Ref. Pago Móvil:</span>{' '}
                      <span className="font-mono font-semibold text-white">{onlineOrderInfo.paymentRef || '—'}</span>
                    </div>
                    {onlineOrderInfo.paymentProofUrl && (
                      <button
                        type="button"
                        onClick={() => setOnlineProofOpen(true)}
                        className="flex items-center gap-1.5 shrink-0 rounded-lg overflow-hidden border border-cyan-500/40 hover:border-cyan-400 transition-colors"
                        title="Ver comprobante del pago"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={onlineOrderInfo.paymentProofUrl} alt="Comprobante" className="h-14 w-20 object-cover" />
                      </button>
                    )}
                  </div>
                </div>
              )}
              {onlineProofOpen && onlineOrderInfo?.paymentProofUrl && (
                <div
                  className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
                  onClick={() => setOnlineProofOpen(false)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={onlineOrderInfo.paymentProofUrl}
                    alt="Comprobante del pago"
                    className="max-h-[90vh] max-w-full rounded-lg shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                  />
                  <button
                    onClick={() => setOnlineProofOpen(false)}
                    className="absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                    aria-label="Cerrar"
                  >
                    <X size={22} />
                  </button>
                </div>
              )}
              <div>
                <h3 className="text-sm font-semibold text-slate-300 mb-3 uppercase tracking-wider">Metodos de Pago</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {paymentMethods.filter(pm => pm.isActive && pm.id !== 'pm_saldo_favor').map(pm => (
                    pm.children && pm.children.filter(c => c.isActive).length > 0 ? (
                      <div key={pm.id} className="relative">
                        <button
                          onClick={() => setExpandedGroup(expandedGroup === pm.id ? null : pm.id)}
                          className={`w-full px-3 py-3 md:py-2 rounded-lg border text-xs transition-colors ${expandedGroup === pm.id ? 'border-green-500/40 bg-green-500/10 text-white' : 'border-slate-600 hover:border-green-500/40 hover:bg-green-500/5 text-slate-300 hover:text-white'}`}
                        >
                          {pm.name} ▾
                        </button>
                        {expandedGroup === pm.id && (
                          <div className="absolute top-full left-0 right-0 z-20 mt-1 bg-slate-700 border border-slate-600 rounded-lg shadow-xl overflow-hidden">
                            {pm.children.filter(c => c.isActive).map(child => (
                              <button
                                key={child.id}
                                onClick={() => addPayment(child)}
                                className="w-full px-3 py-3 md:py-2 text-xs text-slate-300 hover:bg-green-500/10 hover:text-white text-left transition-colors"
                              >
                                {child.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        key={pm.id}
                        onClick={() => addPayment(pm)}
                        className="px-3 py-3 md:py-2 rounded-lg border border-slate-600 hover:border-green-500/40 hover:bg-green-500/5 text-xs text-slate-300 hover:text-white transition-colors"
                      >
                        {pm.name}
                      </button>
                    )
                  ))}
                </div>
              </div>

              {/* Credit balance banner */}
              {creditBalance?.hasBalance && remaining > 0.01 && !payments.some(p => p.methodId === 'pm_saldo_favor') && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                  <div>
                    <span className="text-sm text-green-300 font-medium">Saldo a favor del cliente</span>
                    <div className="text-xs text-green-400/70 mt-0.5">
                      ${creditBalance.totalUsd.toFixed(2)} USD / Bs {creditBalance.totalBs.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const useAmount = Math.min(creditBalance.totalUsd, remaining);
                      setPayments(prev => [...prev, {
                        methodId: 'pm_saldo_favor',
                        methodName: 'Saldo a Favor',
                        // NO es divisa (coincide con la BD): asi no genera IGTF ni cuenta como
                        // efectivo para el vuelto. El input sigue siendo en USD (ver usdInput).
                        isDivisa: false,
                        amountUsd: Math.round(useAmount * 100) / 100,
                        amountBs: Math.round(useAmount * exchangeRate * 100) / 100,
                        reference: '',
                      }]);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-green-500/20 border border-green-500/30 text-green-300 text-xs font-medium hover:bg-green-500/30 transition-colors"
                  >
                    Usar saldo
                  </button>
                </div>
              )}

              {payments.length > 0 && (
                <div className="space-y-3">
                  {payments.map((p, idx) => (
                    <div key={idx} className="card p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-white font-medium">{p.methodName}</span>
                        <button onClick={() => removePayment(idx)} className="text-slate-500 hover:text-red-400"><X size={14} /></button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <div>
                          <label className="text-xs text-slate-500">USD</label>
                          <MoneyInput
                            value={p.amountUsd}
                            onChange={n => updatePayment(idx, 'amountUsd', n)}
                            className="input-field !py-2.5 md:!py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500">Bs</label>
                          <MoneyInput
                            value={p.amountBs}
                            onChange={n => updatePayment(idx, 'amountBs', n)}
                            className="input-field !py-2.5 md:!py-1.5 text-sm"
                            readOnly={p.methodId === 'pm_saldo_favor'}
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500">Referencia{p.createsReceivable && <span className="text-red-400"> *</span>}</label>
                          <input
                            type="text"
                            value={p.reference}
                            onChange={e => updatePayment(idx, 'reference', e.target.value)}
                            onBlur={() => p.checkDuplicateRef && checkRefDuplicate(p.methodId, p.reference)}
                            className={`input-field !py-2.5 md:!py-1.5 text-sm ${p.createsReceivable && !p.reference.trim() ? '!border-red-500/70 focus:!border-red-500' : ''}`}
                            placeholder={p.createsReceivable ? 'Obligatoria' : 'Opcional'}
                          />
                          {p.createsReceivable && !p.reference.trim() && (
                            <p className="text-[11px] text-red-400 mt-1">Referencia obligatoria para credito</p>
                          )}
                          {/* Alerta de referencia ya registrada (posible cobro doble). Informativa. */}
                          {p.checkDuplicateRef && (() => {
                            const matches = refDupCache[refDupKey(p.methodId, p.reference)];
                            if (!matches || matches.length === 0) return null;
                            return (
                              <div className="mt-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1.5">
                                <p className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                                  <AlertTriangle size={12} /> Referencia ya registrada{matches.length > 1 ? ` (${matches.length} veces)` : ''}
                                </p>
                                {matches.slice(0, 3).map((m, i) => (
                                  <p key={i} className="text-[11px] text-amber-300/90">
                                    {m.source}{m.docNumber ? ` ${m.docNumber}` : ''} · Bs {fmtBs(m.amountBs)} · {new Date(m.createdAt).toLocaleString('es-VE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                ))}
                                <p className="text-[10px] text-amber-300/70 mt-0.5">Verifica que no sea el mismo pago antes de continuar.</p>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Invoice Summary */}
              <div className="card p-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Subtotal</span>
                  <div className="text-right">
                    <span className="text-white">${fmtBs(subtotalUsd)}</span>
                    <span className="text-slate-500 text-xs ml-2">Bs {fmtBs(subtotalUsd * exchangeRate)}</span>
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">IVA</span>
                  <div className="text-right">
                    <span className="text-white">${fmtBs(totalIva)}</span>
                    <span className="text-slate-500 text-xs ml-2">Bs {fmtBs(totalIva * exchangeRate)}</span>
                  </div>
                </div>
                {igtfUsd > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-amber-400">IGTF ({companyConfig?.igtfPct || 3}%)</span>
                    <div className="text-right">
                      <span className="text-amber-400">${fmtBs(igtfUsd)}</span>
                      <span className="text-amber-400/60 text-xs ml-2">Bs {fmtBs(igtfBs)}</span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold border-t border-slate-700/50 pt-1">
                  <span className="text-slate-300">Total</span>
                  <div className="text-right">
                    <span className="text-green-400">${fmtBs(grandTotalUsd)}</span>
                    <span className="text-slate-400 text-xs ml-2">Bs {fmtBs(grandTotalBs)}</span>
                  </div>
                </div>
              </div>

              {/* Pendiente / Vuelto */}
              {!hasChange ? (
                <div className="card p-3 flex items-center justify-between">
                  <span className="text-sm text-slate-400">Pendiente por cobrar</span>
                  <div className="text-right leading-tight">
                    <span className={`block text-lg font-bold ${remaining <= 0.01 ? 'text-green-400' : 'text-amber-400'}`}>
                      ${fmtBs(Math.max(0, remaining))}
                    </span>
                    <span className={`block text-sm font-semibold ${remaining <= 0.01 ? 'text-green-400/70' : 'text-amber-300'}`}>
                      Bs {fmtBs(Math.max(0, remainingBs))}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-amber-300 uppercase tracking-wider">Vuelto total</span>
                    <div className="text-right">
                      <span className="text-lg font-bold text-amber-400">${fmtBs(changeUsd)}</span>
                      <span className="text-slate-400 mx-2">×</span>
                      <span className="text-sm text-slate-400">{exchangeRate.toFixed(4)} Bs/$</span>
                      <span className="text-slate-400 mx-2">=</span>
                      <span className="text-lg font-bold text-amber-300">Bs {fmtBs(changeBsCalc)}</span>
                    </div>
                  </div>

                  {/* Parte del vuelto que el cajero entrega en billetes USD */}
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Vuelto en efectivo USD (billetes)</label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">$</span>
                        <input
                          type="number"
                          min={0}
                          max={changeUsd}
                          step="0.01"
                          value={changeUsdCash || ''}
                          onChange={e => setChangeUsdCash(Math.min(Math.max(0, Number(e.target.value) || 0), changeUsd))}
                          placeholder="0.00"
                          className="input-field !py-2 !pl-7 text-sm w-full"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setChangeUsdCash(changeUsd)}
                        className="px-3 py-2 rounded-lg text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 whitespace-nowrap"
                      >
                        Todo USD
                      </button>
                    </div>
                  </div>

                  {/* Resto a entregar en Bs */}
                  {needsBsChange ? (
                    <>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-400">A entregar en Bs</span>
                        <span className="font-bold text-amber-300">
                          Bs {fmtBs(changeBsRemaining)}
                          <span className="text-slate-500 font-normal ml-1">(${fmtBs(changeUsd - changeUsdCashApplied)})</span>
                        </span>
                      </div>
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">Metodo de vuelto (Bs)</label>
                        <select
                          value={changeMethodId || ''}
                          onChange={e => setChangeMethodId(e.target.value || null)}
                          className="input-field !py-2 text-sm w-full"
                        >
                          <option value="">Seleccionar metodo...</option>
                          {paymentMethods
                            .flatMap(pm => pm.children && pm.children.filter(c => c.isActive).length > 0 ? pm.children.filter(c => c.isActive) : [pm])
                            .filter(pm => !pm.isDivisa && pm.isActive && pm.id !== 'pm_saldo_favor')
                            .map(pm => (
                              <option key={pm.id} value={pm.id}>{pm.name}</option>
                            ))
                          }
                        </select>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-400">A entregar en Bs</span>
                      <span className="font-medium text-green-400">Bs 0,00 — todo el vuelto en efectivo USD</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-700/50">
                <button onClick={() => setPayModalOpen(false)} className="btn-secondary !py-2.5 text-sm">Cancelar</button>
                <button
                  onClick={() => handleConfirmPayment()}
                  disabled={processing || (!hasChange && remaining > 0.01) || (hasChange && needsBsChange && !changeMethodId) || hasMissingCxcReference}
                  className="btn-primary !py-3 md:!py-2.5 text-sm flex items-center gap-2 disabled:opacity-50 w-full md:w-auto justify-center"
                >
                  {processing ? <Loader2 className="animate-spin" size={16} /> : <DollarSign size={16} />}
                  Confirmar cobro
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Credit Modal — full-screen on mobile */}
      {creditModalOpen && (
        <div className="fixed inset-0 z-50 flex md:items-center md:justify-center md:px-4">
          <div className="hidden md:block fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setCreditModalOpen(false)} />
          <div className="relative bg-slate-800 w-full h-full md:h-auto md:border md:border-slate-700 md:rounded-2xl md:shadow-2xl md:max-w-md overflow-y-auto">
            <div className="px-4 md:px-6 pt-5 pb-4">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <CreditCard size={20} className="text-blue-400" />
                    Factura a Credito
                    {isExcludeIvaActive && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Sin IVA
                      </span>
                    )}
                    {isApplyBrechaActive && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                        Brecha activa
                      </span>
                    )}
                  </h2>
                  <div className="flex gap-4 mt-1">
                    <span className="text-sm text-green-400 font-medium">${grandTotalUsd.toFixed(2)} USD</span>
                    <span className="text-sm text-slate-400">Bs {grandTotalBs.toFixed(2)}</span>
                  </div>
                </div>
                <button onClick={() => setCreditModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400">
                  <X size={18} />
                </button>
              </div>

              {!customerId && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm mb-4">
                  Debe asignar un cliente para facturar a credito. No se puede facturar a credito como consumidor final.
                </div>
              )}

              {customerId && (
                <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 text-sm mb-4">
                  Cliente: <span className="font-medium text-white">{customerName}</span>
                </div>
              )}

              {hasCashOnlyCombo && (
                <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-sm mb-4 flex items-start gap-2">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-300" />
                  <div>
                    <p className="font-semibold">Incluye combo solo de contado — no aplica con crédito ni Cashea/Crediagro</p>
                    <p className="text-xs text-amber-200/80 mt-0.5">
                      {cashOnlyCombos.map(c => c.comboName).join(', ')}. El cobro a crédito será rechazado mientras aplique este combo.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="text-sm text-slate-300 mb-1.5 block">
                    {adminCreditDays === 0
                      ? 'Dias de credito (el cliente no tiene dias fijos — colocalos manualmente)'
                      : 'Dias de credito (definidos por administracion)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={creditDays}
                    onChange={adminCreditDays === 0 ? (e) => setCreditDays(Math.max(0, parseInt(e.target.value, 10) || 0)) : undefined}
                    readOnly={adminCreditDays !== 0}
                    disabled={adminCreditDays !== 0}
                    className={`input-field !py-3 md:!py-2 ${adminCreditDays !== 0 ? 'opacity-70 cursor-not-allowed' : ''}`}
                  />
                  {adminCreditDays === 0 && (
                    <p className="text-xs text-amber-400 mt-1">
                      Si lo dejas en 0, la factura vence hoy mismo.
                    </p>
                  )}
                </div>
                {creditStatus && (
                  <div className="text-xs text-slate-400">
                    Cupo disponible: <span className={`font-medium ${creditStatus.availableCredit >= totalUsd ? 'text-green-400' : 'text-red-400'}`}>${creditStatus.availableCredit.toFixed(2)}</span>
                    {creditStatus.totalOverdue > 0.01 && <span className="text-red-400"> &middot; Vencido: ${creditStatus.totalOverdue.toFixed(2)}</span>}
                  </div>
                )}
                {((creditStatus?.totalOverdue || 0) > 0.01 || (!!creditStatus && totalUsd > creditStatus.availableCredit + 0.01)) ? (
                  <p className="text-xs text-amber-400 flex items-center gap-1.5">
                    <Lock size={13} /> El cliente tiene facturas vencidas o excede su cupo. Se pedira clave de supervisor.
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <CreditCard size={13} /> Credito pre-aprobado. Al confirmar se procesa directo.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-700/50">
                <button onClick={() => setCreditModalOpen(false)} className="btn-secondary !py-2.5 text-sm">Cancelar</button>
                <button
                  onClick={onConfirmCreditClick}
                  disabled={processing || !customerId}
                  className="!py-3 md:!py-2.5 text-sm flex items-center gap-2 disabled:opacity-50 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 transition-colors"
                >
                  {processing ? <Loader2 className="animate-spin" size={16} /> : <CreditCard size={16} />}
                  Confirmar credito
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Client Modal — full-screen on mobile */}
      {(showCreateClient || showEditClient) && (
        <div className="fixed inset-0 z-50 flex md:items-center md:justify-center md:px-4">
          <div className="hidden md:block fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => { setShowCreateClient(false); setShowEditClient(false); }} />
          <div className="relative bg-slate-800 w-full h-full md:h-auto md:border md:border-slate-700 md:rounded-2xl md:shadow-2xl md:max-w-md overflow-y-auto">
            <div className="px-4 md:px-6 pt-5 pb-4">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-white">{showEditClient ? 'Editar Cliente' : 'Nuevo Cliente'}</h2>
                <button onClick={() => { setShowCreateClient(false); setShowEditClient(false); }} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400"><X size={18} /></button>
              </div>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <div className="w-20">
                    <label className="text-xs text-slate-500 mb-1 block">Tipo</label>
                    <select
                      value={clientForm.documentType}
                      onChange={e => setClientForm(f => ({ ...f, documentType: e.target.value }))}
                      className="input-field !py-3 md:!py-2 text-sm"
                    >
                      {DOC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-slate-500 mb-1 block">RIF / Documento <span className="text-red-400">*</span></label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={clientForm.rif}
                        onChange={e => setClientForm(f => ({ ...f, rif: e.target.value }))}
                        className="input-field !py-3 md:!py-2 text-sm flex-1"
                        placeholder="12345678"
                      />
                      <button
                        type="button"
                        onClick={() => setSeniatOpen(true)}
                        className="btn-secondary !py-2 text-xs flex items-center gap-1 whitespace-nowrap"
                        title="Consultar SENIAT"
                      >
                        <Search size={13} />
                        SENIAT
                      </button>
                    </div>
                  </div>
                </div>
                {clientRifWarning && (
                  <div className="p-2.5 rounded-lg border text-xs bg-amber-500/10 border-amber-500/20 text-amber-400 flex flex-col gap-2">
                    <span>{clientRifWarning}</span>
                    {clientRifMatch && !showEditClient && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerId(clientRifMatch.id);
                          setCustomerName(clientRifMatch.name);
                          setCustomerRif(fmtCustomerRif(clientRifMatch));
                          setCustomerIsGroupCompany(!!clientRifMatch.isGroupCompany);
                          setShowCreateClient(false);
                          setShowCustomerSearch(false);
                          setCustomerSearch('');
                          setClientRifWarning('');
                          setClientRifMatch(null);
                        }}
                        className="self-start px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-300 font-medium hover:bg-amber-500/30 transition-colors"
                      >
                        Usar este cliente
                      </button>
                    )}
                  </div>
                )}
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Nombre completo</label>
                  <input
                    type="text"
                    value={clientForm.name}
                    onChange={e => setClientForm(f => ({ ...f, name: e.target.value }))}
                    className="input-field !py-3 md:!py-2 text-sm"
                    placeholder="Nombre del cliente"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Direccion {companyConfig?.requireCustomerAddress && <span className="text-red-400">*</span>}</label>
                  <input
                    type="text"
                    value={clientForm.address}
                    onChange={e => setClientForm(f => ({ ...f, address: e.target.value }))}
                    className="input-field !py-3 md:!py-2 text-sm"
                    placeholder="Direccion"
                  />
                </div>
                {companyConfig?.customerLocationInPos && (
                  <CustomerLocationField value={clientLocation} onChange={setClientLocation} disabled={savingClient} />
                )}
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Telefono <span className="text-red-400">*</span></label>
                  <input
                    type="text"
                    value={clientForm.phone}
                    onChange={e => setClientForm(f => ({ ...f, phone: e.target.value }))}
                    className="input-field !py-3 md:!py-2 text-sm"
                    placeholder="0414-1234567"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Correo</label>
                  <input
                    type="email"
                    value={clientForm.email}
                    onChange={e => setClientForm(f => ({ ...f, email: e.target.value }))}
                    className="input-field !py-3 md:!py-2 text-sm"
                    placeholder="correo@ejemplo.com"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => { setShowCreateClient(false); setShowEditClient(false); }} className="btn-secondary !py-2.5 text-sm">Cancelar</button>
                <button
                  onClick={() => handleSaveClient(showEditClient)}
                  disabled={savingClient || !clientForm.name.trim() || !(clientForm.rif || '').trim() || !clientForm.phone.trim() || (companyConfig?.requireCustomerAddress && !clientForm.address.trim())}
                  className="btn-primary !py-3 md:!py-2.5 text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {savingClient && <Loader2 className="animate-spin" size={14} />}
                  {showEditClient ? 'Guardar cambios' : 'Guardar y seleccionar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Seller Selection Modal — full-screen on mobile */}
      {showSellerModal && (
        <div className="fixed inset-0 z-50 flex md:items-center md:justify-center md:px-4">
          <div className="hidden md:block fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowSellerModal(false)} />
          <div className="relative bg-slate-800 w-full h-full md:h-auto md:border md:border-slate-700 md:rounded-2xl md:shadow-2xl md:max-w-sm overflow-y-auto">
            <div className="px-4 py-3 border-b border-slate-700/50 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Seleccionar Vendedor</h2>
              <button onClick={() => setShowSellerModal(false)} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400"><X size={18} /></button>
            </div>
            <div className="p-2 space-y-1">
              <button
                onClick={() => { setSelectedSellerId(null); setShowSellerModal(false); }}
                className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${!selectedSellerId ? 'bg-green-500/10 border border-green-500/30 text-green-400' : 'hover:bg-slate-700/40 active:bg-slate-700/60 text-slate-300'}`}
              >
                <p className="text-sm font-medium">Sin vendedor</p>
              </button>
              {sellers.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setSelectedSellerId(s.id); setShowSellerModal(false); }}
                  className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors ${selectedSellerId === s.id ? 'bg-green-500/10 border border-green-500/30 text-green-400' : 'hover:bg-slate-700/40 active:bg-slate-700/60 text-slate-300'}`}
                >
                  <p className="text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{s.code}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Customer Search Modal — full-screen on mobile */}
      {showCustomerSearch && isMobile && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-800 md:hidden">
          <div className="px-4 py-3 border-b border-slate-700/50 flex items-center gap-3">
            <button onClick={() => { setShowCustomerSearch(false); setCustomerSearch(''); setCustomerResults([]); }} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold text-white">Seleccionar Cliente</h2>
          </div>
          <div className="px-4 pt-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <input
                  type="text"
                  placeholder="Buscar por nombre, RIF..."
                  value={customerSearch}
                  onChange={e => setCustomerSearch(e.target.value)}
                  className="input-field pl-9 !py-3 text-base w-full"
                  autoFocus
                />
              </div>
              <button
                onClick={() => {
                  openCreateClient();
                  setShowCustomerSearch(false);
                  setCustomerSearch('');
                }}
                title="Crear nuevo cliente"
                className="shrink-0 w-12 h-12 rounded-xl bg-green-500 text-white flex items-center justify-center active:scale-90 transition-transform shadow-lg shadow-green-500/20"
              >
                <Plus size={22} />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-2">
            {customerResults.length > 0 ? (
              <div className="space-y-1">
                {customerResults.map(c => (
                  <button
                    key={c.id}
                    onClick={() => pickCustomer(c)}
                    className="w-full text-left px-4 py-3.5 rounded-xl hover:bg-slate-700/40 active:bg-slate-700/60 transition-colors"
                  >
                    <p className="text-sm font-medium text-white">{c.name}</p>
                    {c.rif && <p className="text-xs text-slate-500 mt-0.5">{c.documentType || 'V'}-{c.rif}</p>}
                  </button>
                ))}
              </div>
            ) : customerSearch.trim() ? (
              <p className="text-center text-slate-500 text-sm py-8">No se encontraron clientes</p>
            ) : (
              <p className="text-center text-slate-500 text-sm py-8">Escribe para buscar clientes</p>
            )}
          </div>
          <div className="px-4 py-3 border-t border-slate-700/50">
            <button
              onClick={() => {
                openCreateClient();
                setShowCustomerSearch(false);
                setCustomerSearch('');
              }}
              className="w-full py-3 rounded-xl border border-green-500/30 bg-green-500/10 text-green-400 text-sm font-medium flex items-center justify-center gap-2 active:bg-green-500/20"
            >
              <Plus size={16} /> Crear nuevo cliente
            </button>
          </div>
        </div>
      )}

      {/* Aviso (no bloqueante): la factura quedaria con el cliente por defecto */}
      {showCustomerReminder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl max-w-sm w-full p-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                <User size={18} className="text-amber-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-white">Cliente no asignado</h3>
                <p className="text-sm text-slate-300 mt-1">
                  Esta factura se va a aparcar con el{' '}
                  <span className="font-semibold text-amber-300">cliente por defecto</span>. ¿Deseas asignarle un cliente?
                </p>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => { setShowCustomerReminder(false); doSaveInvoice(); }}
                className="flex-1 py-2.5 rounded-xl border border-slate-600 text-slate-300 text-sm font-medium hover:bg-slate-700/50 transition-colors"
              >
                No, aparcar asi
              </button>
              <button
                onClick={goAssignCustomer}
                className="flex-1 py-2.5 rounded-xl bg-green-500 text-white text-sm font-bold hover:bg-green-600 transition-colors"
              >
                Si, asignar cliente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Aviso: cliente sin telefono — invita a agregarlo abriendo el modal de edicion */}
      {showPhoneReminder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl max-w-sm w-full p-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                <User size={18} className="text-amber-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-white">Cliente sin telefono</h3>
                <p className="text-sm text-slate-300 mt-1">
                  <span className="font-semibold text-white">{customerName}</span> no tiene un numero de
                  telefono registrado. ¿Deseas agregarlo ahora?
                </p>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowPhoneReminder(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-600 text-slate-300 text-sm font-medium hover:bg-slate-700/50 transition-colors"
              >
                Ahora no
              </button>
              <button
                onClick={() => { setShowPhoneReminder(false); openEditClient(); }}
                className="flex-1 py-2.5 rounded-xl bg-green-500 text-white text-sm font-bold hover:bg-green-600 transition-colors"
              >
                Agregar telefono
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Aviso: cliente sin direccion (solo si la empresa exige direccion) — invita a agregarla */}
      {showAddressReminder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl max-w-sm w-full p-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                <User size={18} className="text-amber-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-white">Cliente sin direccion</h3>
                <p className="text-sm text-slate-300 mt-1">
                  <span className="font-semibold text-white">{customerName}</span> no tiene una direccion
                  registrada. ¿Deseas agregarla ahora?
                </p>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowAddressReminder(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-600 text-slate-300 text-sm font-medium hover:bg-slate-700/50 transition-colors"
              >
                Ahora no
              </button>
              <button
                onClick={() => { setShowAddressReminder(false); openEditClient(); }}
                className="flex-1 py-2.5 rounded-xl bg-green-500 text-white text-sm font-bold hover:bg-green-600 transition-colors"
              >
                Agregar direccion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pending Invoices Drawer — full-screen on mobile */}
      {pendingDrawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="hidden md:block flex-1 bg-black/50" onClick={() => setPendingDrawerOpen(false)} />
          <div className="w-full md:max-w-md bg-slate-800 md:border-l md:border-slate-700 flex flex-col shadow-2xl">
            <div className="px-4 md:px-5 py-4 border-b border-slate-700/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PanelRightOpen size={18} className="text-amber-400" />
                <h2 className="text-lg font-bold text-white">Facturas en espera</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400">{visiblePendingInvoices.length}</span>
              </div>
              <button onClick={() => setPendingDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400"><X size={18} /></button>
            </div>

            {mySellerId && (
              <div className="px-4 md:px-5 py-2.5 border-b border-slate-700/50 flex gap-2">
                <button
                  onClick={() => setPendingFilterMine(true)}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${pendingFilterMine ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'bg-slate-700/30 text-slate-400 border border-transparent hover:bg-slate-700/50'}`}
                >
                  Mis facturas
                </button>
                <button
                  onClick={() => setPendingFilterMine(false)}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${!pendingFilterMine ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'bg-slate-700/30 text-slate-400 border border-transparent hover:bg-slate-700/50'}`}
                >
                  Todas
                </button>
              </div>
            )}

            {/* Buscador por nombre o cedula del cliente */}
            <div className="px-4 md:px-5 py-2.5 border-b border-slate-700/50">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={pendingSearch}
                  onChange={e => setPendingSearch(e.target.value)}
                  placeholder="Buscar por cliente o cedula..."
                  className="input-field !py-2 text-sm pl-9 pr-9 w-full"
                />
                {pendingSearch && (
                  <button
                    onClick={() => setPendingSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-500 hover:text-white"
                    aria-label="Limpiar busqueda"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {visiblePendingInvoices.length === 0 ? (
                <div className="text-center py-12 text-slate-600 text-sm">{pendingSearchTrim ? 'Ninguna factura coincide con la busqueda' : (mySellerId && pendingFilterMine ? 'No tienes facturas en espera' : 'No hay facturas en espera')}</div>
              ) : visiblePendingInvoices.map(inv => {
                const lockedByOther = inv.lockedById && inv.lockedById !== userId;
                const lockedByMe = inv.lockedById && inv.lockedById === userId;
                return (
                <div key={inv.id} className={`card p-4 space-y-2 ${lockedByOther ? 'opacity-60' : ''}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-mono text-green-400">{inv.number || 'Sin numero'}</span>
                    <span className="text-xs text-slate-500">{timeAgo(inv.createdAt)}</span>
                  </div>
                  {(lockedByOther || lockedByMe) && (
                    <div className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-md ${lockedByOther ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
                      <Lock size={11} />
                      {lockedByOther ? `Editando: ${inv.lockedByName || 'otro usuario'}` : 'Editando por ti'}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <User size={12} className="text-slate-500" />
                    <span className="text-sm text-slate-300">{inv.customer?.name || 'Sin cliente'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserCheck size={12} className="text-slate-500" />
                    <span className="text-xs text-slate-400">{inv.seller?.name || 'Sin vendedor'}</span>
                  </div>
                  {inv.intendedPaymentMethod && (
                    <div className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-md bg-violet-500/10 text-violet-300 border border-violet-500/20 w-fit font-medium">
                      <CreditCard size={11} />
                      Pagará con {inv.intendedPaymentMethod.name}
                    </div>
                  )}
                  {inv.onlineOrderNumber && (
                    <div className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-md bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 w-fit font-medium">
                      <Store size={11} />
                      Tienda online · {inv.onlineOrderNumber}
                    </div>
                  )}
                  {inv.fromPortal && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 w-fit font-medium">
                        <ShoppingBag size={11} />
                        Cliente{inv.portalNote ? ` · ${inv.portalNote}` : ''}
                      </span>
                      {(!inv.staffSeenAt || (inv.clientUpdatedAt && new Date(inv.clientUpdatedAt) > new Date(inv.staffSeenAt))) && (
                        <span className="text-xs px-2 py-1 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/20 font-medium">Modificado</span>
                      )}
                    </div>
                  )}
                  <div className="text-xs text-slate-500">
                    {inv.items?.slice(0, 2).map((it: any, i: number) => (
                      <span key={i}>{it.productName} x{it.quantity}{i < 1 && inv.items.length > 1 ? ', ' : ''}</span>
                    ))}
                    {(inv.totalItems || inv.items?.length || 0) > 2 && (
                      <span className="text-slate-600"> y {(inv.totalItems || inv.items?.length || 0) - 2} mas</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-700/30">
                    <span className="text-sm font-bold text-white">${inv.totalUsd?.toFixed(2)}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (cart.length > 0) { setConfirmRetake(inv.id); } else { retakeInvoice(inv); }
                        }}
                        disabled={!!lockedByOther}
                        className="px-3 py-2 md:py-1.5 rounded-lg text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-green-500/10"
                      >
                        Retomar
                      </button>
                      <button
                        onClick={() => setConfirmCancel(inv.id)}
                        disabled={!!lockedByOther}
                        className="px-3 py-2 md:py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-500/10"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>

                  {/* Confirm retake */}
                  {confirmRetake === inv.id && (
                    <div className="mt-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <p className="text-xs text-amber-300 mb-2">Descartar la venta actual y retomar esta factura?</p>
                      <div className="flex gap-2">
                        <button onClick={() => retakeInvoice(inv)} className="px-3 py-1 rounded text-xs font-medium bg-amber-500 text-black hover:bg-amber-400">Si, retomar</button>
                        <button onClick={() => setConfirmRetake(null)} className="px-3 py-1 rounded text-xs text-slate-400 hover:text-white">No</button>
                      </div>
                    </div>
                  )}

                  {/* Confirm delete */}
                  {confirmCancel === inv.id && (
                    <div className="mt-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                      <p className="text-xs text-red-300 mb-2">Eliminar esta factura?</p>
                      <div className="flex gap-2">
                        <button onClick={() => deletePendingInvoice(inv.id)} className="px-3 py-1 rounded text-xs font-medium bg-red-500 text-white hover:bg-red-400">Si, eliminar</button>
                        <button onClick={() => setConfirmCancel(null)} className="px-3 py-1 rounded text-xs text-slate-400 hover:text-white">No</button>
                      </div>
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <SeniatModal
        isOpen={seniatOpen}
        onClose={() => setSeniatOpen(false)}
        onResult={handleSeniatResult}
        initialRif={clientForm.rif ? `${clientForm.documentType}${clientForm.rif.replace(/\D/g, '')}` : ''}
      />

      {/* Autorizar agregar un producto sin stock (clave de supervisor) */}
      <DynamicKeyModal
        isOpen={!!negKeyProduct}
        onClose={() => setNegKeyProduct(null)}
        onAuthorized={() => { if (negKeyProduct) addToCart(negKeyProduct, true); setNegKeyProduct(null); }}
        permission="SELL_NEGATIVE_STOCK"
        action="Autorizar venta sin stock"
        entityType="Product"
        entityId={negKeyProduct?.id}
        title="Autorizar venta sin stock"
        description={negKeyProduct ? `Clave de supervisor para agregar "${negKeyProduct.name}" sin stock` : 'Clave de supervisor'}
      />

      {/* Autorizar venta sin stock AL COBRAR (si el backend bloqueo por stock; p. ej. el flag
          se perdio al mover la factura de una PC/caja a otra). Reintenta el cobro autorizado. */}
      <DynamicKeyModal
        isOpen={negStockKeyOpen}
        onClose={() => { setNegStockKeyOpen(false); negStockRetryRef.current = null; }}
        onAuthorized={() => { setNegStockKeyOpen(false); const fn = negStockRetryRef.current; negStockRetryRef.current = null; fn?.(); }}
        permission="SELL_NEGATIVE_STOCK"
        action="Autorizar venta sin stock al cobrar"
        title="Venta sin stock"
        description="Uno o mas productos no tienen stock suficiente. Ingresa la clave de supervisor para autorizar y cobrar la factura."
      />

      {/* Autorizar EXCEPCION de credito (vencidos o sobre cupo) con clave OVERRIDE_CREDIT_BLOCK.
          El credito normal (pre-aprobado, dentro de cupo y sin vencidos) NO pide clave. */}
      <DynamicKeyModal
        isOpen={creditKeyOpen}
        onClose={() => setCreditKeyOpen(false)}
        onAuthorized={() => { setCreditKeyOpen(false); handleConfirmCredit(true); }}
        permission="OVERRIDE_CREDIT_BLOCK"
        action="Autorizar credito con vencidos o sobre cupo"
        entityType="Customer"
        entityId={customerId || undefined}
        title="Autorizar excepcion de credito"
        description={customerName ? `El cliente "${customerName}" tiene facturas vencidas o excede su cupo. Clave de supervisor para autorizar.` : 'Clave de supervisor para autorizar la excepcion de credito'}
      />

      {/* ═══ Aviso suave de existencia (no bloquea; el usuario decide) ═══
          Va aca (modales compartidos) para que aparezca tanto en movil como en escritorio. */}
      {stockWarn && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setStockWarn(null)}>
          <div className="bg-slate-800 border border-amber-500/30 rounded-xl w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-700 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0">
                <PackageX className="text-amber-400" size={20} />
              </div>
              <h2 className="text-lg font-semibold text-white">
                {stockWarn.available <= 0 ? 'Sin existencia' : 'Existencia insuficiente'}
              </h2>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm text-slate-200">
                <strong>{stockWarn.name}</strong>{' '}
                {stockWarn.available <= 0
                  ? 'no tiene existencia disponible.'
                  : <>tiene solo <strong className="text-amber-400">{stockWarn.available}</strong> disponible(s) y estás colocando <strong className="text-amber-400">{stockWarn.requested}</strong>.</>}
              </p>
              <p className="text-sm text-slate-400">¿Deseas agregarlo de todos modos?</p>
            </div>
            <div className="px-5 py-4 border-t border-slate-700 flex items-center justify-end gap-3">
              <button type="button" onClick={() => setStockWarn(null)} className="btn-secondary !py-2 text-sm">No, cancelar</button>
              <button
                type="button"
                onClick={() => stockWarn.onConfirm()}
                className="!py-2 px-4 text-sm rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 flex items-center gap-2 transition-colors"
              >
                <PackageX size={16} /> Sí, agregar igual
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Modal liviano: opciones de productos elegibles para un combo ═══ */}
      {comboOptionsModal && (() => {
        const q = comboOptionsSearch.trim().toLowerCase();
        const filtered = comboOptionsProducts.filter((p) => {
          if (!q) return true;
          return (
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.code || '').toLowerCase().includes(q)
          );
        });
        const liveSuggestion = comboSuggestions.find(s => s.comboId === comboOptionsModal.comboId);
        const remainingForCombo = liveSuggestion?.remainingRewardQty ?? 0;
        return (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
            onClick={() => setComboOptionsModal(null)}
          >
            <div
              className="bg-slate-800 border border-emerald-500/35 rounded-2xl w-full max-w-lg max-h-[82vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-700/60 flex items-start justify-between gap-3 bg-gradient-to-r from-emerald-500/10 to-transparent">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-300 shrink-0" />
                    <h2 className="text-base font-bold text-white truncate">
                      {comboOptionsModal.comboName}
                    </h2>
                  </div>
                  {comboOptionsModal.promoText && (
                    <p className="text-xs text-emerald-300 mt-0.5">{comboOptionsModal.promoText}</p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">
                    {remainingForCombo > 0
                      ? `Disponibles en esta factura: hasta ${remainingForCombo} und.`
                      : 'Cupo de este combo completado en el carrito.'}
                    {' · '}
                    {comboOptionsModal.benefitType === 'FIXED_PRICE'
                      ? `Precio promo $${comboOptionsModal.benefitValue.toFixed(2)}`
                      : `Descuento -${comboOptionsModal.benefitValue}%`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComboOptionsModal(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white shrink-0"
                  aria-label="Cerrar"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="px-4 py-2.5 border-b border-slate-700/50">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={comboOptionsSearch}
                    onChange={e => setComboOptionsSearch(e.target.value)}
                    placeholder="Filtrar por nombre o código..."
                    className="input-field !py-2 !pl-9 text-sm w-full"
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {comboOptionsLoading ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-slate-400 text-sm">
                    <Loader2 size={18} className="animate-spin text-emerald-400" />
                    Buscando productos elegibles...
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="py-10 text-center text-slate-500 text-sm">
                    No se encontraron productos disponibles para este combo.
                  </div>
                ) : (
                  filtered.map((p) => {
                    const promo = computePromoPrice(p.priceDetal, comboOptionsModal);
                    const rawStock = sellableStock(p);
                    const avail = Math.max(0, roundQty2(rawStock - (reservedStock[p.id] || 0)));
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-700/50 hover:border-emerald-500/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-white truncate" title={p.name}>{p.name}</p>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                            {p.code && <span className="font-mono text-slate-500">{p.code}</span>}
                            {!p.isService && (
                              <span className={avail > 0 ? 'text-emerald-400' : 'text-amber-400'}>
                                Disp: {avail}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] text-slate-500 line-through">${Number(p.priceDetal).toFixed(2)}</div>
                          <div className="text-sm font-bold text-emerald-400">
                            ${(promo ?? p.priceDetal).toFixed(2)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => addSuggestedProduct(p, remainingForCombo <= 1)}
                          className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 active:scale-95 transition-all"
                        >
                          + Agregar
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );

  // ── Unified return with modals ──────────────────────────────────────────
  if (isMobile) {
    return (
      <>
        {renderMobileLayout()}
        {renderSharedModals()}
      </>
    );
  }

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col lg:flex-row gap-4 p-4">
      {/* LEFT: Product catalog */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="mb-3 flex items-center gap-2">
          <div className="p-2 rounded-xl bg-green-500/10 border border-green-500/20">
            <Monitor className="text-green-400" size={20} />
          </div>
          <h1 className="text-xl font-bold text-white">Punto de Venta</h1>
          {selectedCashRegister && (
            <button
              onClick={() => { fetchCashRegisters(); setShowCashModal(true); }}
              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-slate-700/60 border border-slate-600 text-slate-300 hover:border-green-500/30 hover:text-white transition-colors"
              title="Cambiar caja"
            >
              <ArrowRightLeft size={12} />
              {selectedCashRegister.name}
            </button>
          )}
          {exchangeRate > 0 && (
            <span className="text-xs px-2 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400">
              Tasa: Bs {exchangeRate.toFixed(4)}
            </span>
          )}
          {/* Pending invoices button */}
          <button
            onClick={() => { fetchPending(); setPendingDrawerOpen(true); }}
            className="ml-auto flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-600 hover:border-amber-500/40 hover:bg-amber-500/5 text-sm text-slate-300 hover:text-white transition-colors"
          >
            <Clock size={16} className="text-amber-400" />
            En espera
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-black min-w-[20px] text-center">{pendingCount}</span>
            )}
          </button>
        </div>

        {message && (
          <div className={`mb-3 px-4 py-2.5 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
            {message.text}
          </div>
        )}

        {/* Search bar */}
        <div className="card p-3 mb-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
              <input
                type="text"
                placeholder="Buscar producto por nombre, codigo o codigo de barras..."
                value={searchQuery}
                onChange={e => handleProductSearch(e.target.value)}
                onKeyDown={e => {
                  if (searchResults.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setProductHighlight(i => Math.min(i + 1, searchResults.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setProductHighlight(i => Math.max(i - 1, 0));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const p = searchResults[productHighlight];
                    if (p) pickProduct(p);
                  } else if (e.key === 'Escape') {
                    setSearchResults([]);
                  }
                }}
                className="input-field pl-9 !py-2.5 text-sm"
                autoFocus
              />
              {searching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-500" size={16} />}
            </div>
            <button onClick={toggleScanner} className={`p-2.5 rounded-lg border transition-colors ${scannerActive ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'}`} title="Escanear codigo de barras">
              <Camera size={20} />
            </button>
            <button onClick={() => { setLostSalePreset(null); setShowLostSale(true); }} className="p-2.5 rounded-lg border border-slate-600 bg-slate-700/50 text-slate-400 hover:text-amber-400 hover:border-amber-500/30 transition-colors" title="Registrar venta perdida">
              <PackageX size={20} />
            </button>
          </div>

          {scannerActive && (
            <div className="mt-3 rounded-lg overflow-hidden border border-slate-700">
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-48 object-cover" />
            </div>
          )}
        </div>

        {/* Search results */}
        {searchResults.length > 0 && (
          <div className="card mb-3 max-h-80 overflow-y-auto">
            {searchResults.map((product, pIdx) => {
              const prodStock = sellableStock(product);
              const reserved = reservedStock[product.id] || 0;
              const available = prodStock - reserved;
              const blockNoStock = companyConfig?.allowNegativeStock === false && prodStock <= 0 && !product.isService;
              return (
              <button
                key={product.id}
                ref={pIdx === productHighlight ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                onMouseEnter={() => setProductHighlight(pIdx)}
                onClick={() => pickProduct(product)}
                title={blockNoStock ? 'Sin stock — clic para registrar venta perdida' : undefined}
                className={`w-full flex items-center justify-between px-4 py-3 border-b border-slate-700/30 last:border-0 text-left transition-colors ${pIdx === productHighlight ? (blockNoStock ? 'bg-amber-500/5' : 'bg-slate-700/40') : product.isOnSale ? 'bg-amber-400/10' : ''}`}
              >
                {product.primaryImageThumbUrl ? (
                  <img
                    src={product.primaryImageThumbUrl}
                    alt=""
                    onClick={(e) => { e.stopPropagation(); setLightbox({ url: product.primaryImageMediumUrl || product.primaryImageThumbUrl, code: product.code, name: product.name, description: product.description ?? null }); }}
                    className="w-10 h-10 rounded object-cover border border-slate-700 flex-shrink-0 mr-3 cursor-zoom-in"
                  />
                ) : (
                  <div className="w-10 h-10 rounded bg-slate-800 border border-slate-700 flex-shrink-0 mr-3 flex items-center justify-center">
                    <ImageIcon size={16} className="text-slate-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-500">{product.code}{product.supplierRef ? ` - ${product.supplierRef}` : ''}</span>
                    <span className="text-sm text-white font-medium truncate">{product.name}</span>
                    {product.isOnSale && <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold text-amber-950 bg-amber-400 whitespace-nowrap shrink-0">🏷️ Oferta</span>}
                    {product.saleBlocked && <span className="text-[10px] px-1.5 py-0.5 rounded-full text-red-400 bg-red-500/10 border border-red-500/20 whitespace-nowrap shrink-0">Bloqueado</span>}
                  </div>
                  {product.barcode && <span className="text-xs text-slate-600">CB: {product.barcode}</span>}
                </div>
                <div className="flex items-center gap-4 flex-shrink-0 ml-3">
                  <div className="text-right">
                    <div className="text-sm font-medium text-green-400">${product.priceDetal?.toFixed(2)}</div>
                    {exchangeRate > 0 && <div className="text-xs text-slate-500">Bs {fmtBs((product.priceDetal || 0) * exchangeRate)}</div>}
                  </div>
                  {blockNoStock ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded-full text-amber-400 bg-amber-500/10 border border-amber-500/20 font-medium whitespace-nowrap">Sin stock</span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); setNegKeyProduct(product); }}
                        title="Autorizar venta sin stock (clave de supervisor)"
                        className="text-xs px-2 py-0.5 rounded-full text-slate-300 bg-slate-700/60 border border-slate-600 hover:text-amber-300 hover:border-amber-500/40 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Lock size={11} /> Autorizar
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-end gap-0.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${prodStock > 0 ? 'text-green-400 bg-green-500/10' : 'text-red-400 bg-red-500/10'}`}>
                        Stock: {prodStock}
                      </span>
                      {reserved > 0 && (
                        <span className="text-xs font-semibold whitespace-nowrap text-red-500">
                          Disponible: {available} <span className="text-red-400 font-normal">({reserved} en espera)</span>
                        </span>
                      )}
                    </div>
                  )}
                  {blockNoStock ? <PackageX size={18} className="text-amber-400" /> : <Plus size={18} className="text-green-400" />}
                </div>
              </button>
              );
            })}
            {searchTotal > searchResults.length && (
              <p className="text-center text-xs text-amber-400 py-2 px-3 border-t border-slate-700/30">
                Mostrando {searchResults.length} de {searchTotal}. Refiná la búsqueda para ver el resto.
              </p>
            )}
          </div>
        )}

        {/* Empty state */}
        {cart.length === 0 && searchResults.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <ShoppingCart className="mx-auto text-slate-700 mb-3" size={48} />
              <p className="text-slate-500">Busca un producto para comenzar</p>
            </div>
          </div>
        )}
      </div>

      {/* Divisor arrastrable (solo escritorio). Doble clic = resetear al ancho por defecto. */}
      {isLg && (
        <div
          onPointerDown={startResize}
          onDoubleClick={resetCheckoutWidth}
          title="Arrastra para ajustar el ancho · Doble clic para restablecer"
          className="group relative w-1.5 shrink-0 self-stretch cursor-col-resize rounded-full bg-slate-700/60 hover:bg-green-500/60 transition-colors"
        >
          {/* Zona de agarre ampliada (invisible) para que sea facil de tomar */}
          <div className="absolute inset-y-0 -left-2.5 -right-2.5" />
          {/* Grip visual */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-70 group-hover:opacity-100">
            <span className="block w-0.5 h-1 rounded-full bg-slate-300 group-hover:bg-green-200" />
            <span className="block w-0.5 h-1 rounded-full bg-slate-300 group-hover:bg-green-200" />
            <span className="block w-0.5 h-1 rounded-full bg-slate-300 group-hover:bg-green-200" />
          </div>
        </div>
      )}

      {/* RIGHT: Cart */}
      <div
        className="w-full flex flex-col min-h-0 lg:shrink-0"
        style={isLg ? { width: `${checkoutWidth}px` } : undefined}
      >
        <div className="card flex-1 flex flex-col min-h-0">
          {/* Customer selector */}
          <div className="p-3 border-b border-slate-700/50">
            <div className="relative">
              {customerId ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-700/30">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-green-400" />
                    {/* Al ensanchar el panel (>=480px) se antepone la cedula/RIF: "V-27860712 - Diego Hernandez" */}
                    <span className="text-sm text-white">
                      {isLg && checkoutWidth >= 480 && customerRif ? `${customerRif} - ${customerName}` : customerName}
                    </span>
                    {creditBalance?.hasBalance && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-500/20 text-green-400 border border-green-500/30">
                        Saldo: ${creditBalance.totalUsd.toFixed(2)}
                      </span>
                    )}
                    {!customerIsDefault && (
                      <button
                        onClick={toggleSpecialTaxpayer}
                        title="Contribuyente especial: el sistema generará la retención de IVA al facturar a crédito"
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium border transition-colors ${
                          customerIsSpecial
                            ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                            : 'bg-slate-700/40 border-slate-600 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {customerIsSpecial ? '✓ Especial' : 'Contrib.?'}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {selectedCashRegister?.sessions?.[0] && (
                      <button
                        onClick={() => { setAdvanceMethodId(''); setAdvanceAmount(''); setAdvanceReference(''); setAdvanceNotes(''); setAdvanceModalOpen(true); }}
                        className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30 transition-colors"
                        title="Registrar anticipo"
                      >
                        + Anticipo
                      </button>
                    )}
                    <button onClick={openEditClient} className="p-1 rounded hover:bg-slate-600 text-slate-400 hover:text-blue-400" title="Editar cliente">
                      <Pencil size={13} />
                    </button>
                    <button onClick={() => { setCustomerId(null); setCustomerName(''); setCustomerRif(''); }} className="p-1 rounded hover:bg-slate-600 text-slate-500 hover:text-red-400">
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      ref={customerSearchInputRef}
                      type="text"
                      placeholder="Buscar cliente..."
                      value={customerSearch}
                      onChange={e => { setCustomerSearch(e.target.value); setShowCustomerSearch(true); }}
                      onFocus={() => setShowCustomerSearch(true)}
                      onKeyDown={e => {
                        if (customerResults.length === 0) return;
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setCustomerHighlight(i => Math.min(i + 1, customerResults.length - 1));
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setCustomerHighlight(i => Math.max(i - 1, 0));
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          const c = customerResults[customerHighlight];
                          if (c) pickCustomer(c);
                        } else if (e.key === 'Escape') {
                          setShowCustomerSearch(false);
                        }
                      }}
                      className="input-field !py-2 text-sm"
                    />
                    {showCustomerSearch && customerResults.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-20 max-h-40 overflow-y-auto">
                        {customerResults.map((c, cIdx) => (
                          <button
                            key={c.id}
                            ref={cIdx === customerHighlight ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                            onMouseEnter={() => setCustomerHighlight(cIdx)}
                            onClick={() => pickCustomer(c)}
                            className={`w-full text-left px-3 py-2 text-sm text-white border-b border-slate-700/30 last:border-0 transition-colors ${cIdx === customerHighlight ? 'bg-slate-700/40' : ''}`}
                          >
                            {c.name} {c.rif && <span className="text-slate-500 text-xs">({c.documentType || 'V'}-{c.rif})</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={openCreateClient}
                    className="p-2 rounded-lg border border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                    title="Crear cliente"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Interruptor Quitar IVA (escritorio) */}
          {renderExcludeIvaToggle(false)}

          {/* Descuento en lote (a todas las lineas; editable por linea despues) */}
          {cart.length > 1 && (
            <div className="px-3 pt-2 flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <Percent size={11} className="text-slate-500" /> Descuento a todos
              </span>
              <input
                type="number"
                value={bulkDiscount}
                onChange={e => setBulkDiscount(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { const v = parseFloat(bulkDiscount); if (!isNaN(v)) applyBulkDiscount(v); } }}
                placeholder="0"
                className="w-14 px-1.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs text-orange-400 text-right focus:outline-none focus:border-orange-500/50"
                step="0.5"
                min="0"
                max="90"
              />
              <button
                onClick={() => { const v = parseFloat(bulkDiscount); if (!isNaN(v)) applyBulkDiscount(v); }}
                className="px-2 py-1 rounded text-[11px] font-medium bg-orange-500/20 text-orange-300 border border-orange-500/30 hover:bg-orange-500/30 transition-colors"
              >
                Aplicar a todos
              </button>
              <button
                onClick={() => { setBulkDiscount(''); applyBulkDiscount(0); }}
                className="px-2 py-1 rounded text-[11px] text-slate-400 border border-slate-600 hover:text-slate-200 transition-colors"
              >
                Quitar
              </button>
            </div>
          )}

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cart.length === 0 ? (
              <div className="text-center py-8 text-slate-600 text-sm">Carrito vacio</div>
            ) : cart.map(item => {
              const isReward = item.comboRole === 'REWARD';
              const isTrigger = item.comboRole === 'TRIGGER';
              const origPrice = item.comboOriginalPriceUsd ?? item.originalPrice;
              const unitShown = getDisplayUnitPrice(item);
              const strippedIva = isExcludeIvaActive && (IVA_RATES[item.ivaType] || 0) > 0;
              const brechaInfo = getItemBrechaInfo(item);
              const addedBrecha = isApplyBrechaActive && brechaInfo.appliedExtraBregaPct > 0;
              const lineTotalShown = unitShown * item.quantity * (1 - (item.discountPct || 0) / 100);
              const totalProdQty = productQtyMap.get(item.productId) ?? item.quantity;
              return (
              <div
                key={item.lineKey}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${isReward ? 'bg-emerald-500/[0.06] border-emerald-500/30' : 'bg-slate-700/20 border-slate-700/30'}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p
                      className="text-sm text-white line-clamp-2 leading-tight"
                      title={item.supplierRef ? `${item.supplierRef} - ${item.name}` : item.name}
                    >
                      {showCartCode && item.supplierRef ? (
                        <>
                          <span className="font-mono text-xs text-slate-400">{item.supplierRef}</span>
                          <span className="text-slate-500"> - </span>
                        </>
                      ) : null}
                      {item.name}
                    </p>
                    {isReward && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap"
                        title={`Precio promocional aplicado por combo "${item.comboName}"`}
                      >
                        <Tag size={10} /> Combo: {item.comboName}
                      </span>
                    )}
                    {isTrigger && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 whitespace-nowrap"
                        title={item.comboName ? `Activa el combo "${item.comboName}"` : 'Activa combo'}
                      >
                        <Sparkles size={10} /> Activa combo
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {!isReward && editingPriceItemId === item.lineKey ? (
                      <input
                        type="number"
                        value={editingPriceValue}
                        onChange={e => setEditingPriceValue(e.target.value)}
                        onBlur={() => confirmPriceOverride(item.lineKey)}
                        onKeyDown={e => { if (e.key === 'Enter') confirmPriceOverride(item.lineKey); if (e.key === 'Escape') setEditingPriceItemId(null); }}
                        className="w-20 px-1.5 py-0.5 rounded bg-slate-800 border border-green-500/50 text-xs text-green-400 text-right focus:outline-none"
                        step="0.01"
                        min="0"
                        autoFocus
                      />
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        {strippedIva && item.unitPrice > unitShown + 0.001 ? (
                          <span className="text-[11px] text-slate-500 line-through">${item.unitPrice.toFixed(2)}</span>
                        ) : addedBrecha && unitShown > item.unitPrice + 0.001 ? (
                          <span className="text-[11px] text-slate-500 line-through">${item.unitPrice.toFixed(2)}</span>
                        ) : isReward && origPrice > unitShown + 0.001 ? (
                          <span className="text-[11px] text-slate-500 line-through">${origPrice.toFixed(2)}</span>
                        ) : null}
                        <span className={`text-xs ${strippedIva ? 'text-amber-300 font-semibold' : addedBrecha ? 'text-sky-300 font-semibold' : isReward ? 'text-emerald-400 font-semibold' : 'text-green-400'}`}>
                          ${unitShown.toFixed(2)}
                        </span>
                      </span>
                    )}
                    {canOverridePrice && editingPriceItemId !== item.lineKey && (
                      isReward ? (
                        <button
                          type="button"
                          disabled
                          className="text-slate-700 cursor-not-allowed"
                          title="Precio promocional de combo — no se puede editar manualmente"
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      ) : (
                        <button
                          onClick={() => { setEditingPriceItemId(item.lineKey); setEditingPriceValue(unitShown.toFixed(2)); }}
                          className="text-slate-600 hover:text-slate-400"
                          title={isExcludeIvaActive ? 'Modificar precio sin IVA' : isApplyBrechaActive ? 'Modificar precio con brecha' : 'Modificar precio'}
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      )
                    )}
                    {item.priceOverridden && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/20">Precio modificado</span>
                    )}
                    {addedBrecha && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 font-medium">Brecha +{brechaInfo.appliedExtraBregaPct}%</span>
                    )}
                    {strippedIva ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-medium">Sin IVA</span>
                    ) : (
                      <span className="text-xs text-slate-600">{IVA_LABELS[item.ivaType]}</span>
                    )}
                    <div
                      className="flex items-center gap-0.5 ml-1"
                      title={isReward ? 'Precio promocional de combo — no admite descuento adicional' : undefined}
                    >
                      <Percent size={10} className={isReward ? 'text-slate-700' : 'text-slate-600'} />
                      <LineDiscountInput
                        value={isReward ? 0 : (item.discountPct || 0)}
                        disabled={isReward}
                        onExceedMax={() => setMessage({ type: 'error', text: 'El descuento maximo permitido es 90%.' })}
                        onChangePct={(pct) => {
                          if (isReward) return;
                          applyCartUpdate(prev => prev.map(c => c.lineKey === item.lineKey ? { ...c, discountPct: pct } : c));
                        }}
                      />
                    </div>
                    {item.discountPct > 0 && !isReward && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/20">-{item.discountPct}%</span>
                    )}
                  </div>
                  {companyConfig?.allowNegativeStock === false && !item.isService && totalProdQty > item.stock && (
                    <p className="text-[10px] text-red-400 mt-0.5">Stock disponible: {item.stock}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQuantity(item.lineKey, -1)} className="p-1 rounded hover:bg-slate-600 text-slate-400">
                    <Minus size={14} />
                  </button>
                  <QtyInput
                    value={item.quantity}
                    onCommit={(q) => setQuantity(item.lineKey, q)}
                    className="w-14 text-center text-sm text-white font-medium bg-slate-800 border border-slate-700 rounded px-1 py-0.5 focus:outline-none focus:border-green-500/50"
                  />
                  <button onClick={() => updateQuantity(item.lineKey, 1)} className="p-1 rounded hover:bg-slate-600 text-slate-400">
                    <Plus size={14} />
                  </button>
                </div>
                <span className="w-20 text-right leading-tight">
                  <span className="block text-sm text-white font-medium">${lineTotalShown.toFixed(2)}</span>
                  {exchangeRate > 0 && <span className="block text-[10px] text-slate-500">Bs {fmtBs(lineTotalShown * exchangeRate)}</span>}
                </span>
                <button onClick={() => removeItem(item.lineKey)} className="p-1 rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400">
                  <Trash2 size={14} />
                </button>
              </div>
              );
            })}
          </div>

          {/* Franja de sugerencias de combo */}
          {renderComboSuggestions()}

          {/* Seller section */}
          {(userSellerName || canSelectSeller) && (
            <div className="px-3 py-2 border-t border-slate-700/50">
              <div className="flex items-center gap-2">
                <User size={14} className="text-slate-500" />
                {canSelectSeller ? (
                  <select
                    value={selectedSellerId || ''}
                    onChange={e => setSelectedSellerId(e.target.value || null)}
                    className="input-field !py-1 !text-xs flex-1"
                  >
                    <option value="">Sin vendedor</option>
                    {sellers.map(s => (
                      <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs text-slate-400">Vendedor: <span className="text-white">{userSellerName}</span></span>
                )}
              </div>
            </div>
          )}

          {/* Pago previsto (vendedor marca Cashea/Crediagro para avisar al cajero) */}
          {renderIntendedPayment()}

          {/* Totals and actions */}
          <div className="border-t border-slate-700/50 p-3 space-y-2">
            <div className="flex justify-between text-sm"><span className="text-slate-400">Subtotal</span><span className="text-white">${subtotalUsd.toFixed(2)}</span></div>
            {Object.entries(ivaByType).filter(([, v]) => v > 0).map(([type, amount]) => (
              <div key={type} className="flex justify-between text-xs">
                <span className="text-slate-500">IVA {IVA_LABELS[type]}</span>
                <span className="text-slate-400">${amount.toFixed(2)}</span>
              </div>
            ))}
            {isExcludeIvaActive && (
              <div className="flex justify-between text-xs text-amber-300">
                <span>IVA (Sin IVA aplicado)</span>
                <span>$0.00</span>
              </div>
            )}
            {totalComboSavingsUsd > 0 && (
              <div className="flex justify-between text-xs text-emerald-400 font-medium">
                <span className="flex items-center gap-1"><Tag size={11} /> Ahorro por combos</span>
                <span>-${totalComboSavingsUsd.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold border-t border-slate-700/50 pt-2">
              <span className="text-white">Total USD</span>
              <span className="text-green-400">${totalUsd.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Total Bs</span>
              <span className="text-slate-300">Bs {fmtBs(totalBs)}</span>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleSaveQuotation}
                disabled={cart.length === 0 || processing}
                className="btn-secondary !py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                title="Guardar cotizacion"
              >
                <FileCheck size={16} />
              </button>
              {userRole === 'SELLER' ? (
                <button
                  onClick={handleSaveInvoice}
                  disabled={cart.length === 0 || processing}
                  className="btn-primary flex-1 !py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {processing ? <Loader2 className="animate-spin" size={16} /> : <ShoppingCart size={16} />}
                  Guardar pre-factura
                </button>
              ) : (
                <>
                  <button
                    onClick={handleSaveInvoice}
                    disabled={cart.length === 0 || processing}
                    className="btn-secondary flex-1 !py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {processing ? <Loader2 className="animate-spin" size={16} /> : <Clock size={16} />}
                    Aparcar
                  </button>
                  <button
                    onClick={openPayModal}
                    disabled={cart.length === 0 || processing}
                    className="btn-primary flex-1 !py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                    title="Cobrar (F9)"
                  >
                    <DollarSign size={16} /> Cobrar
                    <span className="hidden lg:inline text-[10px] font-semibold text-white/70 border border-white/30 rounded px-1 py-0.5 leading-none">F9</span>
                  </button>
                  <button
                    onClick={() => setCreditModalOpen(true)}
                    disabled={cart.length === 0 || processing}
                    className="!py-3 px-3 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors disabled:opacity-50"
                    title="Facturar a credito"
                  >
                    <CreditCard size={18} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {renderSharedModals()}

      {/* Anticipo Modal */}
      {advanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setAdvanceModalOpen(false)}>
          <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/50">
              <h2 className="text-lg font-semibold text-slate-100">Registrar Anticipo</h2>
              <button onClick={() => setAdvanceModalOpen(false)} className="text-slate-400 hover:text-slate-200"><X size={20} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-sm text-slate-400">
                Cliente: <span className="text-white font-medium">{customerName}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Monto USD *</label>
                  <input type="number" value={advanceAmount} onChange={e => {
                    const usd = e.target.value;
                    setAdvanceAmount(usd);
                    setAdvanceAmountBs(usd && exchangeRate > 0 ? (Number(usd) * exchangeRate).toFixed(2) : '');
                  }} step="0.01" min="0.01"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200" placeholder="0.00" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Monto Bs</label>
                  <input type="number" value={advanceAmountBs} onChange={e => {
                    const bs = e.target.value;
                    setAdvanceAmountBs(bs);
                    setAdvanceAmount(bs && exchangeRate > 0 ? (Number(bs) / exchangeRate).toFixed(2) : '');
                  }} step="0.01" min="0.01"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200" placeholder="0.00" />
                  {exchangeRate > 0 && <p className="text-xs text-slate-500 mt-1">Tasa: {exchangeRate.toFixed(4)} Bs/$</p>}
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Metodo de pago *</label>
                <select value={advanceMethodId} onChange={e => setAdvanceMethodId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200">
                  <option value="">Seleccionar...</option>
                  {paymentMethods.filter(pm => pm.isActive && pm.id !== 'pm_saldo_favor').map(pm => (
                    <option key={pm.id} value={pm.id}>{pm.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Referencia</label>
                <input type="text" value={advanceReference} onChange={e => setAdvanceReference(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200" placeholder="Opcional" />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Notas</label>
                <input type="text" value={advanceNotes} onChange={e => setAdvanceNotes(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200" placeholder="Opcional" />
              </div>
              <button
                onClick={submitAdvance}
                disabled={!advanceAmount || Number(advanceAmount) <= 0 || !advanceMethodId || savingAdvance}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50 transition-colors"
              >
                {savingAdvance ? 'Guardando...' : 'Registrar Anticipo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
