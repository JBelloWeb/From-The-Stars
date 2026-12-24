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

test('una cita con libro nuevo, cargada sin conexión, sube sola al volver', async ({
  page,
  context,
}) => {
  const subidas: { tabla: string; fila: Record<string, unknown> }[] = [];
  let etiquetadas: unknown;
  const servidor = async () => {
    await context.route('**/auth/v1/**', (r) => r.fulfill({ json: sesion.user }));
    await context.route('**/rest/v1/**', (r) => {
      const req = r.request();
      const tabla = new URL(req.url()).pathname.split('/').pop()!;
      if (req.method() === 'POST' && !req.url().includes('/rpc/')) {
        const fila = req.postDataJSON() as Record<string, unknown>;
        subidas.push({ tabla, fila });
        return r.fulfill({ status: 201, json: { ...fila, saga_id: null, sagas: null } });
      }
      if (tabla === 'buscar_citas') {
        const citas = subidas.filter((s) => s.tabla === 'citas');
        return r.fulfill({
          json: citas.map(({ fila }) => ({
            ...fila,
            origen: 'usuario',
            created_at: '2026-01-01T00:00:00Z',
            libro_titulo: 'Circe',
            categorias: [],
            total: citas.length,
          })),
        });
      }
      return r.fulfill({ json: [] });
    });
    await context.route('**/functions/v1/asignar-categorias', (r) => {
      etiquetadas = r.request().postDataJSON();
      return r.fulfill({ json: { procesadas: 1 } });
    });
  };
  await servidor();

  await page.goto('/entrar');
  await page.evaluate((s) => localStorage.setItem('fts-auth', s), JSON.stringify(sesion));
  await page.goto('/citas');
  await expect(page.getByText('0 citas')).toBeVisible();
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.waitForTimeout(1500);

  await context.unrouteAll();
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Nueva cita' }).click();
  await page.getByLabel('Cita', { exact: true }).fill('Todo era nuevo otra vez.');
  const campo = page.getByRole('combobox', { name: 'Libro', exact: true });
  await campo.click();
  await campo.fill('Circe');
  await page.getByRole('option', { name: 'Crear «Circe» en la bitácora' }).click();
  await page.getByLabel('Autor', { exact: true }).fill('Madeline Miller');
  await page.getByRole('button', { name: 'Crear libro' }).click();
  await expect(campo).toHaveValue('Circe');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/citas$/);

  // Sigue ahí después de cerrar y abrir, y se puede editar.
  await page.reload();
  const tarjeta = page.getByRole('link').filter({ hasText: 'Todo era nuevo otra vez.' });
  await expect(tarjeta).toContainText('Pendiente de sincronizar');
  await tarjeta.click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Cita', { exact: true }).fill('Todo era nuevo de nuevo.');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Cita', exact: true })).toBeVisible();
  await expect(page.getByText('Pendiente de sincronizar')).toBeVisible();

  await servidor();
  await context.setOffline(false);
  await expect.poll(() => subidas.map((s) => s.tabla)).toEqual(['libros', 'citas']);
  expect(subidas[1]!.fila).toMatchObject({
    texto: 'Todo era nuevo de nuevo.',
    libro_id: subidas[0]!.fila.id,
  });
  await expect.poll(() => etiquetadas).toEqual({ cita_ids: [subidas[1]!.fila.id] });

  await page.goto('/citas');
  const subida = page.getByRole('link').filter({ hasText: 'Todo era nuevo de nuevo.' });
  await expect(subida).toHaveCount(1);
  await expect(subida).not.toContainText('Pendiente');
});
