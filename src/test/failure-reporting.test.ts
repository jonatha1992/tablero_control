import { expect, it } from 'vitest';
import { createFailureReporter, installFailureReporting, reportRequestError } from '@/lib/failure-reporting';
import { describeRequest } from '@/lib/api/route-handler';

const KEY = { CONTROL_APPS_INGEST_KEY: 'clave-de-prueba', CONTROL_APPS_URL: 'https://control.example/' };

function control(status = 201) {
  const calls: { url: string; auth: string; body: { message: string; stack: string; url: string; level: string } }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, auth: new Headers(init.headers).get('authorization') ?? '', body: JSON.parse(String(init.body)) });
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

function named(name: string, message: string, extra: object = {}) {
  return Object.assign(new Error(message), { name }, extra);
}

it('nombra la ruta sin ids, códigos ni parámetros', () => {
  expect(describeRequest(new Request('https://x.example/api/invites/abcdefghijklmnopqrstuvwxyz/accept?mail=a', { method: 'POST' }))).toBe(' POST /api/invites/[id]/accept');
  expect(describeRequest(new Request('https://x.example/api/tasks/clx12/comments'))).toBe(' GET /api/tasks/[id]/comments');
  expect(describeRequest(new Request('https://x.example/api/cron/subscription-expiry'))).toBe(' GET /api/cron/subscription-expiry');
  expect(describeRequest(undefined)).toBe('');
});

it('sin clave no se activa', async () => {
  expect(createFailureReporter({})).toBe(null);
});

it('envía el fallo con la clave y el lugar', async () => {
  const c = control();
  await createFailureReporter(KEY, c.fetchImpl)?.(new TypeError('no se pudo leer'), 'GET /api/x');
  expect(c.calls.length).toBe(1);
  expect(c.calls[0].url).toBe('https://control.example/api/ingest/errors');
  expect(c.calls[0].auth).toBe('Bearer clave-de-prueba');
  expect(c.calls[0].body.message).toBe('TypeError: no se pudo leer');
  expect(c.calls[0].body.url).toBe('GET /api/x');
  expect(/^\s+at /.test(c.calls[0].body.stack)).toBe(true);
});

it('no envía datos personales ni valores de la base', async () => {
  const c = control();
  const report = createFailureReporter(KEY, c.fetchImpl);
  await report?.(named('PrismaClientKnownRequestError', 'Invalid create() { nombre: "Ana Pérez" }', { code: 'P2002' }), 'alta');
  await report?.(new Error('falló ana@example.com 30111222\nnombre: Ana Pérez'), 'aviso a ana@example.com');
  expect(c.calls[0].body.message).toBe('PrismaClientKnownRequestError P2002');
  expect(c.calls[1].body.message).toBe('Error: falló [correo] [número]');
  expect(/Ana|ana@|30111222/.test(JSON.stringify(c.calls))).toBe(false);
});

it('no repite el mismo fallo ni avisa redirecciones', async () => {
  const c = control();
  const report = createFailureReporter(KEY, c.fetchImpl);
  const error = new Error('igual');
  await report?.(error, 'a');
  await report?.(error, 'b');
  await report?.(new Error('igual'), 'a');
  await report?.(named('Error', 'NEXT_REDIRECT', { digest: 'NEXT_REDIRECT;replace;/login;307;' }), 'a');
  expect(c.calls.length).toBe(1);
});

it('si Control Apps falla, la app sigue', async () => {
  const warn = console.warn;
  const warnings: unknown[] = [];
  console.warn = (...args: unknown[]) => { warnings.push(args[0]); };
  try {
    await createFailureReporter(KEY, control(503).fetchImpl)?.(new Error('uno'), 'a');
    await createFailureReporter(KEY, (async () => { throw new TypeError('sin red'); }) as unknown as typeof fetch)?.(new Error('dos'), 'a');
  } finally {
    console.warn = warn;
  }
  expect(warnings.length).toBe(2);
});

it('console.error conserva el registro y avisa solo los errores', async () => {
  const c = control();
  const original = console.error;
  const logged: unknown[][] = [];
  console.error = (...args: unknown[]) => { logged.push(args); };
  try {
    await reportRequestError(new Error('antes de instalar'), 'GET', '/api/[id]');
    installFailureReporting(KEY, c.fetchImpl);
    console.error('Error al listar:', new Error('sin conexión'));
    console.error('solo texto');
    await reportRequestError(new Error('ruta rota'), 'GET', '/api/invites/[token]');
  } finally {
    console.error = original;
  }
  expect(logged.length).toBe(2);
  expect(c.calls.map((x) => x.body.url).join('|')).toBe('Error al listar:|GET /api/invites/[token]');
});
