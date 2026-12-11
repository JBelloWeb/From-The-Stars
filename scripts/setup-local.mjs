#!/usr/bin/env node
// Prepara el entorno local después de `supabase start` (y de cada `supabase db reset`):
//  1. Crea (o actualiza) la cuenta interna de Auth vía Admin API con la service role local.
//  2. Genera una contraseña aleatoria fuerte.
//  3. Escribe supabase/functions/.env con FTS_INTERNAL_EMAIL / FTS_INTERNAL_PASSWORD,
//     conservando las demás variables que ya tenga (p. ej. ANTHROPIC_API_KEY).
// Solo para desarrollo local: en la nube la cuenta se crea a mano y los valores van a `supabase secrets set`.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, credencialesLocales, llamar } from './lib/supabase.mjs';

const EMAIL = process.env.FTS_INTERNAL_EMAIL ?? 'interna@from-the-stars.local';
const RUTA_ENV = join(RAIZ, 'supabase', 'functions', '.env');

const { url, serviceRoleKey } = credencialesLocales();
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url)) {
  console.error(`setup-local solo corre contra el stack local (API_URL = ${url}).`);
  process.exit(1);
}

const password = randomBytes(32).toString('base64url'); // 256 bits

async function buscarUsuario(email) {
  for (let page = 1; page < 50; page++) {
    const datos = await llamar(url, serviceRoleKey, `/auth/v1/admin/users?page=${page}&per_page=100`);
    const usuarios = datos?.users ?? [];
    const u = usuarios.find((x) => x.email?.toLowerCase() === email.toLowerCase());
    if (u) return u;
    if (usuarios.length < 100) return null;
  }
  return null;
}

try {
  const existente = await buscarUsuario(EMAIL);
  if (existente) {
    await llamar(url, serviceRoleKey, `/auth/v1/admin/users/${existente.id}`, {
      method: 'PUT',
      body: JSON.stringify({ password, email_confirm: true }),
    });
    console.log(`Cuenta interna existente (${existente.id}): contraseña rotada.`);
  } else {
    const creado = await llamar(url, serviceRoleKey, '/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email: EMAIL, password, email_confirm: true }),
    });
    console.log(`Cuenta interna creada (${creado.id ?? creado.user?.id}).`);
  }
} catch (e) {
  console.error(`No se pudo crear la cuenta interna: ${e.message}`);
  process.exit(1);
}

// Fusiona con el .env existente.
const lineas = existsSync(RUTA_ENV) ? readFileSync(RUTA_ENV, 'utf8').split(/\r?\n/) : [];
const nuevas = { FTS_INTERNAL_EMAIL: EMAIL, FTS_INTERNAL_PASSWORD: password };
const resultado = [];
const puestas = new Set();
for (const linea of lineas) {
  const m = linea.match(/^\s*([A-Z0-9_]+)\s*=/);
  if (m && m[1] in nuevas) {
    resultado.push(`${m[1]}=${nuevas[m[1]]}`);
    puestas.add(m[1]);
  } else {
    resultado.push(linea);
  }
}
while (resultado.length && resultado[resultado.length - 1] === '') resultado.pop();
for (const [k, v] of Object.entries(nuevas)) if (!puestas.has(k)) resultado.push(`${k}=${v}`);
writeFileSync(RUTA_ENV, resultado.join('\n') + '\n', { encoding: 'utf8', mode: 0o600 });

console.log('Escrito supabase/functions/.env (no se commitea).');
console.log('PIN local de desarrollo: el del seed (123456). Para cambiarlo: node scripts/set-pin.mjs <PIN>.');
console.log('Reiniciá `supabase functions serve` para que tome las variables nuevas.');
