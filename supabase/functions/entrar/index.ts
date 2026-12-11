// Edge Function `entrar`: login con PIN (verify_jwt = false).
// POST { pin } → 200 { access_token, refresh_token } | 401 { error: 'pin_invalido', intentos_restantes }
//              | 423 { error: 'bloqueado', hasta } | 400 { error: 'pin_formato' }
// Nunca se loguea el PIN ni el body.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { clienteAdmin, comprobarPin } from '../_shared/acceso.ts';
import { envObligatoria, json, leerJson, preflight } from '../_shared/http.ts';
import { pinValido } from '../_shared/pin.ts';

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json(req, 405, { error: 'metodo_no_permitido' }, { Allow: 'POST, OPTIONS' });

  const body = await leerJson(req);
  const pin = body?.pin;
  if (!pinValido(pin)) return json(req, 400, { error: 'pin_formato' });

  try {
    const resultado = await comprobarPin(clienteAdmin(), pin);
    if (resultado.tipo === 'bloqueado') return json(req, 423, { error: 'bloqueado', hasta: resultado.hasta });
    if (resultado.tipo === 'invalido') {
      return json(req, 401, { error: 'pin_invalido', intentos_restantes: resultado.intentos_restantes });
    }

    // PIN correcto: sesión de la cuenta interna.
    const publico = createClient(
      envObligatoria('SUPABASE_URL'),
      envObligatoria('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await publico.auth.signInWithPassword({
      email: envObligatoria('FTS_INTERNAL_EMAIL'),
      password: envObligatoria('FTS_INTERNAL_PASSWORD'),
    });
    if (error || !data.session) {
      console.error('entrar: no se pudo abrir la sesión de la cuenta interna', error?.status, error?.code);
      return json(req, 500, { error: 'error_interno' });
    }
    return json(req, 200, {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch (e) {
    console.error('entrar: error interno', e instanceof Error ? e.message : 'desconocido');
    return json(req, 500, { error: 'error_interno' });
  }
});
