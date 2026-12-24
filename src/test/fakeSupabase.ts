import { vi } from 'vitest';

/** Una cadena de llamadas sobre `from(tabla)`: `insert`, `eq`, `select`… en orden. */
export interface Llamada {
  tabla: string;
  ops: { metodo: string; args: unknown[] }[];
}

export interface Respuesta {
  data: unknown;
  error: unknown;
  count?: number | null;
}

export const metodo = (l: Llamada) => l.ops[0]?.metodo;
export const args = (l: Llamada, m: string) => l.ops.find((o) => o.metodo === m)?.args;

/**
 * Cliente de Supabase falso: el query builder es un Proxy encadenable y "thenable" que resuelve
 * con lo que devuelva `resolver` para la cadena completa. Registra cada llamada.
 */
export function fakeSupabase(
  resolver: (llamada: Llamada) => Respuesta = () => ({ data: null, error: null }),
) {
  const llamadas: Llamada[] = [];
  const invoke = vi.fn<(fn: string, opts?: unknown) => Promise<{ data: unknown; error: unknown }>>(
    async () => ({ data: { procesadas: 1 }, error: null }),
  );
  const rpc = vi.fn<(fn: string, args?: unknown) => Promise<Respuesta>>(async () => ({
    data: [],
    error: null,
  }));

  const from = (tabla: string) => {
    const llamada: Llamada = { tabla, ops: [] };
    llamadas.push(llamada);
    const builder: unknown = new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === 'then') {
            return (ok: (r: Respuesta) => unknown, ko: (e: unknown) => unknown) =>
              Promise.resolve()
                .then(() => resolver(llamada))
                .then(ok, ko);
          }
          return (...a: unknown[]) => {
            llamada.ops.push({ metodo: String(prop), args: a });
            return builder;
          };
        },
      },
    );
    return builder;
  };

  const auth = { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) };
  const client = { from, rpc, functions: { invoke }, auth };
  return { client, llamadas, invoke, rpc };
}
