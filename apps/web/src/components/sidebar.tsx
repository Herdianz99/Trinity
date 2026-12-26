'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Settings,
  Users,
  Package,
  Store,
  ShoppingCart,
  Warehouse,
  Receipt,
  Printer,
  Upload,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Menu,
  X,
  Layers,
  Tag,
  BookA,
  Bot,
  MessagesSquare,
  Shuffle,
  SearchX,
  Truck,
  BoxesIcon,
  ArrowLeftRight,
  ClipboardCheck,
  Activity,
  Building2,
  AlertTriangle,
  Monitor,
  Tv,
  FileText,
  UserCheck,
  SlidersHorizontal,
  Megaphone,
  FileCheck,
  Banknote,
  Landmark,
  History,
  HandCoins,
  Coins,
  CreditCard,
  MessageCircle,
  BookOpen,
  BarChart3,
  Shield,
  TrendingUp,
  FileX2,
  Wallet,
  CalendarClock,
  KeyRound,
  PackagePlus,
  ClipboardList,
  Repeat,
  PackageSearch,
  PackageCheck,
  Tags,
  PackageX,
  Camera,
  Barcode,
  ScanLine,
  Bell,
  BellRing,
  Route,
  Clock,
  Inbox,
  PiggyBank,
} from 'lucide-react';
import CompanySwitcher from '@/components/company-switcher';
import OnlineOrdersAlert from '@/components/online-orders-alert';
import TotemCallsAlert from '@/components/totem-calls-alert';

interface MenuItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  // Permiso propio del item: si se define, el item se muestra a quien tenga el
  // permiso de la seccion O alguno de estos permisos. Sirve para dar acceso fino (ej. solo
  // "Consultar articulos" + "Etiquetas" sin todo el modulo inventory).
  permission?: string | string[];
  // Solo visible si la integracion con la empresa socia esta activa.
  integrationOnly?: boolean;
  // Solo visible si la empresa activó el flag useScanDispatch (opt-in por empresa).
  scanDispatchOnly?: boolean;
  // Solo visible si la empresa activó el flag useAlmacenOps (opt-in por empresa).
  almacenOpsOnly?: boolean;
  // Solo visible si la empresa activó el portal de clientes (clientPortalEnabled).
  clientPortalOnly?: boolean;
  // Solo visible si la empresa activó la campaña de WhatsApp (whatsappCampaignEnabled).
  whatsappCampaignOnly?: boolean;
  // Solo visible si la empresa activó el módulo de combos (combosEnabled).
  combosOnly?: boolean;
  // Solo visible si la empresa activó el control de recepción de compras y SLA.
  purchaseReceptionOnly?: boolean;
  // Solo visible si la empresa activó el presupuesto mensual de gastos (o para ADMIN).
  expenseBudgetOnly?: boolean;
  // Exige SU permiso propio aunque el usuario tenga el de la sección.
  strictPermission?: boolean;
  // Solo visible para ADMIN.
  adminOnly?: boolean;
  // Solo visible para ADMIN y RRHH (bloqueado para SUPERVISOR y otros roles).
  hrInboxOnly?: boolean;
}

interface MenuSection {
  key: string;
  label: string;
  icon: React.ReactNode;
  permission: string;
  items: MenuItem[];
}

