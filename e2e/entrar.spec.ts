import { expect, test } from '@playwright/test';

test('sin sesión redirige a /entrar y muestra el teclado del PIN', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole('heading', { name: /from the stars/i })).toBeVisible();
  await page.getByRole('button', { name: '1' }).click();
  await page.getByRole('button', { name: '2' }).click();
  await expect(page.getByText('2 de 6 dígitos')).toBeAttached();
});

test('PIN incorrecto muestra los intentos restantes', async ({ page }) => {
  await page.route('**/functions/v1/entrar', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'pin_invalido', intentos_restantes: 3 }),
    }),
  );
  await page.goto('/entrar');
  for (const d of '123456') await page.getByRole('button', { name: d, exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Quedan 3 intentos');
});

test('en workers.dev, http pasa solo a https', async ({ page, baseURL }) => {
  const html = await (await page.request.get(baseURL!)).text();
  await page.route(/^https?:\/\/fts\.ejemplo\.workers\.dev\//, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: route.request().url().startsWith('http:') ? html : 'segura',
    }),
  );
  await page.goto('http://fts.ejemplo.workers.dev/citas?a=1', { waitUntil: 'commit' });
  await expect(page).toHaveURL('https://fts.ejemplo.workers.dev/citas?a=1');
  await expect(page.getByText('segura')).toBeVisible();
});
