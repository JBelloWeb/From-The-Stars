import { expect, test, type Page } from '@playwright/test';

/**
 * Carta a las estrellas. El primer bloque simula el backend (sesión, función `carta` y REST) para
 * probar el ritual y los estados sin datos reales; el último corre contra el backend local si
 * se define E2E_PIN.
 */

const CARTA = 'Hoy extraño a alguien que ya no está cerca';
const CITA = {
  id: '00000000-0000-4000-8000-000000000001',
  texto: 'No todas las estrellas se apagan cuando dejamos de mirarlas.',
  idioma: 'es',
  libro_titulo: 'Una corte de niebla y furia',
  personaje_nombre: 'Rhysand',
  favorita: false,
  origen: 'base',
};

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
  sub: 'u1',
  role: 'authenticated',
  aud: 'authenticated',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.firma`;

async function backendSimulado(page: Page, carta: { status: number; body: unknown }) {
  // Sesión simulada directo en el storage del cliente de Supabase (clave `fts-auth`).
  const ahora = Math.floor(Date.now() / 1000);
  const sesion = {
    access_token: JWT,
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: ahora + 3600,
    user: {
      id: 'u1',
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-01-01T00:00:00Z',
    },
  };
  await page.addInitScript((s) => localStorage.setItem('fts-auth', s), JSON.stringify(sesion));
  await page.route('**/auth/v1/**', (r) => r.fulfill({ json: sesion.user }));
  await page.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
  await page.route('**/functions/v1/carta', (r) =>
    r.fulfill({ status: carta.status, json: carta.body }),
  );
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Escribir a las estrellas/ })).toBeVisible();
}

test.describe('carta (backend simulado)', () => {
  test('escritorio → carta → ritual → respuesta, sin dejar rastro', async ({ page }) => {
    await backendSimulado(page, { status: 200, body: { cita: CITA, metodo: 'respaldo' } });

    await page.getByRole('link', { name: /Escribir a las estrellas/ }).click();
    await expect(page).toHaveURL(/\/carta$/);

    const sello = page.getByRole('button', { name: 'Enviar a las estrellas' });
    const papel = page.getByLabel('Tu carta');
    await papel.fill('ab');
    await expect(sello).toHaveAttribute('aria-disabled', 'true');
    await papel.fill(CARTA);
    await expect(sello).not.toHaveAttribute('aria-disabled');

    const pedido = page.waitForRequest('**/functions/v1/carta');
    const inicio = Date.now();
    await sello.click();
    expect((await pedido).postDataJSON()).toEqual({ texto: CARTA });

    const respuesta = page.getByRole('group', { name: 'Respuesta de las estrellas' });
    await expect(respuesta).toBeVisible();
    expect(Date.now() - inicio).toBeGreaterThanOrEqual(1500);

    await respuesta.click(); // completa la tinta
    await expect(page.getByText('— Rhysand, Una corte de niebla y furia').first()).toBeAttached();
    await expect(page.getByRole('status').filter({ hasText: 'Respuesta recibida' })).toContainText(
      CITA.texto,
    );
    await expect(page.getByText(/respaldo/)).toHaveCount(0);

    const huellas = await page.evaluate(() => {
      const todo = (s: Storage) => Object.keys(s).map((k) => s.getItem(k) ?? '');
      return [...todo(localStorage), ...todo(sessionStorage)].join('\n');
    });
    expect(huellas).not.toContain(CARTA);
    expect(page.url()).not.toContain(encodeURIComponent(CARTA));
    expect(await page.content()).not.toContain(CARTA);

    const estrella = page.getByRole('button', { name: 'Guardar como favorita' });
    const patch = page.waitForRequest(
      (r) => r.url().includes('/rest/v1/citas') && r.method() === 'PATCH',
    );
    await estrella.click();
    expect((await patch).postDataJSON()).toEqual({ favorita: true });
    await expect(estrella).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Escribir otra' }).click();
    await expect(page.getByLabel('Tu carta')).toHaveValue('');

    await page.getByLabel('Tu carta').fill('otra carta más');
    await page.getByRole('link', { name: 'Volver al escritorio' }).click();
    await expect(page.getByRole('dialog', { name: '¿Dejar la carta?' })).toBeVisible();
    await page.getByRole('button', { name: 'Dejar la carta' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('el sello de la barra inferior lleva a la carta', async ({ page }) => {
    await backendSimulado(page, { status: 404, body: { error: 'sin_citas' } });
    await page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: /Escribir/ })
      .click();
    await expect(page).toHaveURL(/\/carta$/);
    await page.getByLabel('Tu carta').fill(CARTA);
    await page.getByRole('button', { name: 'Enviar a las estrellas' }).click();
    await expect(
      page
        .getByText('Las estrellas todavía no tienen palabras. Guardá tu primera cita.', {
          exact: true,
        })
        .first(),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Guardar una cita' }).click();
    await expect(page).toHaveURL(/\/citas\/nueva$/);
  });

  test('sin conexión: envío deshabilitado y el texto se queda', async ({ page, context }) => {
    await backendSimulado(page, { status: 200, body: { cita: CITA, metodo: 'ia' } });
    await page.goto('/carta');
    await page.getByLabel('Tu carta').fill(CARTA);
    await context.setOffline(true);
    await expect(
      page.getByText('Las estrellas no se ven esta noche. Volvé cuando haya cielo despejado.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar a las estrellas' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(page.getByLabel('Tu carta')).toHaveValue(CARTA);
    await context.setOffline(false);
  });

  test('error del servidor: silencio y reintento con el texto en memoria', async ({ page }) => {
    await backendSimulado(page, { status: 500, body: { error: 'interno' } });
    await page.goto('/carta');
    await page.getByLabel('Tu carta').fill(CARTA);
    await page.getByRole('button', { name: 'Enviar a las estrellas' }).click();
    await expect(page.getByRole('button', { name: 'Volver a intentar' })).toBeFocused();
    await page.getByRole('button', { name: 'Volver al papel' }).click();
    await expect(page.getByLabel('Tu carta')).toHaveValue(CARTA);
  });
});

const PIN = process.env.E2E_PIN;

test('carta contra el backend local', async ({ page }) => {
  test.skip(!PIN, 'Definí E2E_PIN y levantá el backend local (con la función carta).');
  await page.goto('/entrar');
  for (const d of PIN!) await page.getByRole('button', { name: d, exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/carta');
  await page.getByLabel('Tu carta').fill('Hoy necesito un poco de valor para seguir.');
  await page.getByRole('button', { name: 'Enviar a las estrellas' }).click();
  const respuesta = page.getByRole('group', { name: 'Respuesta de las estrellas' });
  await expect(respuesta).toBeVisible({ timeout: 20_000 });
  await respuesta.click();
  await expect(page.getByRole('button', { name: 'Escribir otra' })).toBeVisible();
  await expect(page.getByText(/— /).first()).toBeVisible();
});
