import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { CLAVE_SESION, supabase } from '@/lib/supabase';

export interface SessionState {
  session: Session | null;
  loading: boolean;
}

/**
 * Sin conexión y con el token vencido, supabase-js devuelve `null` pero conserva la sesión guardada
 * (solo la borra si el servidor la rechaza o al cerrar sesión). Con ella se entra a leer lo guardado;
 * los datos del servidor siguen protegidos por RLS.
 */
function sesionGuardada(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE_SESION) ?? 'null') as Session | null;
    return s?.refresh_token && s.user ? s : null;
  } catch {
    return null;
  }
}

/** Sesión actual de Supabase, sincronizada con `onAuthStateChange`. */
export function useSession(client: Pick<typeof supabase, 'auth'> = supabase): SessionState {
  const [state, setState] = useState<SessionState>(() => {
    // Sin red no se espera a los reintentos de renovación del token: se entra con lo guardado.
    const session = navigator.onLine ? null : sesionGuardada();
    return { session, loading: !session };
  });

  useEffect(() => {
    let active = true;
    client.auth
      .getSession()
      .then(({ data }) => {
        if (active) setState({ session: data.session ?? sesionGuardada(), loading: false });
      })
      .catch(() => {
        if (active) setState({ session: sesionGuardada(), loading: false });
      });

    const { data } = client.auth.onAuthStateChange((evento, session) => {
      if (!active) return;
      const vigente = evento === 'SIGNED_OUT' ? null : (session ?? sesionGuardada());
      setState({ session: vigente, loading: false });
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  return state;
}
