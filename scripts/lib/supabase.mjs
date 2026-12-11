// Utilidades compartidas por los scripts de desarrollo (Node 24, sin dependencias).
import { execSync } from 'node:child_process';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Mismo formato que supabase/functions/_shared/pin.ts
export const PBKDF2_ITERACIONES = 210_000;

export function pinValido(pin) {
  return typeof pin === 'string' && /^[0-9]{6}$/.test(pin);
}

export function hashearPin(pin, iteraciones = PBKDF2_ITERACIONES) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pin, salt, iteraciones, 32, 'sha256');
  return `pbkdf2$${iteraciones}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

/** Lee `supabase status -o env` del stack local y devuelve { url, serviceRoleKey, anonKey }. */
export function credencialesLocales() {
  let salida;
  try {
    salida = execSync('supabase status -o env', {
      cwd: RAIZ,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      shell: true,
    });
  } catch {
    try {
      salida = execSync('npx --no-install supabase status -o env', {
        cwd: RAIZ,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        shell: true,
      });
    } catch {
      throw new Error('No se pudo leer `supabase status`. ¿Está corriendo `supabase start`?');
    }
  }
  const env = {};
  for (const linea of salida.split(/\r?\n/)) {
    const m = linea.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) env[m[1]] = m[2];
  }
  const url = env.API_URL;
  const serviceRoleKey = env.SERVICE_ROLE_KEY ?? env.SECRET_KEY;
  const anonKey = env.ANON_KEY ?? env.PUBLISHABLE_KEY;
  if (!url || !serviceRoleKey) throw new Error('`supabase status` no devolvió API_URL / SERVICE_ROLE_KEY.');
  return { url, serviceRoleKey, anonKey };
}

/** fetch contra la API de Supabase con la service role. Lanza con el status si falla. */
export async function llamar(url, serviceRoleKey, ruta, opciones = {}) {
  const res = await fetch(`${url}${ruta}`, {
    ...opciones,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(opciones.headers ?? {}),
    },
  });
  const texto = await res.text();
  const datos = texto ? JSON.parse(texto) : null;
  if (!res.ok) {
    const msg = datos?.msg ?? datos?.message ?? datos?.error_description ?? res.statusText;
    const err = new Error(`${opciones.method ?? 'GET'} ${ruta} → ${res.status}: ${msg}`);
    err.status = res.status;
    err.datos = datos;
    throw err;
  }
  return datos;
}
