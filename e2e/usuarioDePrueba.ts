import { expect, type APIRequestContext } from '@playwright/test';

/**
 * Usuario descartable en el Supabase local. Requiere `npx supabase start` y las variables
 * VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (las mismas del build) y E2E_SERVICE_ROLE_KEY.
 */
export const URL_SB = process.env.VITE_SUPABASE_URL ?? '';
export const SERVICE = process.env.E2E_SERVICE_ROLE_KEY;
const ANON = process.env.VITE_SUPABASE_ANON_KEY ?? '';
export const admin = { apikey: SERVICE ?? '', Authorization: `Bearer ${SERVICE}` };

export async function crearUsuario(request: APIRequestContext, nombre: string) {
  const credenciales = {
    email: `e2e-${nombre}-${Date.now()}@local.test`,
    password: `e2e-${Math.random().toString(36).slice(2)}-Aa1!`,
  };
  const creado = await request.post(`${URL_SB}/auth/v1/admin/users`, {
    headers: admin,
    data: { ...credenciales, email_confirm: true },
  });
  expect(creado.ok()).toBe(true);
  const { id } = (await creado.json()) as { id: string };
  const token = await request.post(`${URL_SB}/auth/v1/token?grant_type=password`, {
    headers: { apikey: ANON },
    data: credenciales,
  });
  expect(token.ok()).toBe(true);
  return { id, sesion: (await token.json()) as Record<string, unknown> };
}

export async function borrarUsuario(request: APIRequestContext, id: string) {
  // Las citas restringen el borrado del libro: se borran primero.
  await request.delete(`${URL_SB}/rest/v1/citas?user_id=eq.${id}`, { headers: admin });
  const borrado = await request.delete(`${URL_SB}/auth/v1/admin/users/${id}`, { headers: admin });
  expect(borrado.ok(), 'el usuario de prueba se tiene que poder borrar').toBe(true);
}
