import { expect, test, type Page } from '@playwright/test';

/** Escritorio (Correcciones §4, §5): se navega tocando los objetos de la escena. */

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
  sub: 'u1',
  role: 'authenticated',
  aud: 'authenticated',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.firma`;

const libro = (id: string, titulo: string, estado: string) => ({
  id,
  titulo,
  autor: 'Sarah J. Maas',
  saga_id: null,
  saga_nombre: null,
  orden_en_saga: null,
  portada_url: null,
  estado,
  puntuacion: null,
  formato: 'papel',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  veces_leido: 0,
  ultima_lectura: null,
  inicio_en_curso: null,
  primera_lectura: null,
  citas: 0,
});

async function entrar(page: Page) {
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
  // La última ruta registrada gana: el resto del REST devuelve vacío.
  await page.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
  await page.route('**/rest/v1/rpc/listar_bitacora', (r) =>
    r.fulfill({
      json: [
        libro('00000000-0000-4000-8000-00000000000a', 'Una corte de llamas plateadas', 'leyendo'),
        libro('00000000-0000-4000-8000-00000000000b', 'Terminado hace rato', 'terminado'),
        ...[
          'Una corte de rosas y espinas',
          'Una corte de niebla y furia',
          'Una corte de alas y ruina',
          'Trono de cristal',
          'Corona de medianoche',
          'Heredera de fuego',
          'El nombre del viento',
          'Orgullo y prejuicio',
          'Cumbres borrascosas',
          'La sombra del viento',
          'Circe',
        ].map((t, i) =>
          libro(`00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, t, 'terminado'),
        ),
      ],
    }),
  );
  await page.goto('/');
}

test('los objetos de la escena llevan a cada lugar', async ({ page }) => {
  await entrar(page);
  const nav = page.getByRole('navigation', { name: 'Escritorio' });
  for (const [nombre, url] of [
    ['Citas', /\/citas$/],
    ['Bitácora', /\/bitacora$/],
    ['Ajustes', /\/ajustes$/],
  ] as const) {
    await nav.getByRole('link', { name: nombre, exact: true }).click();
    await expect(page).toHaveURL(url);
    await page.getByRole('link', { name: 'Volver al escritorio' }).click();
    await expect(page).toHaveURL(/\/$/);
  }
});

test('el libro que se está leyendo aparece sobre el escritorio', async ({ page }) => {
  await entrar(page);
  const enCurso = page.getByRole('link', { name: 'Leyendo: Una corte de llamas plateadas' });
  await expect(enCurso).toBeVisible();
  await expect(page.getByRole('link', { name: /Terminado hace rato/ })).toHaveCount(0);
  if (process.env.CAPTURAS)
    await page.screenshot({ path: `${process.env.CAPTURAS}/escritorio-375.png` });
  await enCurso.click();
  await expect(page).toHaveURL(/\/libros\/0{8}-0{4}-4000-8000-0{11}a$/);
});

test('en pantalla ancha usa la escena horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await entrar(page);
  await expect(page.getByRole('link', { name: /^Leyendo:/ })).toBeVisible();
  await expect(page.locator('main img').first()).toHaveAttribute('src', /escena-horizontal/);
  if (process.env.CAPTURAS)
    await page.screenshot({ path: `${process.env.CAPTURAS}/escritorio-1440.png` });
});

test('la bitácora es un estante de lomos', async ({ page }) => {
  await entrar(page);
  await page.goto('/bitacora');
  const libros = page.getByRole('list', { name: 'Libros' });
  await expect(libros.getByRole('link')).toHaveCount(13);
  await expect(
    libros.getByRole('link', { name: 'Una corte de llamas plateadas, Sarah J. Maas, leyendo' }),
  ).toBeVisible();
  if (process.env.CAPTURAS)
    await page.screenshot({ path: `${process.env.CAPTURAS}/estante-375.png`, fullPage: true });
});

for (const [nombre, archivo] of [
  ['Noche serena', 'serena'],
  ['Vitral', 'vitral'],
] as const)
  test(`en Ajustes se elige la escena ${nombre} y el escritorio la usa`, async ({ page }) => {
    await entrar(page);
    await page.goto('/ajustes');
    await page.getByRole('button', { name: nombre }).click();
    await page.getByRole('link', { name: 'Volver al escritorio' }).click();
    await expect(page.locator('main img').first()).toHaveAttribute(
      'src',
      new RegExp(`escena-vertical-${archivo}`),
    );
    if (process.env.CAPTURAS) {
      await page.addStyleTag({
        content: 'nav[aria-label="Escritorio"] a { outline: 2px solid #f0f !important; }',
      });
      await page.screenshot({ path: `${process.env.CAPTURAS}/${archivo}-375.png` });
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(page.locator('main img').first()).toHaveAttribute(
        'src',
        new RegExp(`escena-horizontal-${archivo}`),
      );
      await page
        .locator('main img')
        .first()
        .evaluate((img: HTMLImageElement) => img.decode());
      await page.screenshot({ path: `${process.env.CAPTURAS}/${archivo}-1440.png` });
    }
  });