const menuSections: MenuSection[] = [
  {
    key: 'sales',
    label: 'VENTAS',
    icon: <Banknote size={20} />,
    permission: 'sales',
    items: [
      { label: 'POS', href: '/sales/pos', icon: <Monitor size={18} /> },
      { label: 'Pedidos de clientes', href: '/sales/pedidos-clientes', icon: <ClipboardList size={18} />, permission: 'pedidos-clientes', clientPortalOnly: true, strictPermission: true },
      { label: 'Facturas', href: '/sales/invoices', icon: <FileText size={18} /> },
      { label: 'Cotizaciones', href: '/quotations', icon: <FileCheck size={18} /> },
      { label: 'Notas Cr/Db', href: '/credit-debit-notes?scope=sale', icon: <FileX2 size={18} /> },
      { label: 'Retenciones clientes', href: '/sales/customer-retentions', icon: <Shield size={18} /> },
      { label: 'Clientes', href: '/sales/customers', icon: <UserCheck size={18} /> },
      { label: 'Combos', href: '/sales/combos', icon: <Tags size={18} />, permission: 'combos', combosOnly: true, strictPermission: true },
      { label: 'Campaña WhatsApp', href: '/sales/campana-whatsapp', icon: <MessageCircle size={18} />, permission: 'campana-whatsapp', whatsappCampaignOnly: true, strictPermission: true },
    ],
  },
  {
    key: 'pedidos',
    label: 'PEDIDOS',
    icon: <PackageCheck size={20} />,
    permission: 'pedidos',
    items: [
      { label: 'Pedidos a proveedor', href: '/pedidos', icon: <PackageCheck size={18} /> },
    ],
  },
  {
    key: 'commands',
    label: 'COMANDAS',
    icon: <ClipboardList size={20} />,
    permission: 'commands',
    items: [
      { label: 'Control de Comandas', href: '/commands', icon: <ClipboardList size={18} /> },
      { label: 'Por despachar', href: '/dispatch', icon: <Truck size={18} /> },
      { label: 'Despacho verificado', href: '/dispatch/scan', icon: <ScanLine size={18} />, scanDispatchOnly: true },
    ],
  },
  {
    key: 'store',
    label: 'TIENDA',
    icon: <ShoppingCart size={20} />,
    permission: 'store',
    items: [
      { label: 'Pedidos online', href: '/store/orders', icon: <ShoppingCart size={18} /> },
      { label: 'Personalización', href: '/store/personalizacion', icon: <Megaphone size={18} />, adminOnly: true },
    ],
  },
  {
    key: 'chatbot',
    label: 'CHATBOT',
    icon: <Bot size={20} />,
    permission: 'chatbot',
    items: [
      { label: 'Probar bot', href: '/chatbot', icon: <MessageCircle size={18} /> },
      { label: 'Conversaciones', href: '/chatbot/conversations', icon: <MessagesSquare size={18} /> },
      { label: 'Busquedas sin resultado', href: '/chatbot/missed', icon: <SearchX size={18} /> },
      { label: 'Venta cruzada', href: '/chatbot/cross-sell', icon: <Shuffle size={18} />, permission: 'chatbot-config', strictPermission: true },
      { label: 'Tótem', href: '/chatbot/totem', icon: <Tv size={18} />, permission: 'chatbot-config', strictPermission: true },
      { label: 'Configuracion', href: '/chatbot/config', icon: <Settings size={18} />, permission: 'chatbot-config', strictPermission: true },
    ],
  },
  {
    key: 'catalog',
    label: 'CATALOGO',
    icon: <Package size={20} />,
    permission: 'catalog',
    items: [
      { label: 'Productos', href: '/catalog/products', icon: <Package size={18} /> },
      { label: 'Categorias', href: '/catalog/categories', icon: <Layers size={18} /> },
      { label: 'Marcas', href: '/catalog/brands', icon: <Tag size={18} /> },
      { label: 'Sinonimos de busqueda', href: '/catalog/synonyms', icon: <BookA size={18} /> },
      { label: 'Ajuste de precios', href: '/catalog/price-adjustment', icon: <SlidersHorizontal size={18} /> },
      { label: 'Precios socio', href: '/catalog/partner-prices', icon: <ArrowLeftRight size={18} />, integrationOnly: true },
      { label: 'Traslados socio', href: '/catalog/partner-transfers', icon: <ArrowLeftRight size={18} />, integrationOnly: true },
      { label: 'Sesion de fotos', href: '/catalog/photo-session', icon: <Camera size={18} /> },
      { label: 'Sesion de codigos de barras', href: '/catalog/barcode-session', icon: <Barcode size={18} /> },
    ],
  },
  {
    key: 'inventory',
    label: 'INVENTARIO',
    icon: <Warehouse size={20} />,
    permission: 'inventory',
    items: [
      { label: 'Consultar articulos', href: '/inventory/articulos', icon: <PackageSearch size={18} />, permission: 'inventory-consult' },
      { label: 'Stock', href: '/inventory/stock', icon: <BoxesIcon size={18} /> },
      { label: 'Almacenes', href: '/inventory/warehouses', icon: <Building2 size={18} /> },
      { label: 'Transferencias', href: '/inventory/transfers', icon: <ArrowLeftRight size={18} /> },
      { label: 'Conteo fisico', href: '/inventory/count', icon: <ClipboardCheck size={18} /> },
      { label: 'Ajustes', href: '/inventory/adjustments', icon: <PackagePlus size={18} /> },
      { label: 'Reemplazos', href: '/inventory/replacements', icon: <Repeat size={18} />, permission: 'inventory-consult' },
      { label: 'Por despachar', href: '/dispatch', icon: <Truck size={18} />, permission: 'inventory-consult' },
      { label: 'Movimientos', href: '/inventory/movements', icon: <Activity size={18} /> },
      { label: 'Etiquetas', href: '/inventory/etiquetas', icon: <Tags size={18} />, permission: 'inventory-consult' },
      // Sesiones de catálogo accesibles también para el rol solo-consultor (inventory-consult).
      { label: 'Sesion de fotos', href: '/catalog/photo-session', icon: <Camera size={18} />, permission: 'inventory-consult' },
      { label: 'Sesion de codigos de barras', href: '/catalog/barcode-session', icon: <Barcode size={18} />, permission: 'inventory-consult' },
      { label: 'Alertas de inventario', href: '/inventory/alerts', icon: <AlertTriangle size={18} /> },
      {
        label: 'Recién llegados',
        href: '/inventory/arrivals',
        icon: <PackagePlus size={18} />,
        permission: ['sales', 'inventory-consult', 'purchases', 'exhibicion', 'almacen'],
      },
      { label: 'Bitácora de precios', href: '/inventory/price-log', icon: <History size={18} />, permission: 'bitacora-precios', strictPermission: true },
      { label: 'Control de recepción', href: '/purchases/receptions', icon: <ClipboardCheck size={18} />, permission: 'recepciones-compra', purchaseReceptionOnly: true, strictPermission: true },
    ],
  },
  {
    key: 'purchases',
    label: 'COMPRAS',
    icon: <ShoppingCart size={20} />,
    permission: 'purchases',
    items: [
      { label: 'Control de recepción', href: '/purchases/receptions', icon: <ClipboardCheck size={18} />, permission: 'recepciones-compra', purchaseReceptionOnly: true, strictPermission: true },
      { label: 'Facturas de compra', href: '/purchases', icon: <ShoppingCart size={18} /> },
      { label: 'Notas Cr/Db', href: '/credit-debit-notes?scope=purchase', icon: <FileX2 size={18} /> },
      { label: 'Retenciones IVA', href: '/purchases/retentions', icon: <Shield size={18} /> },
      { label: 'Retenciones ISLR', href: '/purchases/islr-retentions', icon: <FileCheck size={18} /> },
      { label: 'Analisis ABC', href: '/purchases/analysis', icon: <BarChart3 size={18} /> },
      { label: 'Analisis de compra', href: '/purchases/purchase-analysis', icon: <TrendingUp size={18} /> },
      { label: 'Sugerencias reorden', href: '/purchases/reorder', icon: <AlertTriangle size={18} /> },
      { label: 'Proveedores', href: '/catalog/suppliers', icon: <Truck size={18} /> },
    ],
  },
  {
    key: 'cash',
    label: 'CAJA',
    icon: <Banknote size={20} />,
    permission: 'cash',
    items: [
      { label: 'Cajas', href: '/cash', icon: <Banknote size={18} /> },
      { label: 'Sesiones', href: '/cash/sessions', icon: <History size={18} /> },
      { label: 'Movimientos', href: '/cash/movements', icon: <ArrowLeftRight size={18} /> },
      { label: 'Libro mayor', href: '/cash/ledger/entries', icon: <BookOpen size={18} /> },
    ],
  },
  {
    key: 'receivables',
    label: 'CxC',
    icon: <HandCoins size={20} />,
    permission: 'receivables',
    items: [
      { label: 'Cuentas por cobrar', href: '/receivables', icon: <HandCoins size={18} /> },
      { label: 'Recordatorios WhatsApp', href: '/receivables/recordatorios', icon: <MessageCircle size={18} /> },
      { label: 'Recibos de cobro', href: '/receipts/collection', icon: <FileText size={18} /> },
      { label: 'Por plataforma', href: '/receivables/platforms', icon: <CreditCard size={18} /> },
    ],
  },
  {
    key: 'payables',
    label: 'CxP',
    icon: <Receipt size={20} />,
    permission: 'payables',
    items: [
      { label: 'Cuentas por pagar', href: '/payables', icon: <Receipt size={18} /> },
      { label: 'Recibos de pago', href: '/receipts/payment', icon: <FileText size={18} /> },
      { label: 'Programación de pagos', href: '/payment-schedules', icon: <CalendarClock size={18} /> },
    ],
  },
  {
    key: 'expenses',
    label: 'GASTOS',
    icon: <Wallet size={20} />,
    permission: 'expenses',
    items: [
      { label: 'Gastos', href: '/expenses', icon: <Wallet size={18} /> },
      { label: 'Presupuesto', href: '/expenses/budget', icon: <PiggyBank size={18} />, expenseBudgetOnly: true },
      { label: 'Categorias', href: '/expenses/categories', icon: <Layers size={18} /> },
    ],
  },
  {
    key: 'payroll',
    label: 'NOMINA',
    icon: <Users size={20} />,
    permission: 'payroll',
    items: [
      { label: 'Empleados', href: '/payroll/employees', icon: <UserCheck size={18} /> },
      { label: 'Departamentos', href: '/payroll/departments', icon: <Building2 size={18} /> },
      { label: 'Cargos', href: '/payroll/positions', icon: <Layers size={18} /> },
      { label: 'Corridas', href: '/payroll/runs', icon: <ClipboardList size={18} /> },
      { label: 'Parametros', href: '/payroll/parameters', icon: <SlidersHorizontal size={18} /> },
      { label: 'Amonestaciones', href: '/payroll/disciplinary', icon: <AlertTriangle size={18} /> },
      { label: 'Tipos de falta', href: '/payroll/fault-types', icon: <Layers size={18} /> },
      { label: 'Notificaciones', href: '/rrhh/notificaciones', icon: <MessageCircle size={18} /> },
      { label: 'Buzón RRHH', href: '/rrhh/buzon', icon: <Inbox size={18} />, hrInboxOnly: true },
    ],
  },
  {
    key: 'incidents',
    label: 'INCIDENCIAS',
    icon: <Shield size={20} />,
    permission: 'incidents',
    items: [
      { label: 'Incidencias', href: '/incidents', icon: <AlertTriangle size={18} /> },
      { label: 'Tipos de incidencia', href: '/incidents/types', icon: <Layers size={18} /> },
      { label: 'Departamentos', href: '/incidents/departments', icon: <Building2 size={18} />, adminOnly: true },
    ],
  },
  {
    key: 'camiones',
    label: 'CAMIONES',
    icon: <Truck size={20} />,
    permission: 'camiones',
    items: [
      { label: 'Viajes', href: '/camiones', icon: <Route size={18} /> },
      { label: 'Choferes', href: '/camiones/choferes', icon: <UserCheck size={18} /> },
      { label: 'Camiones', href: '/camiones/camiones', icon: <Truck size={18} /> },
    ],
  },
  {
    key: 'divisas',
    label: 'DIVISAS',
    icon: <Banknote size={20} />,
    permission: 'divisas',
    items: [
      { label: 'Resumen', href: '/divisas', icon: <BarChart3 size={18} /> },
      { label: 'Movimientos', href: '/divisas/movimientos', icon: <ArrowLeftRight size={18} /> },
      { label: 'Movimientos Bs', href: '/divisas/movimientos-bs', icon: <Coins size={18} /> },
      { label: 'Empresas', href: '/divisas/empresas', icon: <Building2 size={18} /> },
      { label: 'Bancos de origen (Bs)', href: '/divisas/bancos-origen', icon: <Coins size={18} /> },
    ],
  },
  {
    key: 'bancos',
    label: 'BANCOS',
    icon: <Landmark size={20} />,
    permission: 'bancos',
    items: [
      { label: 'Resumen', href: '/bancos', icon: <BarChart3 size={18} /> },
      { label: 'Cuentas', href: '/bancos/cuentas', icon: <Landmark size={18} /> },
    ],
  },
  {
    key: 'almacen',
    label: 'ALMACEN',
    icon: <Warehouse size={20} />,
    permission: 'almacen',
    items: [
      { label: 'Resumen gerencial', href: '/inventory/summary', icon: <BarChart3 size={18} />, almacenOpsOnly: true },
      { label: 'Recepción de mercancía', href: '/inventory/goods-receipts', icon: <Truck size={18} />, almacenOpsOnly: true },
      { label: 'Auditoría 5S', href: '/audit-5s', icon: <ClipboardCheck size={18} />, almacenOpsOnly: true },
      { label: 'Reporte de daños', href: '/inventory/damage-reports', icon: <AlertTriangle size={18} />, almacenOpsOnly: true },
      { label: 'Alertas de inventario', href: '/inventory/alerts', icon: <AlertTriangle size={18} />, almacenOpsOnly: true },
    ],
  },
  {
    key: 'exhibicion',
    label: 'EXHIBICIÓN',
    icon: <Store size={20} />,
    permission: 'exhibicion',
    items: [
      { label: 'Exhibición', href: '/exhibition', icon: <Store size={18} /> },
      { label: 'Pendientes', href: '/exhibition/pendientes', icon: <Clock size={18} /> },
      { label: 'Recién llegados', href: '/inventory/arrivals', icon: <PackagePlus size={18} /> },
      { label: 'Reporte', href: '/exhibition/reporte', icon: <BarChart3 size={18} /> },
    ],
  },
  {
    key: 'fiscal',
    label: 'FISCAL',
    icon: <BookOpen size={20} />,
    permission: 'fiscal',
    items: [
      { label: 'Libro de ventas', href: '/fiscal/libro-ventas', icon: <BookOpen size={18} /> },
      { label: 'Libro de compras', href: '/fiscal/libro-compras', icon: <BookOpen size={18} /> },
      { label: 'Resumen fiscal', href: '/fiscal/resumen', icon: <BarChart3 size={18} /> },
    ],
  },
  {
    key: 'reports',
    label: 'REPORTES',
    icon: <TrendingUp size={20} />,
    permission: 'reports',
    items: [
      { label: 'Comisiones', href: '/reports/commissions', icon: <BarChart3 size={18} /> },
      { label: 'Ventas por periodo', href: '/reports/sales-period', icon: <BarChart3 size={18} /> },
      { label: 'Ventas por vendedor', href: '/reports/sales-seller', icon: <BarChart3 size={18} /> },
      { label: 'Ventas por cliente', href: '/reports/sales-customer', icon: <BarChart3 size={18} /> },
      { label: 'Ventas por producto', href: '/reports/sales-product', icon: <BarChart3 size={18} /> },
      { label: 'Comparativo', href: '/reports/comparison', icon: <BarChart3 size={18} /> },
      { label: 'Margen de ganancia', href: '/reports/profit-margin', icon: <BarChart3 size={18} /> },
      { label: 'Clientes frecuentes', href: '/reports/top-customers', icon: <BarChart3 size={18} /> },
      { label: 'Horas pico', href: '/reports/peak-hours', icon: <BarChart3 size={18} /> },
      { label: 'Ventas por caja', href: '/reports/sales-cash', icon: <BarChart3 size={18} /> },
      { label: 'Ventas perdidas', href: '/reports/ventas-perdidas', icon: <PackageX size={18} /> },
      { label: 'Stock a la fecha', href: '/reports/stock-at-date', icon: <PackageSearch size={18} /> },
    ],
  },
  {
    key: 'mi-perfil',
    label: 'MI PERFIL',
    icon: <UserCheck size={20} />,
    permission: 'mi-perfil',
    items: [
      { label: 'Mi Perfil', href: '/mi-perfil', icon: <UserCheck size={18} /> },
    ],
  },
  {
    key: 'settings',
    label: 'CONFIGURACION',
    icon: <Settings size={20} />,
    permission: 'settings',
    items: [
      { label: 'Empresa', href: '/config', icon: <Settings size={18} /> },
      { label: 'Usuarios', href: '/settings/users', icon: <Users size={18} /> },
      { label: 'Permisos por rol', href: '/settings/role-permissions', icon: <Shield size={18} /> },
      { label: 'Vendedores', href: '/settings/sellers', icon: <UserCheck size={18} /> },
      { label: 'Metodos de pago', href: '/settings/payment-methods', icon: <CreditCard size={18} /> },
      { label: 'Series', href: '/settings/series', icon: <Layers size={18} /> },
      { label: 'Cajas', href: '/settings/cash-registers', icon: <Monitor size={18} /> },
      { label: 'Areas de impresion', href: '/settings/print-areas', icon: <Printer size={18} /> },
      { label: 'Claves de autorizacion', href: '/settings/dynamic-keys', icon: <KeyRound size={18} /> },
      { label: 'Tipos ret. ISLR', href: '/settings/islr-retention-types', icon: <FileText size={18} /> },
      { label: 'Importacion masiva', href: '/import', icon: <Upload size={18} /> },
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  SUPERVISOR: 'Supervisor',
  CASHIER: 'Cajero',
  SELLER: 'Vendedor',
  WAREHOUSE: 'Almacenista',
  BUYER: 'Comprador',
  ACCOUNTANT: 'Contador',
  AUDITOR: 'Auditor',
  RRHH: 'Recursos Humanos',
  SEGURIDAD: 'Seguridad',
};

interface SidebarProps {
  user: { name: string; email: string; role: string; employeeId?: string | null } | null;
  permissions: string[];
}

function hasPermission(permissions: string[], required: string): boolean {
  if (permissions.includes('*')) return true;
  return permissions.includes(required);
}

const STORAGE_KEY = 'trinity-sidebar-sections';
const COLLAPSED_KEY = 'trinity-sidebar-collapsed';

export default function Sidebar({ user, permissions }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [integrationOn, setIntegrationOn] = useState(false);
  const [scanDispatchOn, setScanDispatchOn] = useState(false);
  const [almacenOpsOn, setAlmacenOpsOn] = useState(false);
  const [clientPortalOn, setClientPortalOn] = useState(false);
  const [whatsappCampaignOn, setWhatsappCampaignOn] = useState(false);
  const [combosOn, setCombosOn] = useState(false);
  const [purchaseReceptionOn, setPurchaseReceptionOn] = useState(false);
  const [expenseBudgetOn, setExpenseBudgetOn] = useState(false);
  const [receptionsAlertCount, setReceptionsAlertCount] = useState(0);
  const [clientOrdersUnseen, setClientOrdersUnseen] = useState(0);
  // Pedidos de la tienda online "Por verificar" (lo cuenta OnlineOrdersAlert, que además avisa).
  const [onlineOrdersPending, setOnlineOrdersPending] = useState(0);
  // Llamados del totem Clover (lo reporta TotemCallsAlert): si el usuario los puede ver y cuantos esperan.
  const [totemCalls, setTotemCalls] = useState({ enabled: false, open: 0 });
  const [companyName, setCompanyName] = useState('');
  // Pendientes en "Mi Perfil" (notificaciones sin acuse + respuestas sin leer del buzón RRHH).
  const [miPerfilPending, setMiPerfilPending] = useState(0);
  // Mensajes de empleados sin leer en el Buzón Confidencial RRHH (solo ADMIN y RRHH).
  const [hrInboxUnread, setHrInboxUnread] = useState(0);
  // true solo si el usuario tiene perfil de empleado real (el resumen respondió OK).
  const [hasPerfil, setHasPerfil] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // Solo tiene sentido para usuarios con perfil de empleado (los que ven "Mi Perfil").
  const canMiPerfil = hasPermission(permissions, 'mi-perfil') || !!user?.employeeId;
  const canHrInbox = user?.role === 'ADMIN' || user?.role === 'RRHH';

  // Estado de la integracion con la empresa socia (para mostrar/ocultar sus items)
  useEffect(() => {
    fetch('/api/proxy/integration/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setIntegrationOn(!!d?.enabled))
      .catch(() => setIntegrationOn(false));
  }, []);

  // Nombre de la empresa activa: se muestra junto al usuario para que siempre sepa en
  // que empresa esta (varios usuarios operan varias empresas en subdominios distintos).
  useEffect(() => {
    fetch('/api/proxy/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { setCompanyName(d?.companyName || ''); setScanDispatchOn(!!d?.useScanDispatch); setAlmacenOpsOn(!!d?.useAlmacenOps); setClientPortalOn(!!d?.clientPortalEnabled); setWhatsappCampaignOn(!!d?.whatsappCampaignEnabled); setCombosOn(!!d?.combosEnabled); setPurchaseReceptionOn(!!d?.purchaseReceptionEnabled); setExpenseBudgetOn(!!d?.expenseBudgetEnabled); })
      .catch(() => {});
  }, []);

  // Contador de pedidos de clientes nuevos/modificados sin ver (cada 60 s, al cambiar de
  // ruta y cuando la pantalla de pedidos marca uno como visto).
  const canClientOrders = clientPortalOn && hasPermission(permissions, 'pedidos-clientes');
  useEffect(() => {
    if (!canClientOrders) { setClientOrdersUnseen(0); return; }
    const load = () => fetch('/api/proxy/client-orders/unseen-count')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setClientOrdersUnseen(d?.count ?? 0))
      .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    window.addEventListener('trinity-client-orders-changed', load);
    return () => { clearInterval(t); window.removeEventListener('trinity-client-orders-changed', load); };
  }, [canClientOrders, pathname]);

  // Conteo de pendientes de "Mi Perfil" (notificaciones + respuestas sin leer del buzón RRHH).
  useEffect(() => {
    if (!canMiPerfil) { setHasPerfil(false); setMiPerfilPending(0); return; }
    const load = () => fetch('/api/proxy/me/resumen')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setHasPerfil(true);
          setMiPerfilPending((d.notificacionesPendientes ?? 0) + (d.buzonPendientes ?? 0));
        } else {
          setHasPerfil(false);
          setMiPerfilPending(0);
        }
      })
      .catch(() => { setHasPerfil(false); setMiPerfilPending(0); });
    load();
    window.addEventListener('trinity-mi-perfil-changed', load);
    return () => { window.removeEventListener('trinity-mi-perfil-changed', load); };
  }, [canMiPerfil, pathname]);

  // Conteo de hilos con mensajes sin leer en el Buzón Confidencial RRHH (solo ADMIN y RRHH).
  useEffect(() => {
    if (!canHrInbox) { setHrInboxUnread(0); return; }
    const load = () => fetch('/api/proxy/hr-inbox/admin/unread-count')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setHrInboxUnread(d?.count ?? 0))
      .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    window.addEventListener('trinity-hr-inbox-changed', load);
    return () => { clearInterval(t); window.removeEventListener('trinity-hr-inbox-changed', load); };
  }, [canHrInbox, pathname]);

  // Conteo de alertas de recepciones de compra (por vencer / vencidas / atrasadas).
  const canReceptions = purchaseReceptionOn && hasPermission(permissions, 'recepciones-compra');
  useEffect(() => {
    if (!canReceptions) { setReceptionsAlertCount(0); return; }
    const load = () => fetch('/api/proxy/purchase-receptions/summary-badges')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setReceptionsAlertCount(d?.totalAlert ?? 0))
      .catch(() => {});
    load();
    const t = setInterval(load, 60000);
    window.addEventListener('trinity-receptions-changed', load);
    return () => { clearInterval(t); window.removeEventListener('trinity-receptions-changed', load); };
  }, [canReceptions, pathname]);

  // Load saved state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setOpenSections(JSON.parse(saved));
      } else {
        // Default: open the section that contains the current route
        const initial: Record<string, boolean> = {};
        menuSections.forEach((section) => {
          if (section.items.some((item) => pathname.startsWith(item.href))) {
            initial[section.key] = true;
          }
        });
        setOpenSections(initial);
      }
      const savedCollapsed = localStorage.getItem(COLLAPSED_KEY);
      if (savedCollapsed) {
        setCollapsed(JSON.parse(savedCollapsed));
      }
    } catch {}
  }, []);

  // Save section state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(openSections));
    } catch {}
  }, [openSections]);

  // Save collapsed state
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(collapsed));
    } catch {}
  }, [collapsed]);

  // Listen for mobile bottom-nav "Mas" button
  useEffect(() => {
    const handler = () => setMobileOpen(true);
    window.addEventListener('trinity-open-sidebar', handler);
    return () => window.removeEventListener('trinity-open-sidebar', handler);
  }, []);

  function toggleSection(key: string) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  // Items visibles de una seccion: si el usuario tiene el permiso de la seccion,
  // ve todos; si no, solo los items que tengan su propio permiso y el usuario lo tenga.
  const hasItemPerm = (perm?: string | string[]) => {
    if (!perm) return false;
    return Array.isArray(perm)
      ? perm.some((p) => hasPermission(permissions, p))
      : hasPermission(permissions, perm);
  };

  const visibleItemsFor = (section: MenuSection): MenuItem[] => {
    const gate = (items: MenuItem[]) =>
      items.filter((it) =>
        (!it.integrationOnly || integrationOn) && (!it.scanDispatchOnly || scanDispatchOn) && (!it.almacenOpsOnly || almacenOpsOn) &&
        (!it.clientPortalOnly || clientPortalOn) && (!it.whatsappCampaignOnly || whatsappCampaignOn) && (!it.combosOnly || combosOn) && (!it.purchaseReceptionOnly || purchaseReceptionOn) &&
        (!it.expenseBudgetOnly || expenseBudgetOn) &&
        (!it.strictPermission || hasItemPerm(it.permission)) &&
        (!it.adminOnly || user?.role === 'ADMIN') &&
        (!it.hrInboxOnly || user?.role === 'ADMIN' || user?.role === 'RRHH'));
    if (section.key === 'settings' || section.key === 'reports') return gate(section.items);
    // "Mi Perfil" se muestra a cualquier usuario con empleado vinculado (cajero, vendedor,
    // etc.) o al rol EMPLOYEE (que trae el permiso mi-perfil). Sin empleado vinculado, no sale.
    if (section.key === 'mi-perfil') {
      return (hasPermission(permissions, 'mi-perfil') || !!user?.employeeId) ? gate(section.items) : [];
    }
    if (hasPermission(permissions, section.permission)) return gate(section.items);
    return gate(section.items.filter((it) => hasItemPerm(it.permission)));
  };

  const filteredSections = menuSections.filter((section) => {
    if (section.key === 'settings') {
      return user?.role === 'ADMIN';
    }
    if (section.key === 'reports') {
      return user?.role === 'ADMIN' || user?.role === 'SUPERVISOR';
    }
    return visibleItemsFor(section).length > 0;
  });

  const isItemActive = (href: string) => {
    if (pathname === href) return true;
    // Check if current path is a sub-path, but avoid matching /purchases when on /purchases/reorder
    if (pathname.startsWith(href + '/')) {
      // Make sure there's no more specific item that matches
      const moreSpecific = menuSections.some((s) =>
        s.items.some((item) => item.href !== href && item.href.startsWith(href + '/') && pathname.startsWith(item.href))
      );
      return !moreSpecific;
    }
    return false;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-slate-700/50 flex-shrink-0">
        <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </div>
        {!collapsed && (
          <span className="text-lg font-bold tracking-tight whitespace-nowrap">
            Trinity <span className="text-green-400">ERP</span>
          </span>
        )}
        {!collapsed && hasPerfil && (
          <Link
            href="/mi-perfil"
            title={miPerfilPending > 0 ? `Tienes ${miPerfilPending} pendiente(s) en Mi Perfil` : 'Mi Perfil'}
            onClick={() => setMobileOpen(false)}
            className="relative ml-auto flex-shrink-0 p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800/60 transition-colors"
          >
            <Bell size={19} className={miPerfilPending > 0 ? 'text-emerald-400' : ''} />
            {miPerfilPending > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {miPerfilPending > 9 ? '9+' : miPerfilPending}
              </span>
            )}
          </Link>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 overflow-y-auto">
        {/* Dashboard - always visible */}
        <div className="mx-2 mb-1">
          <Link
            href="/dashboard"
            className={`
              flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
              transition-all duration-150
              ${pathname === '/dashboard'
                ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }
              ${collapsed ? 'justify-center' : ''}
            `}
            title={collapsed ? 'Dashboard' : undefined}
            onClick={() => setMobileOpen(false)}
          >
            <LayoutDashboard size={20} />
            {!collapsed && <span>Dashboard</span>}
          </Link>
        </div>

        {/* Llamados del totem Clover: solo vendedores (y ADMIN); no depende de un modulo de permisos */}
        {totemCalls.enabled && (
          <div className="mx-2 mb-1">
            <Link
              href="/llamados"
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                transition-all duration-150
                ${pathname.startsWith('/llamados')
                  ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }
                ${collapsed ? 'justify-center' : ''}
              `}
              title={collapsed ? 'Llamados del tótem' : undefined}
              onClick={() => setMobileOpen(false)}
            >
              <span className="relative flex-shrink-0">
                <BellRing size={20} />
                {collapsed && totemCalls.open > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-slate-900" />
                )}
              </span>
              {!collapsed && <span className="flex-1">Llamados del tótem</span>}
              {!collapsed && totemCalls.open > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {totemCalls.open > 9 ? '9+' : totemCalls.open}
                </span>
              )}
            </Link>
          </div>
        )}

        {/* Accordion sections */}
        {filteredSections.map((section) => {
          const isOpen = openSections[section.key] ?? false;
          const sectionItems = visibleItemsFor(section);
          const hasActiveItem = sectionItems.some((item) => isItemActive(item.href));

          return (
            <div key={section.key} className="mb-0.5">
              {/* Section header */}
              <button
                onClick={() => {
                  if (collapsed) {
                    setCollapsed(false);
                    setOpenSections((prev) => ({ ...prev, [section.key]: true }));
                  } else {
                    toggleSection(section.key);
                  }
                }}
                className={`
                  flex items-center w-full mx-2 px-3 py-2 rounded-lg text-xs font-bold tracking-wider uppercase
                  transition-all duration-150 cursor-pointer
                  ${hasActiveItem
                    ? 'text-green-400'
                    : 'text-slate-500 hover:text-slate-300'
                  }
                  hover:bg-slate-800/40
                  ${collapsed ? 'justify-center' : 'gap-3'}
                `}
                style={{ width: collapsed ? 'calc(100% - 16px)' : 'calc(100% - 16px)' }}
                title={collapsed ? section.label : undefined}
              >
                <span className={`relative flex-shrink-0 ${hasActiveItem ? 'text-green-400' : ''}`}>
                  {section.icon}
                  {((section.key === 'mi-perfil' && miPerfilPending > 0) ||
                    (section.key === 'store' && onlineOrdersPending > 0) ||
                    (section.key === 'payroll' && hrInboxUnread > 0)) && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-slate-900" />
                  )}
                </span>
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left">{section.label}</span>
                    {section.key === 'mi-perfil' && miPerfilPending > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                        {miPerfilPending > 9 ? '9+' : miPerfilPending}
                      </span>
                    )}
                    {section.key === 'store' && onlineOrdersPending > 0 && !isOpen && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                        {onlineOrdersPending > 9 ? '9+' : onlineOrdersPending}
                      </span>
                    )}
                    {section.key === 'payroll' && hrInboxUnread > 0 && !isOpen && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                        {hrInboxUnread > 9 ? '9+' : hrInboxUnread}
                      </span>
                    )}
                    <ChevronDown
                      size={14}
                      className={`transition-transform duration-200 ${isOpen ? 'rotate-0' : '-rotate-90'}`}
                    />
                  </>
                )}
              </button>

              {/* Section items */}
              {!collapsed && (
                <div
                  className={`overflow-hidden transition-all duration-200 ease-in-out ${
                    isOpen ? 'max-h-[640px] opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  {sectionItems.map((item) => {
                    const isActive = isItemActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`
                          flex items-center gap-3 mx-2 ml-5 px-3 py-2 rounded-lg text-sm font-medium
                          transition-all duration-150
                          ${isActive
                            ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                          }
                        `}
                        onClick={() => setMobileOpen(false)}
                      >
                        <span className={isActive ? 'text-green-400' : ''}>{item.icon}</span>
                        <span>{item.label}</span>
                        {item.href === '/sales/pedidos-clientes' && clientOrdersUnseen > 0 && (
                          <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                            {clientOrdersUnseen > 9 ? '9+' : clientOrdersUnseen}
                          </span>
                        )}
                        {item.href === '/store/orders' && onlineOrdersPending > 0 && (
                          <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                            {onlineOrdersPending > 9 ? '9+' : onlineOrdersPending}
                          </span>
                        )}
                        {item.href === '/purchases/receptions' && receptionsAlertCount > 0 && (
                          <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                            {receptionsAlertCount > 9 ? '9+' : receptionsAlertCount}
                          </span>
                        )}
                        {item.href === '/rrhh/buzon' && hrInboxUnread > 0 && (
                          <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                            {hrInboxUnread > 9 ? '9+' : hrInboxUnread}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-slate-700/50 p-3 flex-shrink-0">
        {!collapsed && companyName && (
          <div className="px-2 mb-2 flex items-start gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 py-1.5" title={`Empresa activa: ${companyName}`}>
            <Building2 size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" />
            <span className="text-xs font-semibold text-emerald-300 leading-tight break-words">{companyName}</span>
          </div>
        )}
        {/* Selector para saltar a otra empresa del mismo grupo (solo si hay 2+ empresas) */}
        {!collapsed && (
          <CompanySwitcher
            label="Cambiar empresa"
            align="start"
            wrapperClassName="px-2 mb-3"
            triggerClassName="flex items-center gap-1.5 w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium hover:bg-slate-700/60 hover:text-white transition-colors"
          />
        )}
        {!collapsed && user && (
          <div className="px-2 mb-3">
            <p className="text-sm font-medium text-slate-200 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{ROLE_LABELS[user.role] || user.role}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`
            flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium
            text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-150
            ${collapsed ? 'justify-center' : ''}
          `}
          title={collapsed ? 'Cerrar sesion' : undefined}
        >
          <LogOut size={20} />
          {!collapsed && <span>Cerrar sesion</span>}
        </button>
      </div>

      {/* Collapse toggle (desktop only) */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden lg:flex items-center justify-center h-10 border-t border-slate-700/50 text-slate-500 hover:text-slate-300 hover:bg-slate-800/60 transition-colors flex-shrink-0"
      >
        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile menu button — hidden on small screens where bottom nav exists */}
      <button
        className="hidden md:block lg:hidden fixed top-3 left-3 z-50 p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-40
          bg-slate-900/95 backdrop-blur-md border-r border-slate-700/50
          transition-all duration-300 ease-in-out
          ${collapsed ? 'w-[68px]' : 'w-64'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {sidebarContent}
      </aside>

      {/* Aviso de pedido nuevo de la tienda online (timbre + notificación + tarjeta) */}
      <OnlineOrdersAlert enabled={hasPermission(permissions, 'store')} onCount={setOnlineOrdersPending} />
      {/* Llamados del tótem Clover a los vendedores (timbre + tarjeta con Voy yo); solo vendedores */}
      <TotemCallsAlert onState={setTotemCalls} />
    </>
  );
}
