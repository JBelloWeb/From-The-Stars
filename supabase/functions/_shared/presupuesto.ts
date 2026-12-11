// Tope de gasto de IA (docs/01_Tecnologias.md §3, "Tope de gasto"). Módulo puro: sin Deno ni npm,
// testeable con `node --test`. El entorno se lee con `leerEnv()` para funcionar en Deno y en Node.

/** Modelo para clasificar (citas y cartas). Verificado con la skill claude-api (2026-11). */
export const MODELO_IA = 'claude-haiku-5-5';

/**
 * Precios de Claude Haiku 5.5 en US$ por millón de tokens (API de Anthropic, verificados 2026-11).
 * Valen para prompts de hasta 100K tokens de entrada; por encima, la tarifa sube a 0,50 / 2,50.
 * Los tokens de thinking se facturan como salida y ya vienen dentro de `output_tokens`.
 */
export const PRECIO_ENTRADA_USD_MTOK = 0.1;
export const PRECIO_SALIDA_USD_MTOK = 0.5;
export const PRECIO_ENTRADA_LARGO_USD_MTOK = 0.5;
export const PRECIO_SALIDA_LARGO_USD_MTOK = 2.5;
export const UMBRAL_PROMPT_LARGO_TOKENS = 100_000;
/** Lecturas y escrituras de caché (por si algún día se usa prompt caching): 0,1× y 1,25× la entrada. */
const FACTOR_CACHE_LECTURA = 0.1;
const FACTOR_CACHE_ESCRITURA = 1.25;

export const TOPE_POR_DEFECTO_USD = 5;

export interface UsoTokens {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}

type Env = (nombre: string) => string | undefined;

/** Lee una variable de entorno en Deno o Node sin depender de los tipos de ninguno. */
export const leerEnv: Env = (nombre) => {
  const g = globalThis as {
    Deno?: { env: { get(n: string): string | undefined } };
    process?: { env: Record<string, string | undefined> };
  };
  return g.Deno?.env.get(nombre) ?? g.process?.env[nombre];
};

/** Tope mensual en US$: FTS_TOPE_IA_USD (número ≥ 0) o 5. */
export function topeUsd(env: Env = leerEnv): number {
  const crudo = env('FTS_TOPE_IA_USD')?.trim();
  if (!crudo) return TOPE_POR_DEFECTO_USD;
  const n = Number(crudo.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : TOPE_POR_DEFECTO_USD;
}

/** Mes de facturación en UTC, formato AAAA-MM (coincide con el check de uso_ia.mes). */
export function mesActual(ahora: Date = new Date()): string {
  return `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, '0')}`;
}

function tokens(n: number | null | undefined): number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
}

/** Costo en US$ de una llamada, a partir del `usage` que devuelve la API. Redondeado a 6 decimales. */
export function costo(usage: UsoTokens): number {
  const entrada = tokens(usage.input_tokens);
  const salida = tokens(usage.output_tokens);
  const cacheLectura = tokens(usage.cache_read_input_tokens);
  const cacheEscritura = tokens(usage.cache_creation_input_tokens);
  const largo = entrada + cacheLectura + cacheEscritura > UMBRAL_PROMPT_LARGO_TOKENS;
  const pIn = largo ? PRECIO_ENTRADA_LARGO_USD_MTOK : PRECIO_ENTRADA_USD_MTOK;
  const pOut = largo ? PRECIO_SALIDA_LARGO_USD_MTOK : PRECIO_SALIDA_USD_MTOK;
  const usd =
    (entrada * pIn +
      cacheLectura * pIn * FACTOR_CACHE_LECTURA +
      cacheEscritura * pIn * FACTOR_CACHE_ESCRITURA +
      salida * pOut) /
    1_000_000;
  return Math.round(usd * 1e6) / 1e6;
}

/** true si el gasto del mes ya llegó al tope: no se llama a la IA (modo palabras clave). */
export function superaTope(gastado: number, tope: number = topeUsd()): boolean {
  return gastado >= tope;
}
