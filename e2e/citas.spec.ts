import { expect, test } from '@playwright/test';

/**
 * Flujo completo contra el backend local (Supabase + `functions serve`):
 * entrar con PIN → nueva cita (crea el libro inline) → aparece en el listado.
 * Requiere E2E_PIN (y VITE_SUPABASE_* del backend local al construir).
 */
const PIN = process.env.E2E_PIN;

test.skip(!PIN, 'Definí E2E_PIN y levantá el backend local para correr este flujo.');

test('alta de cita → aparece en el cajón', async ({ page }) => {
  const sello = Date.now().toString(36);
  const texto = `Las estrellas también se equivocan de vez en cuando (${sello}).`;
  const titulo = `Libro de prueba ${sello}`;

  await page.goto('/entrar');
  for (const d of PIN!) await page.getByRole('button', { name: d, exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/citas');
  await page.getByRole('link', { name: 'Nueva cita' }).click();
  await expect(page.getByRole('heading', { name: 'Nueva cita' })).toBeVisible();

  await page.getByLabel('Cita', { exact: true }).fill(texto);

  const libro = page.getByRole('combobox', { name: 'Libro', exact: true });
  await libro.click();
  await libro.fill(titulo);
  await page.getByRole('option', { name: `Crear «${titulo}» en la bitácora` }).click();
  await page.getByLabel('Autor', { exact: true }).fill('Autora de prueba');
  await page.getByRole('button', { name: 'Crear libro' }).click();
  await expect(libro).toHaveValue(titulo);

  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/citas$/);
  await expect(page.getByRole('status').filter({ hasText: 'Cita guardada' })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Buscar en tus citas' }).fill(sello);
  const tarjeta = page.getByRole('link').filter({ hasText: texto });
  await expect(tarjeta).toBeVisible();
  await expect(tarjeta).toContainText('— Desde las Estrellas');
});
