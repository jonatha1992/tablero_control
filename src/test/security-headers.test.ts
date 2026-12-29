import { expect, it } from 'vitest';
import nextConfig from '../../next.config';

it('todas las rutas llevan las cabeceras de seguridad', async () => {
  const [rule] = (await nextConfig.headers?.()) ?? [];
  const headers = new Map(rule.headers.map(({ key, value }) => [key, value]));
  expect(rule.source).toBe('/(.*)');
  expect(headers.get('Content-Security-Policy')).toContain("default-src 'self'");
  expect(headers.get('Content-Security-Policy')).toContain("object-src 'none'");
  expect(headers.get('Content-Security-Policy')).not.toContain('unsafe-eval');
  expect(headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
  expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(headers.get('Strict-Transport-Security')).toBe('max-age=31536000');
  expect(headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups');
});
