// Edge Function `cambiar-pin` (verify_jwt = true): requiere la sesión de la cuenta interna.
// POST { pin_actual, pin_nuevo } → 200 { ok: true } | 400 { error } | 401 { error, intentos_restantes? }
//                                 | 423 { error: 'bloqueado', hasta }
// Los fallos de pin_actual cuentan en el mismo rate limit que `entrar`. Nunca se loguea el body.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { clienteAdmin, comprobarPin } from '../_shared/acceso.ts';
import { envObligatoria, json, leerJson, preflight } from '../_shared/http.ts';
import { hashearPin, pinValido } from '../_shared/pin.ts';

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json(req, 405, { error: 'metodo_no_permitido' }, { Allow: 'POST, OPTIONS' });

  try {
    // Sesión válida y de la cuenta interna (defensa extra además de verify_jwt).
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    const publico = createClient(
      envObligatoria('SUPABASE_URL'),
      envObligatoria('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data: usuario, error: errUsuario } = await publico.auth.getUser(token);
    const emailInterno = envObligatoria('FTS_INTERNAL_EMAIL').toLowerCase();
    if (errUsuario || !usuario.user || usuario.user.email?.toLowerCase() !== emailInterno) {
      return json(req, 401, { error: 'sin_sesion' });
    }

    const body = await leerJson(req);
    const pinActual = body?.pin_actual;
    const pinNuevo = body?.pin_nuevo;
    if (!pinValido(pinActual) || !pinValido(pinNuevo)) return json(req, 400, { error: 'pin_formato' });
    if (pinActual === pinNuevo) return json(req, 400, { error: 'pin_igual' });

    const admin = clienteAdmin();
    const resultado = await comprobarPin(admin, pinActual);
    if (resultado.tipo === 'bloqueado') return json(req, 423, { error: 'bloqueado', hasta: resultado.hasta });
    if (resultado.tipo === 'invalido') {
      return json(req, 401, { error: 'pin_invalido', intentos_restantes: resultado.intentos_restantes });
    }

    const hash = await hashearPin(pinNuevo);
    const { error } = await admin.from('credencial_pin').upsert({ id: true, hash }, { onConflict: 'id' });
    if (error) throw new Error('No se pudo guardar el PIN nuevo');
    return json(req, 200, { ok: true });
  } catch (e) {
    console.error('cambiar-pin: error interno', e instanceof Error ? e.message : 'desconocido');
    return json(req, 500, { error: 'error_interno' });
  }
});
