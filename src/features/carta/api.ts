/**
 * Contrato con la Edge Function `carta` (supabase/functions/carta):
 *  - body `{ texto }` (3–1000 caracteres, ya recortado)
 *  - 200 → { cita: { id, texto, idioma, libro_titulo, personaje_nombre, favorita, origen }, metodo }
 *  - 400 → { error: 'texto_invalido' } · 401 sin sesión · 404 → { error: 'sin_citas' }
 *
 * La carta es efímera: el texto solo viaja en el body de esta llamada. Nunca se guarda, se
 * cachea ni se loguea en el cliente. El `metodo` (ia / respaldo / palabras clave) se descarta
 * acá mismo: la respuesta no lo muestra nunca.
 */

import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js';
import { supabase, type SupabaseClientLike } from '@/lib/supabase';

export const MIN_CARACTERES = 3;
export const MAX_CARACTERES = 1000;
/** El contador aparece desde el 80 % del máximo (doc 03 §1.2). */
export const UMBRAL_CONTADOR = Math.round(MAX_CARACTERES * 0.8);

export interface CitaRespuesta {
  id: string;
  texto: string;
  idioma: string;
  libro_titulo: string | null;
  personaje_nombre: string | null;
  favorita: boolean;
  origen: string;
}

export type ResultadoCarta =
  | { ok: true; cita: CitaRespuesta }
  | { ok: false; motivo: 'sin_citas' | 'texto_invalido' | 'sin_conexion' | 'error' };

export type MotivoFallo = Extract<ResultadoCarta, { ok: false }>['motivo'];

/** 3–1000 caracteres después de recortar espacios. */
export function textoValido(texto: string): boolean {
  const n = texto.trim().length;
  return n >= MIN_CARACTERES && n <= MAX_CARACTERES;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === 'string';

function aCita(v: unknown): CitaRespuesta | null {
  if (!isRecord(v)) return null;
  const { id, texto, idioma, libro_titulo, personaje_nombre, favorita, origen } = v;
  if (typeof id !== 'string' || typeof texto !== 'string' || !texto) return null;
  if (!strOrNull(libro_titulo) || !strOrNull(personaje_nombre)) return null;
  return {
    id,
    texto,
    idioma: typeof idioma === 'string' && idioma ? idioma : 'es',
    libro_titulo,
    personaje_nombre,
    favorita: favorita === true,
    origen: typeof origen === 'string' ? origen : 'base',
  };
}

async function leerCuerpo(response: unknown): Promise<Record<string, unknown> | null> {
  if (!(response instanceof Response)) return null;
  try {
    const body: unknown = await response.clone().json();
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

function esErrorDeRed(error: unknown): boolean {
  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) return true;
  if (error instanceof TypeError) return true; // fetch failed
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export interface OpcionesEnvio {
  /** Para cancelar (corte de conexión, tope de 15 s, salir de la pantalla). */
  signal?: AbortSignal;
}

export async function enviarCarta(
  texto: string,
  { signal }: OpcionesEnvio = {},
  client: Pick<SupabaseClientLike, 'functions'> = supabase,
): Promise<ResultadoCarta> {
  const limpio = texto.trim();
  if (!textoValido(limpio)) return { ok: false, motivo: 'texto_invalido' };

  let data: unknown;
  let error: unknown;
  try {
    ({ data, error } = await client.functions.invoke('carta', {
      body: { texto: limpio },
      signal,
    }));
  } catch (e) {
    return { ok: false, motivo: esErrorDeRed(e) ? 'sin_conexion' : 'error' };
  }

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const response: unknown = error.context;
      const status = response instanceof Response ? response.status : 0;
      const body = await leerCuerpo(response);
      if (status === 404 || body?.error === 'sin_citas') return { ok: false, motivo: 'sin_citas' };
      if (status === 400 || body?.error === 'texto_invalido') {
        return { ok: false, motivo: 'texto_invalido' };
      }
      return { ok: false, motivo: 'error' };
    }
    return { ok: false, motivo: esErrorDeRed(error) ? 'sin_conexion' : 'error' };
  }

  const cita = isRecord(data) ? aCita(data.cita) : null;
  return cita ? { ok: true, cita } : { ok: false, motivo: 'error' };
}

/**
 * Favorita desde la respuesta: marca `citas.favorita` (RLS permite la marca también en las
 * citas de la base). Igual que `actualizarMarcas` del cajón, sin arrastrar ese módulo al chunk
 * de la carta.
 */
export async function marcarFavorita(
  id: string,
  favorita: boolean,
  client: Pick<typeof supabase, 'from'> = supabase,
): Promise<void> {
  const { error } = await client.from('citas').update({ favorita }).eq('id', id);
  if (error) throw error;
}
