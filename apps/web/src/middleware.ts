import { NextRequest, NextResponse } from 'next/server';

// /clover: imagen del avatar del totem; el optimizador de next/image la pide sin cookies.
// /api/tenant-info: nombre público y selector de empresas del grupo para /login (sin auth).
const publicPaths = ['/login', '/api/auth/login', '/api/auth/refresh', '/api/tenant-info', '/manifest.webmanifest', '/sw.js', '/icons', '/clover/'];

// Map route prefixes to acceptable permission keys (ANY of them grants access)
// More specific routes must come before less specific ones
const ROUTE_PERMISSION_MAP: [string, string[]][] = [
  ['/commands', ['commands']],
  ['/dispatch', ['commands', 'inventory', 'inventory-consult']],
  ['/store', ['store']],
  ['/chatbot/config', ['chatbot-config']],
  ['/chatbot/cross-sell', ['chatbot-config']],
  ['/chatbot/totem', ['chatbot-config']],
  ['/chatbot', ['chatbot']],
  ['/totem', ['chatbot', 'totem']],
  ['/catalog/suppliers', ['purchases']],
  // Sesiones de fotos / codigos de barras: tambien accesibles desde Inventario (incl. solo-consulta)
  ['/catalog/photo-session', ['catalog', 'inventory', 'inventory-consult']],
  ['/catalog/barcode-session', ['catalog', 'inventory', 'inventory-consult']],
  ['/quotations', ['sales']],
  ['/sales/pedidos-clientes', ['pedidos-clientes']],
  ['/sales/campana-whatsapp', ['campana-whatsapp']],
  ['/sales/combos', ['combos']],
  ['/sales', ['sales']],
  ['/catalog', ['catalog']],
  // Paginas de inventario de SOLO CONSULTA: tambien las puede ver 'inventory-consult'
  ['/inventory/articulos', ['inventory', 'inventory-consult']],
  ['/inventory/etiquetas', ['inventory', 'inventory-consult']],
  ['/inventory/replacements', ['inventory', 'inventory-consult']],
  // Resumen gerencial, alertas y reporte de danos: tambien accesibles desde el modulo de Almacen ('almacen')
  ['/inventory/price-log', ['bitacora-precios']],
  ['/inventory/summary', ['inventory', 'almacen']],
  ['/inventory/alerts', ['inventory', 'almacen']],
  ['/inventory/arrivals', ['sales', 'inventory', 'inventory-consult', 'purchases', 'exhibicion', 'almacen']],
  ['/inventory/damage-reports', ['inventory', 'almacen']],
  ['/inventory/goods-receipts', ['inventory', 'almacen']],
  ['/inventory', ['inventory']],
  ['/purchases/receptions', ['recepciones-compra']],
  ['/purchases', ['purchases']],
  ['/pedidos', ['pedidos']],
  ['/cash', ['cash']],
  ['/receivables', ['receivables']],
  ['/payment-schedules', ['payment-schedules']],
  ['/payables', ['payables']],
  ['/fiscal', ['fiscal']],
  ['/incidents', ['incidents']],
  ['/camiones', ['camiones']],
  ['/exhibition', ['exhibicion']],
  ['/settings', ['settings']],
  ['/config', ['settings']],
  ['/users', ['settings']],
  ['/import', ['settings']],
];

function decodeJwtPayload(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(payload);
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function hasPermission(permissions: string[], requiredPermission: string): boolean {
  if (permissions.includes('*')) return true;
  return permissions.includes(requiredPermission);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = request.cookies.get('accessToken')?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ message: 'Not authenticated' }, { status: 401 });
    }
    // Totem (TV del piso de venta): si el token de acceso vencio pero queda el de refresco, renovar y
    // volver a /totem en vez de pedir usuario y clave (la sesion del totem no debe cerrarse sola).
    if (pathname.startsWith('/totem') && request.cookies.get('refreshToken')?.value) {
      return NextResponse.redirect(new URL('/api/auth/refresh?next=/totem', request.url));
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Decode JWT to check permissions and mustChangePassword
  const payload = decodeJwtPayload(token);

  if (!payload) {
    return NextResponse.next();
  }

  // If mustChangePassword and not already on /change-password, redirect
  if (payload.mustChangePassword && !pathname.startsWith('/change-password') && !pathname.startsWith('/api/')) {
    return NextResponse.redirect(new URL('/change-password', request.url));
  }

  // Portal de clientes: un usuario CLIENT solo navega su portal (y cambiar clave); cualquier
  // otra pantalla lo manda a /portal. Al reves, el personal no usa /portal.
  if (!pathname.startsWith('/api/')) {
    const isClient = payload.role === 'CLIENT';
    if (isClient && !pathname.startsWith('/portal') && !pathname.startsWith('/change-password')) {
      return NextResponse.redirect(new URL('/portal', request.url));
    }
    if (!isClient && pathname.startsWith('/portal')) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    // Totem Clover: la pantalla del piso de venta solo ve /totem (sin menu ni otras pantallas).
    if (payload.role === 'TOTEM' && !pathname.startsWith('/totem') && !pathname.startsWith('/change-password')) {
      return NextResponse.redirect(new URL('/totem', request.url));
    }
  }

  // Check route permissions (skip for API routes, dashboard, change-password, and 403)
  if (!pathname.startsWith('/api/') && !pathname.startsWith('/dashboard') && !pathname.startsWith('/change-password') && pathname !== '/403') {
    // Personalización de tienda online (banners + Pago Móvil) es solo ADMIN, aunque el usuario tenga permiso 'store' para ver /store/orders.
    if (pathname.startsWith('/store/personalizacion') && payload.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/403', request.url));
    }
    // Buzón confidencial RRHH: estrictamente solo ADMIN y RRHH (bloqueado para SUPERVISOR y el resto de roles).
    if (pathname.startsWith('/rrhh/buzon') && payload.role !== 'ADMIN' && payload.role !== 'RRHH') {
      return NextResponse.redirect(new URL('/403', request.url));
    }

    const permissions: string[] = payload.permissions || [];

    // Find the matching route permission (any of the acceptable keys grants access)
    for (const [routePrefix, allowedKeys] of ROUTE_PERMISSION_MAP) {
      if (pathname.startsWith(routePrefix)) {
        if (!allowedKeys.some((key) => hasPermission(permissions, key))) {
          return NextResponse.redirect(new URL('/403', request.url));
        }
        break;
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // pdfjs: worker de pdf.js servido desde /public (estático, sin datos; no requiere sesión)
    '/((?!_next/static|_next/image|favicon.ico|public|pdfjs).*)',
  ],
};
