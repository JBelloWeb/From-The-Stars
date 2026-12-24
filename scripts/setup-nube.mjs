#!/usr/bin/env node
// Prepara la cuenta interna en la nube (equivale a setup-local.mjs). Requiere `supabase login` y `supabase link`.
//  1. Crea la cuenta interna de Auth, o le rota la contraseña si ya existe.
//  2. Carga FTS_INTERNAL_EMAIL, FTS_INTERNAL_PASSWORD y FTS_ALLOWED_ORIGINS como secrets de las funciones.
// Nunca muestra claves ni contraseñas. Con `--pin` además pide el PIN sin mostrarlo y lo guarda.
//
// Uso:
//   node scripts/setup-nube.mjs https://from-the-stars.pages.dev
//   node scripts/setup-nube.mjs --pin
//   node scripts/setup-nube.mjs --citas          (carga supabase/seed/citas_base.json en la nube)
import { execFileSync, execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RAIZ, hashearPin, llamar, pinValido } from './lib/supabase.mjs';

const EMAIL = 'interna@from-the-stars.local';
const ref = readFileSync(join(RAIZ, 'supabase', '.temp', 'project-ref'), 'utf8').trim();
if (!/^[a-z]{20}$/.test(ref)) throw new Error('Proyecto sin vincular: corré `supabase link`.');
const url = `https://${ref}.supabase.co`;

const claves = JSON.parse(
  execSync(`supabase projects api-keys --project-ref ${ref} -o json`, {
    cwd: RAIZ,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
);
// La CLI devuelve un array o { keys: [...] }. Ojo: un array también tiene `.keys` (es un método).
const lista = Array.isArray(claves) ? claves : claves.keys;
const serviceRoleKey = lista?.find((k) => k?.name === 'service_role')?.api_key;
if (!serviceRoleKey) throw new Error('No se encontró la clave service_role.');

function pedirOculto(texto) {
  return new Promise((ok, mal) => {
    if (!process.stdin.isTTY) return mal(new Error('Corré este comando en una terminal interactiva.'));
    process.stdout.write(texto);
    process.stdin.setRawMode(true).setEncoding('utf8').resume();
    let valor = '';
    const leer = (trozo) => {
      for (const c of trozo) {
        if (c === '\u0003') process.exit(130);
        if (c === '\r' || c === '\n') {
          process.stdin.off('data', leer).setRawMode(false).pause();
          process.stdout.write('\n');
          return ok(valor);
        }
        if (c === '\b' || c === '\u007f') valor = valor.slice(0, -1);
        else valor += c;
      }
    };
    process.stdin.on('data', leer);
  });
}

async function definirPin() {
  const pin = await pedirOculto('PIN nuevo (6 dígitos, no se muestra): ');
  if (!pinValido(pin)) throw new Error('El PIN tiene que tener 6 dígitos.');
  if ((await pedirOculto('Repetilo: ')) !== pin) throw new Error('No coinciden.');
  await llamar(url, serviceRoleKey, '/rest/v1/credencial_pin?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: true, hash: hashearPin(pin) }),
  });
  await llamar(url, serviceRoleKey, '/rest/v1/rpc/login_registrar_exito', { method: 'POST', body: '{}' });
  console.log('PIN guardado en la nube.');
}

async function cuentaYSecrets(origen) {
  if (!/^https:\/\/[a-z0-9.-]+$/.test(origen ?? '')) throw new Error('Pasá el origen: https://….pages.dev');
  const password = randomBytes(32).toString('base64url');
  const { users } = await llamar(url, serviceRoleKey, '/auth/v1/admin/users?page=1&per_page=100');
  const existente = users.find((u) => u.email === EMAIL);
  await llamar(url, serviceRoleKey, `/auth/v1/admin/users${existente ? `/${existente.id}` : ''}`, {
    method: existente ? 'PUT' : 'POST',
    body: JSON.stringify({ email: EMAIL, password, email_confirm: true }),
  });
  const dir = mkdtempSync(join(tmpdir(), 'fts-'));
  const archivo = join(dir, 'secrets.env');
  try {
    writeFileSync(
      archivo,
      `FTS_INTERNAL_EMAIL=${EMAIL}\nFTS_INTERNAL_PASSWORD=${password}\nFTS_ALLOWED_ORIGINS=${origen}\n`,
      { mode: 0o600 },
    );
    execSync(`supabase secrets set --project-ref ${ref} --env-file "${archivo}"`, { cwd: RAIZ, stdio: 'ignore' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(`Cuenta interna ${existente ? 'actualizada' : 'creada'} y secrets cargados para ${origen}.`);
}

/** Corre otro script del repo con las credenciales de la nube en el entorno. */
function correr(script, args) {
  execFileSync(process.execPath, [join(RAIZ, 'scripts', script), ...args], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: { ...process.env, SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey },
  });
}

try {
  const [accion, ...resto] = process.argv.slice(2);
  if (accion === '--pin') await definirPin();
  else if (accion === '--citas') correr('seed-base.mjs', resto);
  else await cuentaYSecrets(accion);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
