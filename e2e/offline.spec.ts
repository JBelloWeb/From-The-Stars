import { expect, test } from '@playwright/test';

/** Lectura sin conexión: lo ya visto se abre sin red, incluso con el token vencido. */

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ahora = Math.floor(Date.now() / 1000);
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp: ahora + 3600 })}.firma`;
const sesion = {
  access_token: JWT,
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: ahora + 3600,
  user: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
};
const libro = {
  id: '00000000-0000-4000-8000-00000000000a',
  titulo: 'Circe',
  autor: 'Madeline Miller',
  saga_id: null,
  saga_nombre: null,
  orden_en_saga: null,
  portada_url: null,
  estado: 'terminado',
  puntuacion: null,
  formato: 'papel',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  veces_leido: 1,
  ultima_lectura: null,
  inicio_en_curso: null,
  primera_lectura: null,
  citas: 0,
};

test('el estante ya visto se abre sin conexión y con el token vencido', async ({
  page,
  context,
}) => {
  await context.route('**/auth/v1/**', (r) => r.fulfill({ json: sesion.user }));
  await context.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
  await context.route('**/rest/v1/rpc/listar_bitacora', (r) => r.fulfill({ json: [libro] }));

  await page.goto('/entrar');
  await page.evaluate((s) => localStorage.setItem('fts-auth', s), JSON.stringify(sesion));
  await page.goto('/bitacora');
  const circe = page.getByRole('link', { name: /Circe, Madeline Miller/ });
  await expect(circe).toBeVisible();
  // Service worker con el shell guardado, y la caché de consultas en IndexedDB.
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.waitForTimeout(1500);

  await page.evaluate(
    (s) => localStorage.setItem('fts-auth', s),
    JSON.stringify({ ...sesion, expires_at: ahora - 60 }),
  );
  await context.unrouteAll();
  await context.setOffline(true);
  await page.reload();
  await expect(circe).toBeVisible();
  // El refresco falla en segundo plano y lo guardado sigue a la vista.
  await page.waitForTimeout(3000);
  await expect(circe).toBeVisible();
  await expect(page).toHaveURL(/\/bitacora$/);
});
