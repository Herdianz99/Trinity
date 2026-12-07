import { NextRequest, NextResponse } from 'next/server';
import { resolveTenantInfo } from '@/lib/companies-server';

// Siempre dinámico: lee el Host real de la petición y las variables de entorno
// en runtime (sin reconstruir la app al agregar nuevas empresas al .env).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.hostname;
  const info = resolveTenantInfo(host);

  return NextResponse.json(info, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
