/// <reference lib="dom" />
// (DOM: la portada de prueba se genera dentro del navegador con page.evaluate.)
import { expect, test, type Page } from '@playwright/test';

/**
 * Bitácora contra el backend local real (RLS, triggers de estado, Storage). Crea un usuario
 * descartable con la API de administración del Supabase local y lo borra al final.
 *
 * Requiere: `npx supabase start` y las variables
 *   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (las mismas del build) y E2E_SERVICE_ROLE_KEY.
 * Sin E2E_SERVICE_ROLE_KEY se saltea.
 */

const URL_SB = process.env.VITE_SUPABASE_URL ?? '';
const ANON = process.env.VITE_SUPABASE_ANON_KEY ?? '';
const SERVICE = process.env.E2E_SERVICE_ROLE_KEY;
const EMAIL = `e2e-bitacora-${Date.now()}@local.test`;
const CLAVE = `e2e-${Math.random().toString(36).slice(2)}-Aa1!`;

let userId = '';
let sesion: Record<string, unknown> | null = null;

test.describe.configure({ mode: 'serial' });
test.skip(!SERVICE, 'Definí E2E_SERVICE_ROLE_KEY y levantá el Supabase local.');

test.beforeAll(async ({ request }) => {
  const admin = { apikey: SERVICE!, Authorization: `Bearer ${SERVICE}` };
  const creado = await request.post(`${URL_SB}/auth/v1/admin/users`, {
    headers: admin,
    data: { email: EMAIL, password: CLAVE, email_confirm: true },
  });
  expect(creado.ok()).toBe(true);
  userId = ((await creado.json()) as { id: string }).id;
  const token = await request.post(`${URL_SB}/auth/v1/token?grant_type=password`, {
    headers: { apikey: ANON },
    data: { email: EMAIL, password: CLAVE },
  });
  expect(token.ok()).toBe(true);
  sesion = (await token.json()) as Record<string, unknown>;
});

test.afterAll(async ({ request }) => {
  if (!userId) return;
  const admin = { apikey: SERVICE!, Authorization: `Bearer ${SERVICE}` };
  // Portadas del usuario de prueba, después el usuario (sus filas se borran en cascada).
  const lista = await request.post(`${URL_SB}/storage/v1/object/list/portadas`, {
    headers: admin,
    data: { prefix: userId, limit: 100 },
  });
  const archivos = ((await lista.json()) as { name: string }[]).map((o) => `${userId}/${o.name}`);
  if (archivos.length)
    await request.delete(`${URL_SB}/storage/v1/object/portadas`, {
      headers: admin,
      data: { prefixes: archivos },
    });
  // Las citas restringen el borrado del libro: se borran primero.
  await request.delete(`${URL_SB}/rest/v1/citas?user_id=eq.${userId}`, { headers: admin });
  const borrado = await request.delete(`${URL_SB}/auth/v1/admin/users/${userId}`, {
    headers: admin,
  });
  expect(borrado.ok(), 'el usuario de prueba se tiene que poder borrar').toBe(true);
});

async function entrar(page: Page) {
  await page.addInitScript((s) => localStorage.setItem('fts-auth', s), JSON.stringify(sesion));
}

async function crearLibro(page: Page, titulo: string) {
  await page.goto('/libros/nuevo');
  await page.getByLabel('Título', { exact: true }).fill(titulo);
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
}

