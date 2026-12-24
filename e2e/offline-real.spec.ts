import { expect, test } from '@playwright/test';
import { SERVICE, URL_SB, admin, borrarUsuario, crearUsuario } from './usuarioDePrueba';

/** La cola de citas contra el backend local real: RLS, claves únicas y etiquetado. */

test.skip(!SERVICE, 'Definí E2E_SERVICE_ROLE_KEY y levantá el Supabase local.');

let userId = '';
let sesion: Record<string, unknown>;
test.beforeAll(async ({ request }) => {
  ({ id: userId, sesion } = await crearUsuario(request, 'offline'));
});
test.afterAll(async ({ request }) => {
  if (userId) await borrarUsuario(request, userId);
});

test('sin conexión: alta, edición, sello y borrado llegan bien, aunque se corte a mitad', async ({
  page,
  context,
  request,
}) => {
  const leer = async (consulta: string) =>
    (await (
      await request.get(`${URL_SB}/rest/v1/${consulta}`, { headers: admin })
    ).json()) as Record<string, unknown>[];
  const tarjeta = (texto: string) => page.getByRole('link').filter({ hasText: texto });
  const guardar = async () => {
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).not.toHaveURL(/nueva|editar/);
  };

  await page.addInitScript((s) => localStorage.setItem('fts-auth', s), JSON.stringify(sesion));
  await page.goto('/citas');
  await expect(page.getByText('0 citas')).toBeVisible();
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.waitForTimeout(1500);

  // Primera cita, sin red: libro, saga, personaje y categoría.
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Nueva cita' }).click();
  await page.getByLabel('Cita', { exact: true }).fill('Sin red, con todo elegido.');
  const libro = page.getByRole('combobox', { name: 'Libro', exact: true });
  await libro.fill('Libro sin red');
  await page.getByRole('option', { name: 'Crear «Libro sin red» en la bitácora' }).click();
  await page.getByLabel('Autor', { exact: true }).fill('Autora');
  await page.getByLabel('Saga', { exact: true }).fill('Saga sin red');
  await page.getByRole('button', { name: 'Crear libro' }).click();
  await expect(libro).toHaveValue('Libro sin red');
  const personaje = page.getByRole('combobox', { name: 'Personaje' });
  await personaje.fill('Nadie');
  await page.getByRole('option', { name: 'Agregar «Nadie» como personaje' }).click();
  await expect(personaje).toHaveValue('Nadie');
  await page.getByRole('group', { name: 'Tono' }).getByRole('button').first().click();
  await guardar();
  await expect(tarjeta('Sin red, con todo elegido.')).toContainText('Pendiente de sincronizar');

  // Segunda, con el libro que todavía no subió y sin categorías.
  await page.getByRole('link', { name: 'Nueva cita' }).click();
  await page.getByLabel('Cita', { exact: true }).fill('Tengo miedo de perderte para siempre.');
  await libro.fill('Libro sin red');
  await page.getByRole('option', { name: /^Libro sin red/ }).click();
  await guardar();

  // Al volver, el alta llega al servidor pero se pierde la primera respuesta.
  let cortes = 0;
  await context.route('**/rest/v1/citas?*', async (r) => {
    if (r.request().method() !== 'POST' || cortes++) return r.fallback();
    await r.fetch();
    return r.abort();
  });
  await context.setOffline(false);
  await expect.poll(() => cortes).toBeGreaterThan(0);
  // Como la app reintenta a cada minuto, volver a abrirla lo adelanta.
  await page.goto('/citas');
  await expect(page.getByText('2 citas')).toBeVisible();
  await expect(page.getByText('Pendiente de sincronizar')).toHaveCount(0);

  const select = 'id,texto,favorita,libros(titulo,sagas(nombre)),personajes(nombre,saga_id)';
  const consulta = `citas?user_id=eq.${userId}&order=created_at&select=${select},cita_categorias(origen)`;
  await expect
    .poll(async () => (await leer(consulta)).every((c) => (c.cita_categorias as []).length > 0))
    .toBe(true);
  const citas = await leer(consulta);
  expect(citas).toHaveLength(2);
  expect(citas[0]).toMatchObject({
    texto: 'Sin red, con todo elegido.',
    libros: { titulo: 'Libro sin red', sagas: { nombre: 'Saga sin red' } },
    personajes: { nombre: 'Nadie', saga_id: expect.any(String) },
    cita_categorias: [{ origen: 'usuario' }],
  });
  expect((citas[1]!.cita_categorias as { origen: string }[])[0]!.origen).toBe('ia');
  expect(await leer(`libros?user_id=eq.${userId}&select=id`)).toHaveLength(1);

  // Cambios sin red sobre citas que ya están en el servidor (el detalle nunca se abrió).
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await tarjeta('Sin red, con todo elegido.').click();
  await page.getByRole('button', { name: 'Favorita' }).click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Cita', { exact: true }).fill('Editada sin red.');
  await guardar();
  await page.getByRole('link', { name: 'Citas' }).first().click();
  await tarjeta('Tengo miedo').click();
  await page.getByRole('button', { name: 'Quemar cita' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /quemar/i })
    .click();
  await expect(page.getByText('1 cita', { exact: true })).toBeVisible();

  await context.setOffline(false);
  await expect
    .poll(async () => (await leer(consulta)).map((c) => [c.texto, c.favorita]))
    .toEqual([['Editada sin red.', true]]);
  await expect(page.getByText('Pendiente de sincronizar')).toHaveCount(0);
});
