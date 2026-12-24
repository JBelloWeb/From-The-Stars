import { QueryClient } from '@tanstack/react-query';
import type {
  PersistedClient,
  Persister,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';

/**
 * Lectura sin conexión: lo ya visto (citas y bitácora) queda guardado en IndexedDB.
 * Solo se guardan consultas. Las mutaciones nunca, y la carta no pasa por acá (es efímera).
 */

const CLAVE = 'cache-consultas';
const VIGENCIA_MS = 30 * 24 * 60 * 60_000;
const ESPERA_MS = 1000;

export function crearQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        networkMode: 'offlineFirst',
        // Si se descartara de la memoria, también se perdería de lo guardado.
        gcTime: Infinity,
      },
      // Sin conexión, guardar falla enseguida con su mensaje en vez de quedar en espera.
      mutations: { networkMode: 'always' },
    },
  });
}

// Dexie se carga aparte para no sumar peso al inicio.
const tabla = async () => (await import('./db-local')).db.meta;

export function crearPersister(): Persister {
  let pendiente: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const guardar = async () => {
    const cliente = pendiente;
    pendiente = null;
    if (!cliente) return;
    try {
      await (await tabla()).put({ key: CLAVE, value: JSON.stringify(cliente) });
    } catch {
      // Sin IndexedDB (modo privado, sin espacio) la app sigue andando con conexión.
    }
  };

  return {
    persistClient(cliente) {
      pendiente = cliente;
      clearTimeout(timer);
      timer = setTimeout(() => void guardar(), ESPERA_MS);
    },
    async restoreClient() {
      try {
        const fila = await (await tabla()).get(CLAVE);
        return fila ? (JSON.parse(fila.value) as PersistedClient) : undefined;
      } catch {
        return undefined;
      }
    },
    async removeClient() {
      pendiente = null;
      clearTimeout(timer);
      try {
        await (await tabla()).delete(CLAVE);
      } catch {
        // Nada que borrar.
      }
    },
  };
}

export function opcionesPersistencia(
  persister: Persister,
): Omit<PersistQueryClientOptions, 'queryClient'> {
  return {
    persister,
    maxAge: VIGENCIA_MS,
    buster: __APP_VERSION__,
    dehydrateOptions: {
      shouldDehydrateMutation: () => false,
      // Se guarda todo lo que tenga datos, aunque el último intento de refrescar haya fallado.
      shouldDehydrateQuery: (q) => q.state.data !== undefined,
    },
  };
}