test('libro solo con título → por leer; leer, puntuar 3,5 y releer', async ({ page }) => {
  await entrar(page);
  await crearLibro(page, 'Libro de prueba e2e');
  await expect(page.getByText('Por leer', { exact: true })).toBeVisible();
  const estrellas = page.getByRole('slider', { name: 'Puntuación' });
  await expect(estrellas).toHaveAttribute('aria-disabled', 'true');

  await page.getByRole('button', { name: 'Empezar a leer' }).click();
  await page.getByRole('button', { name: 'Lo terminé' }).click();
  const hoja = page.getByRole('dialog', { name: 'Lo terminé' });
  const enHoja = hoja.getByRole('slider');
  await enHoja.focus();
  await page.keyboard.press('End');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  await expect(enHoja).toHaveAttribute('aria-valuetext', '3,5 de 5');
  await hoja.getByLabel(/Reflexión de esta lectura/).fill('Primera vuelta.');
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja).toBeHidden();

  await expect(estrellas).toHaveAttribute('aria-valuetext', '3,5 de 5');
  await expect(page.getByText(/leído una vez/)).toBeVisible();
  await expect(page.getByText('Primera vuelta.')).toBeVisible();

  await page.getByRole('button', { name: 'Releer' }).click();
  await expect(page.getByText(/^Leyendo/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^2\.ª lectura/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lo terminé' }).click();
  await page
    .getByRole('dialog', { name: 'Lo terminé' })
    .getByRole('button', { name: 'Guardar' })
    .click();
  await expect(page.getByText(/leído 2 veces/)).toBeVisible();

  // En la estantería aparece en "Releídos".
  await page.goto('/bitacora');
  await page.getByRole('button', { name: 'Releídos' }).click();
  await expect(page.getByRole('link', { name: /Libro de prueba e2e/ })).toBeVisible();
});

test('saga con orden y progreso X/Y', async ({ page }) => {
  await entrar(page);
  await page.goto('/libros/nuevo');
  await page.getByLabel('Título', { exact: true }).fill('Primero de la saga');
  await page.getByRole('combobox', { name: 'Saga (opcional)' }).fill('Saga e2e');
  await page.getByRole('option', { name: 'Nueva saga «Saga e2e»' }).click();
  await page.getByLabel('Orden en la saga').fill('1');
  await page.getByRole('button', { name: 'Terminado', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Primero de la saga' })).toBeVisible();

  await page.getByRole('link', { name: /Saga e2e, #1/ }).click();
  await page.getByRole('link', { name: /Libro a la saga/ }).click();
  await page.getByLabel('Título', { exact: true }).fill('Segundo de la saga');
  await page.getByLabel('Orden en la saga').fill('1');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/El 1 ya es «Primero de la saga»/)).toBeVisible();
  await page.getByLabel('Orden en la saga').fill('2');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Segundo de la saga' })).toBeVisible();

  await page.getByRole('link', { name: /Saga e2e, #2/ }).click();
  await page.getByRole('button', { name: 'Editar saga' }).click();
  await page.getByLabel('Cantidad de libros (opcional)').fill('3');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('1 de 3 leídos · En curso')).toBeVisible();
  const libros = page.getByRole('list', { name: 'Libros de Saga e2e en orden' }).getByRole('link');
  await expect(libros.nth(0)).toContainText('Primero de la saga');
  await expect(libros.nth(1)).toContainText('Segundo de la saga');
});

test('la ficha lista sus citas y "+ Cita" precarga el libro', async ({ page }) => {
  await entrar(page);
  await crearLibro(page, 'Libro con citas e2e');
  await page.getByRole('link', { name: 'Nueva cita de este libro' }).click();
  await expect(page.getByRole('combobox', { name: /Libro/ })).toHaveValue(/Libro con citas e2e/);
  await page.getByLabel('Cita', { exact: true }).fill('Una frase que vale la pena guardar.');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Libro con citas e2e' })).toBeVisible();
  await expect(page.getByText('Una frase que vale la pena guardar.')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Citas de este libro \(1\)/ })).toBeVisible();
});

test('una portada de más de 5 MB se guarda con menos de 150 KB', async ({ page, request }) => {
  await entrar(page);
  await page.goto('/libros/nuevo');
  // Imagen "fotográfica" grande: degradé con ruido fino (el PNG no la puede comprimir).
  const png = await page.evaluate(async () => {
    const w = 1900;
    const h = 1900;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(w, h);
    const ruido = new Uint8Array(w * h);
    for (let i = 0; i < ruido.length; i += 65536)
      crypto.getRandomValues(ruido.subarray(i, i + 65536));
    for (let i = 0; i < w * h; i++) {
      const x = i % w;
      const y = Math.floor(i / w);
      const n = (ruido[i]! % 40) - 20;
      img.data[i * 4] = Math.min(255, Math.max(0, (x / w) * 200 + n));
      img.data[i * 4 + 1] = Math.min(255, Math.max(0, (y / h) * 160 + n));
      img.data[i * 4 + 2] = Math.min(255, Math.max(0, 90 + n));
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise<Blob>((r) => c.toBlob((b: Blob | null) => r(b!), 'image/png'));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000)
      s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  });
  const buffer = Buffer.from(png, 'base64');
  expect(buffer.length).toBeGreaterThan(5 * 1024 * 1024);

  await page.getByLabel('Título', { exact: true }).fill('Libro con portada e2e');
  await page.getByLabel('Subir una imagen de portada').setInputFiles({
    name: 'portada.png',
    mimeType: 'image/png',
    buffer,
  });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Libro con portada e2e' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.locator('main img').first()).toHaveAttribute('src', /portadas/);

  const lista = await request.post(`${URL_SB}/storage/v1/object/list/portadas`, {
    headers: { apikey: SERVICE!, Authorization: `Bearer ${SERVICE}` },
    data: { prefix: userId, limit: 100 },
  });
  const archivos = (await lista.json()) as { name: string; metadata: { size: number } }[];
  expect(archivos).toHaveLength(1);
  expect(archivos[0]!.metadata.size).toBeLessThan(150 * 1024);
});
