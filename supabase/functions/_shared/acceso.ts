// Verificación del PIN con rate limit (tabla login_intentos), compartida por entrar y cambiar-pin.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { envObligatoria } from './http.ts';
import { verificarPin } from './pin.ts';

export type ResultadoPin =
  | { tipo: 'ok' }
  | { tipo: 'bloqueado'; hasta: string }
  | { tipo: 'invalido'; intentos_restantes: number };

/** Cliente con service_role: solo para tablas de servidor (credencial_pin, login_intentos). */
export function clienteAdmin(): SupabaseClient {
  return createClient(
    envObligatoria('SUPABASE_URL'),
    envObligatoria('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export async function comprobarPin(admin: SupabaseClient, pin: string): Promise<ResultadoPin> {
  // 1. Bloqueo vigente: se rechaza aunque el PIN sea correcto, sin gastar CPU en el hash.
  const bloqueo = await admin.rpc('login_bloqueado_hasta');
  if (bloqueo.error) throw new Error('No se pudo leer login_intentos');
  if (bloqueo.data) return { tipo: 'bloqueado', hasta: new Date(bloqueo.data as string).toISOString() };

  // 2. Hash guardado.
  const cred = await admin.from('credencial_pin').select('hash').eq('id', true).maybeSingle();
  if (cred.error) throw new Error('No se pudo leer credencial_pin');

  const ok = cred.data ? await verificarPin(pin, cred.data.hash as string) : false;

  if (ok) {
    const r = await admin.rpc('login_registrar_exito');
    if (r.error) throw new Error('No se pudo reiniciar login_intentos');
    return { tipo: 'ok' };
  }

  // 3. Fallo: suma atómica y, si corresponde, bloqueo.
  const fallo = await admin.rpc('login_registrar_fallo').single();
  if (fallo.error || !fallo.data) throw new Error('No se pudo registrar el fallo');
  const { intentos_restantes, bloqueado_hasta } = fallo.data as {
    intentos_restantes: number;
    bloqueado_hasta: string | null;
  };
  if (bloqueado_hasta) return { tipo: 'bloqueado', hasta: new Date(bloqueado_hasta).toISOString() };
  return { tipo: 'invalido', intentos_restantes };
}
