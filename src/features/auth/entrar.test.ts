import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClientLike } from '@/lib/supabase';
import { entrar, formatearHora, mensajeDeFallo } from './entrar';

function mockClient(
  invokeResult: unknown | (() => Promise<unknown>),
  setSessionError: unknown = null,
) {
  const invoke = vi.fn(
    typeof invokeResult === 'function'
      ? (invokeResult as () => Promise<unknown>)
      : async () => invokeResult,
  );
  const setSession = vi.fn(async () => ({ data: {}, error: setSessionError }));
  const client = { functions: { invoke }, auth: { setSession } } as unknown as SupabaseClientLike;
  return { client, invoke, setSession };
}

const httpError = (status: number, body: unknown) =>
  new FunctionsHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

describe('entrar', () => {
  it('200: abre la sesión con los tokens', async () => {
    const { client, invoke, setSession } = mockClient({
      data: { access_token: 'a', refresh_token: 'r' },
      error: null,
    });
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledWith('entrar', { body: { pin: '123456' } });
    expect(setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
  });

  it('200 sin tokens válidos: desconocido', async () => {
    const { client, setSession } = mockClient({ data: { foo: 1 }, error: null });
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: false, motivo: 'desconocido' });
    expect(setSession).not.toHaveBeenCalled();
  });

  it('falla setSession: desconocido', async () => {
    const { client } = mockClient(
      { data: { access_token: 'a', refresh_token: 'r' }, error: null },
      new Error('x'),
    );
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: false, motivo: 'desconocido' });
  });

  it('401: lee intentos restantes del cuerpo de la Response', async () => {
    const { client, setSession } = mockClient({
      data: null,
      error: httpError(401, { error: 'pin_invalido', intentos_restantes: 3 }),
    });
    await expect(entrar(client, '000000')).resolves.toEqual({
      ok: false,
      motivo: 'pin_invalido',
      intentosRestantes: 3,
    });
    expect(setSession).not.toHaveBeenCalled();
  });

  it('423: bloqueado hasta una fecha', async () => {
    const hasta = '2026-12-11T21:45:00.000Z';
    const { client } = mockClient({
      data: null,
      error: httpError(423, { error: 'bloqueado', hasta }),
    });
    await expect(entrar(client, '000000')).resolves.toEqual({
      ok: false,
      motivo: 'bloqueado',
      hasta: new Date(hasta),
    });
  });

  it('error de red: distingue estar sin internet de no llegar al servidor', async () => {
    const { client } = mockClient({
      data: null,
      error: new FunctionsFetchError(new TypeError('x')),
    });
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: false, motivo: 'sin_respuesta' });
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: false, motivo: 'sin_conexion' });
    onLine.mockRestore();
  });

  it('invoke que lanza TypeError: no se llegó al servidor', async () => {
    const { client } = mockClient(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: false, motivo: 'sin_respuesta' });
  });

  it('500: desconocido', async () => {
    const { client } = mockClient({ data: null, error: httpError(500, { error: 'boom' }) });
    await expect(entrar(client, '123456')).resolves.toEqual({ ok: false, motivo: 'desconocido' });
  });
});

describe('mensajeDeFallo', () => {
  it('pin inválido con N intentos', () => {
    expect(mensajeDeFallo({ ok: false, motivo: 'pin_invalido', intentosRestantes: 3 })).toBe(
      'El sello no reconoce ese PIN. Quedan 3 intentos.',
    );
    expect(mensajeDeFallo({ ok: false, motivo: 'pin_invalido', intentosRestantes: 1 })).toBe(
      'El sello no reconoce ese PIN. Queda 1 intento.',
    );
  });

  it('bloqueado con hora HH:MM', () => {
    const hasta = new Date(2026, 11, 11, 18, 5);
    expect(formatearHora(hasta)).toBe('18:05');
    expect(mensajeDeFallo({ ok: false, motivo: 'bloqueado', hasta })).toBe(
      'El sello no cede. Volvé a intentar a las 18:05.',
    );
  });

  it('sin conexión', () => {
    expect(mensajeDeFallo({ ok: false, motivo: 'sin_conexion' })).toBe(
      'Necesitás conexión para entrar la primera vez.',
    );
  });
});
