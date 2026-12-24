import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js';
import type { SupabaseClientLike } from '@/lib/supabase';

/**
 * Contrato con la Edge Function `entrar` (supabase/functions/entrar):
 *  - 200 → { access_token, refresh_token }
 *  - 401 → { error: 'pin_invalido', intentos_restantes: number }
 *  - 423 → { error: 'bloqueado', hasta: string ISO }
 * El PIN nunca se guarda ni se loguea en el cliente.
 */

export type EntrarResultado =
  | { ok: true }
  | { ok: false; motivo: 'pin_invalido'; intentosRestantes: number | null }
  | { ok: false; motivo: 'bloqueado'; hasta: Date | null }
  | { ok: false; motivo: 'sin_conexion' }
  | { ok: false; motivo: 'sin_respuesta' }
  | { ok: false; motivo: 'desconocido' };

export type EntrarFallo = Exclude<EntrarResultado, { ok: true }>;

interface TokensEntrar {
  access_token: string;
  refresh_token: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isTokens = (v: unknown): v is TokensEntrar =>
  isRecord(v) && typeof v.access_token === 'string' && typeof v.refresh_token === 'string';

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

/** Con internet, no llegar al servidor es otra cosa (caído, bloqueado o dirección no permitida). */
const falloDeRed = (): EntrarFallo => ({
  ok: false,
  motivo: navigator.onLine === false ? 'sin_conexion' : 'sin_respuesta',
});

export async function entrar(client: SupabaseClientLike, pin: string): Promise<EntrarResultado> {
  let data: unknown;
  let error: unknown;
  try {
    ({ data, error } = await client.functions.invoke('entrar', { body: { pin } }));
  } catch (e) {
    return esErrorDeRed(e) ? falloDeRed() : { ok: false, motivo: 'desconocido' };
  }

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const response: unknown = error.context;
      const status = response instanceof Response ? response.status : 0;
      const body = await leerCuerpo(response);

      if (status === 423 || body?.error === 'bloqueado') {
        const hasta = typeof body?.hasta === 'string' ? new Date(body.hasta) : null;
        return {
          ok: false,
          motivo: 'bloqueado',
          hasta: hasta && !Number.isNaN(hasta.getTime()) ? hasta : null,
        };
      }
      if (status === 401 || body?.error === 'pin_invalido') {
        const n = body?.intentos_restantes;
        return {
          ok: false,
          motivo: 'pin_invalido',
          intentosRestantes: typeof n === 'number' && Number.isFinite(n) ? Math.max(0, n) : null,
        };
      }
      return { ok: false, motivo: 'desconocido' };
    }
    return esErrorDeRed(error) ? falloDeRed() : { ok: false, motivo: 'desconocido' };
  }

  if (!isTokens(data)) return { ok: false, motivo: 'desconocido' };

  const { error: sessionError } = await client.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
  if (sessionError) return { ok: false, motivo: 'desconocido' };
  return { ok: true };
}

const formatoHora = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatearHora(fecha: Date): string {
  return formatoHora.format(fecha);
}

/** Mensaje en la voz de la app para cada fallo. */
export function mensajeDeFallo(fallo: EntrarFallo): string {
  switch (fallo.motivo) {
    case 'pin_invalido': {
      const n = fallo.intentosRestantes;
      if (n === null) return 'El sello no reconoce ese PIN.';
      if (n === 1) return 'El sello no reconoce ese PIN. Queda 1 intento.';
      return `El sello no reconoce ese PIN. Quedan ${n} intentos.`;
    }
    case 'bloqueado':
      return fallo.hasta
        ? `El sello no cede. Volvé a intentar a las ${formatearHora(fallo.hasta)}.`
        : 'El sello no cede. Volvé a intentar en un rato.';
    case 'sin_conexion':
      return 'Necesitás conexión para entrar la primera vez.';
    case 'sin_respuesta':
      return 'No se pudo llegar a las estrellas. Revisá que la dirección sea la de siempre y probá de nuevo.';
    case 'desconocido':
      return 'Las estrellas no respondieron esta vez. Probá de nuevo.';
  }
}
