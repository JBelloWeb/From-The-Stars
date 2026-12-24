import { dehydrate, MutationObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { crearPersister, crearQueryClient, opcionesPersistencia } from './cacheOffline';

const { filas } = vi.hoisted(() => ({ filas: new Map<string, { key: string; value: string }>() }));
vi.mock('./db-local', () => ({
  db: {
    meta: {
      put: async (f: { key: string; value: string }) => void filas.set(f.key, f),
      get: async (k: string) => filas.get(k),
      delete: async (k: string) => void filas.delete(k),
    },
  },
}));

const persister = crearPersister();
const { dehydrateOptions } = opcionesPersistencia(persister);

describe('caché de lectura sin conexión', () => {
  it('guarda, recupera y borra las consultas', async () => {
    const qc = crearQueryClient();
    qc.setQueryData(['citas', 'detalle', '1'], { texto: 'hola' });
    await persister.persistClient({
      timestamp: 1,
      buster: 'x',
      clientState: dehydrate(qc, dehydrateOptions),
    });
    await vi.waitFor(() => expect(filas.size).toBe(1), { timeout: 3000 });
    const r = await persister.restoreClient();
    expect(r?.clientState.queries[0]?.state.data).toEqual({ texto: 'hola' });
    await persister.removeClient();
    expect(await persister.restoreClient()).toBeUndefined();
  });

  it('conserva los datos si falla el refresco y nunca guarda mutaciones', async () => {
    const qc = crearQueryClient();
    qc.setQueryData(['citas'], ['a']);
    await qc
      .fetchQuery({ queryKey: ['citas'], queryFn: () => Promise.reject(new Error('sin red')) })
      .catch(() => {});
    await new MutationObserver(qc, { mutationFn: () => Promise.reject(new Error('sin red')) })
      .mutate()
      .catch(() => {});
    const estado = dehydrate(qc, dehydrateOptions);
    expect(estado.queries[0]?.state.data).toEqual(['a']);
    expect(estado.mutations).toHaveLength(0);
  });
});
