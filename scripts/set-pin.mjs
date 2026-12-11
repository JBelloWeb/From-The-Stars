#!/usr/bin/env node
// Cambia el PIN de acceso: genera el hash PBKDF2-SHA256 y lo guarda en public.credencial_pin.
// También levanta el bloqueo por intentos fallidos.
//
// Uso:
//   node scripts/set-pin.mjs 123456            (stack local: toma las claves de `supabase status`)
//   FTS_PIN=123456 node scripts/set-pin.mjs    (evita dejar el PIN en el historial del shell)
//
// Nube: definir SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (del panel del proyecto) antes de correrlo.
import { credencialesLocales, hashearPin, llamar, pinValido } from './lib/supabase.mjs';

const pin = process.argv[2] ?? process.env.FTS_PIN;
if (!pinValido(pin)) {
  console.error('Uso: node scripts/set-pin.mjs <PIN de 6 dígitos>  (o FTS_PIN=...)');
  process.exit(1);
}

const nube = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY;
const { url, serviceRoleKey } = nube
  ? { url: process.env.SUPABASE_URL.replace(/\/$/, ''), serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY }
  : credencialesLocales();

try {
  await llamar(url, serviceRoleKey, '/rest/v1/credencial_pin?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: true, hash: hashearPin(pin) }),
  });
  await llamar(url, serviceRoleKey, '/rest/v1/rpc/login_registrar_exito', { method: 'POST', body: '{}' });
  console.log(`PIN actualizado en ${nube ? 'la nube' : 'el stack local'} (${url}). Bloqueos reiniciados.`);
} catch (e) {
  console.error(`No se pudo actualizar el PIN: ${e.message}`);
  process.exit(1);
}
