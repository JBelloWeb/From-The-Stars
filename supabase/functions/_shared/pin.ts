// Hash y verificación del PIN con PBKDF2-SHA256 (WebCrypto).
// Formato: pbkdf2$<iteraciones>$<salt_b64>$<hash_b64>
// Debe coincidir con scripts/set-pin.mjs (Node: crypto.pbkdf2Sync(pin, salt, it, 32, 'sha256')).

export const PBKDF2_ITERACIONES = 210_000;
const LARGO_SALT = 16;
const LARGO_HASH = 32; // bytes (256 bits)

const PIN_REGEX = /^[0-9]{6}$/;

export function pinValido(pin: unknown): pin is string {
  return typeof pin === 'string' && PIN_REGEX.test(pin);
}

function aBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function deBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derivar(pin: string, salt: Uint8Array, iteraciones: number, largo: number): Promise<Uint8Array> {
  const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iteraciones },
    clave,
    largo * 8,
  );
  return new Uint8Array(bits);
}

/** Comparación en tiempo constante (no corta en el primer byte distinto). */
export function igualesTiempoConstante(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export async function hashearPin(pin: string, iteraciones = PBKDF2_ITERACIONES): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(LARGO_SALT));
  const hash = await derivar(pin, salt, iteraciones, LARGO_HASH);
  return `pbkdf2$${iteraciones}$${aBase64(salt)}$${aBase64(hash)}`;
}

/** Devuelve true si el PIN coincide con el hash guardado. Formato inválido → false. */
export async function verificarPin(pin: string, guardado: string): Promise<boolean> {
  const partes = guardado.split('$');
  if (partes.length !== 4 || partes[0] !== 'pbkdf2') return false;
  const iteraciones = Number(partes[1]);
  if (!Number.isInteger(iteraciones) || iteraciones < 1 || iteraciones > 10_000_000) return false;
  let salt: Uint8Array;
  let esperado: Uint8Array;
  try {
    salt = deBase64(partes[2]);
    esperado = deBase64(partes[3]);
  } catch {
    return false;
  }
  if (esperado.length === 0) return false;
  const calculado = await derivar(pin, salt, iteraciones, esperado.length);
  return igualesTiempoConstante(calculado, esperado);
}
