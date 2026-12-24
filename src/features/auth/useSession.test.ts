import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { CLAVE_SESION, type supabase } from '@/lib/supabase';
import { useSession } from './useSession';

type Escucha = (evento: string, session: unknown) => void;

function clienteSinRed() {
  const ref: { emitir: Escucha } = { emitir: () => {} };
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: new Error('sin red') }),
      onAuthStateChange: (cb: Escucha) => {
        ref.emitir = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  } as unknown as Pick<typeof supabase, 'auth'>;
  return { client, ref };
}

const guardada = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u' } };

describe('useSession sin conexión', () => {
  beforeEach(() => localStorage.clear());

  it('conserva la sesión guardada aunque el token no se pueda renovar', async () => {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(guardada));
    const { client, ref } = clienteSinRed();
    const { result } = renderHook(() => useSession(client));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => ref.emitir('INITIAL_SESSION', null));
    expect(result.current.session?.user.id).toBe('u');
  });

  it('sin sesión guardada, o al cerrarla, queda afuera', async () => {
    const { client, ref } = clienteSinRed();
    const { result } = renderHook(() => useSession(client));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.session).toBeNull();
    localStorage.setItem(CLAVE_SESION, JSON.stringify(guardada));
    act(() => ref.emitir('SIGNED_OUT', null));
    expect(result.current.session).toBeNull();
  });
});
