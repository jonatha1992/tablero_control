import { NextResponse } from 'next/server';
import { TenantMismatchError } from '@/lib/permissions/tenant-guard';

// Los segmentos con números o muy largos son ids o códigos de invitación: no van al registro.
export function describeRequest(request: unknown): string {
  if (!(request instanceof Request)) return '';
  const path = new URL(request.url).pathname.replace(/\/(?:[^/]*\d[^/]*|[^/]{24,})/g, '/[id]');
  return ` ${request.method} ${path}`;
}

export function handle<TArgs extends unknown[]>(
  fn: (...args: TArgs) => Promise<NextResponse>
): (...args: TArgs) => Promise<NextResponse> {
  return async (...args) => {
    try {
      const response = await fn(...args);
      response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      return response;
    } catch (err) {
      if (err instanceof TenantMismatchError) {
        const response = NextResponse.json({ error: 'forbidden', reason: 'tenant_mismatch' }, { status: 403 });
        response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        return response;
      }
      console.error(`[api-error]${describeRequest(args[0])}`, err);
      const response = NextResponse.json({ error: 'internal_server_error' }, { status: 500 });
      response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      return response;
    }
  };
}
