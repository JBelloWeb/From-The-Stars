import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClientLike } from '@/lib/supabase';
import { enviarCarta, textoValido } from './api';

function mockClient(result: unknown | (() => Promise<unknown>)) {
  const invoke = vi.fn(
    typeof result === 'function' ? (result as () => Promise<unknown>) : async () => result,
  );
  const client = { functions: { invoke } } as unknown as Pick<SupabaseClientLike, 'functions'>;
  return { client, invoke };
}

const httpError = (status: number, body: unknown) =>
  new FunctionsHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

const citaServidor = {
  id: 'c1',
  texto: 'Que las estrellas te guarden.',
  idioma: 'es',
  libro_titulo: 'Una corte de rosas y espinas',
  personaje_nombre: 'Rhysand',
  favorita: false,
  origen: 'base',
};

describe('textoValido', () => {
  it('3–1000 caracteres después de recortar', () => {
    expect(textoValido('  ab  ')).toBe(false);
    expect(textoValido('abc')).toBe(true);
    expect(textoValido('a'.repeat(1000))).toBe(true);
    expect(textoValido('a'.repeat(1001))).toBe(false);
    expect(textoValido('🌟🌟')).toBe(true); // 4 unidades UTF-16: se envía (doc 03 §1.11)
  });
});

describe('enviarCarta', () => {
  it('200: devuelve la cita y descarta el método', async () => {
    const { client, invoke } = mockClient({
      data: { cita: citaServidor, metodo: 'respaldo' },
      error: null,
    });
    const r = await enviarCarta('  hoy me siento lejos  ', {}, client);
    expect(r).toEqual({ ok: true, cita: citaServidor });
    expect(JSON.stringify(r)).not.toContain('respaldo');
    expect(invoke).toHaveBeenCalledWith('carta', {
      body: { texto: 'hoy me siento lejos' },
      signal: undefined,
    });
  });

  it('pasa la señal de cancelación', async () => {
    const { client, invoke } = mockClient({ data: { cita: citaServidor }, error: null });
    const ac = new AbortController();
    await enviarCarta('hola', { signal: ac.signal }, client);
    expect((invoke.mock.calls[0] as unknown[])[1]).toMatchObject({ signal: ac.signal });
  });

  it('narrador: personaje null', async () => {
    const { client } = mockClient({
      data: { cita: { ...citaServidor, personaje_nombre: null }, metodo: 'ia' },
      error: null,
    });
    const r = await enviarCarta('hola', {}, client);
    expect(r.ok && r.cita.personaje_nombre).toBeNull();
  });

  it('texto fuera de rango: no llama al servidor', async () => {
    const { client, invoke } = mockClient({ data: null, error: null });
    await expect(enviarCarta(' a ', {}, client)).resolves.toEqual({
      ok: false,
      motivo: 'texto_invalido',
    });
    await expect(enviarCarta('a'.repeat(1001), {}, client)).resolves.toMatchObject({
      motivo: 'texto_invalido',
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('404 sin_citas', async () => {
    const { client } = mockClient({ data: null, error: httpError(404, { error: 'sin_citas' }) });
    await expect(enviarCarta('hola', {}, client)).resolves.toEqual({
      ok: false,
      motivo: 'sin_citas',
    });
  });

  it('400 texto_invalido', async () => {
    const { client } = mockClient({
      data: null,
      error: httpError(400, { error: 'texto_invalido' }),
    });
    await expect(enviarCarta('hola', {}, client)).resolves.toMatchObject({
      motivo: 'texto_invalido',
    });
  });

  it('401 y 500: error', async () => {
    for (const status of [401, 500]) {
      const { client } = mockClient({ data: null, error: httpError(status, { error: 'x' }) });
      await expect(enviarCarta('hola', {}, client)).resolves.toMatchObject({ motivo: 'error' });
    }
  });

  it('falla de red: sin_conexion', async () => {
    const { client } = mockClient({ data: null, error: new FunctionsFetchError(new Error('x')) });
    await expect(enviarCarta('hola', {}, client)).resolves.toMatchObject({
      motivo: 'sin_conexion',
    });
    const lanza = mockClient(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(enviarCarta('hola', {}, lanza.client)).resolves.toMatchObject({
      motivo: 'sin_conexion',
    });
  });

  it('respuesta mal formada: error', async () => {
    const { client } = mockClient({ data: { cita: { id: 1 } }, error: null });
    await expect(enviarCarta('hola', {}, client)).resolves.toMatchObject({ motivo: 'error' });
  });
});
