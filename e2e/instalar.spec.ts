import { expect, test } from '@playwright/test';

test('Ajustes ofrece agregar la app a la pantalla de inicio', async ({ page }) => {
  await page.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
  await page.route('**/auth/v1/**', (r) => r.fulfill({ json: { id: 'u1' } }));
  await page.addInitScript(() => {
    localStorage.setItem(
      'fts-auth',
      JSON.stringify({
        access_token: 'e30.e30.x',
        refresh_token: 'r',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: 'u1' },
      }),
    );
    // Que Chromium no ofrezca su propio diálogo: se prueba el camino con pasos.
    window.addEventListener('beforeinstallprompt', (e) => e.stopImmediatePropagation());
  });
  await page.goto('/ajustes');
  await page.getByRole('button', { name: 'Agregar a la pantalla de inicio' }).click();
  const hoja = page.getByRole('dialog', { name: 'Agregar al celular' });
  await expect(hoja.getByRole('listitem')).toHaveCount(3);
  if (process.env.CAPTURAS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${process.env.CAPTURAS}/instalar-375.png` });
  }
});
