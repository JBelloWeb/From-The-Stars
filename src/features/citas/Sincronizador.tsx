import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from '@/stores/toast';
import { alSincronizar, cargarCola, sincronizar, useCola } from './cola';
import { refrescar, useCategorias, useLibros, useSagas, useTodosLosPersonajes } from './hooks';

const REINTENTO_MS = 60_000;

/**
 * Sube lo pendiente al abrir la app, al volver la conexión y al volver a la pantalla, y deja
 * guardado en el dispositivo lo que hace falta para cargar citas sin conexión.
 */
export default function Sincronizador() {
  const qc = useQueryClient();
  const hayPendientes = useCola((s) => s.ops.some((o) => !o.hecha && !o.error));
  useCategorias();
  useLibros();
  useSagas();
  useTodosLosPersonajes();

  useEffect(() => {
    const intentar = () => {
      if (navigator.onLine && document.visibilityState === 'visible') void sincronizar();
    };
    const dejarDeOir = alSincronizar(({ subidas, rechazadas }) => {
      void refrescar(qc);
      if (rechazadas) {
        toast(
          'Hay una cita que no se pudo subir. Abrila en el cajón para ver por qué.',
          'error',
          6000,
        );
      } else if (subidas) {
        toast(subidas === 1 ? 'Se subió 1 cita' : `Se subieron ${subidas} citas`, 'success');
      }
    });
    void cargarCola().then(intentar);
    window.addEventListener('online', intentar);
    document.addEventListener('visibilitychange', intentar);
    return () => {
      dejarDeOir();
      window.removeEventListener('online', intentar);
      document.removeEventListener('visibilitychange', intentar);
    };
  }, [qc]);

  // Hay señal pero el servidor no respondió: se insiste mientras quede algo.
  useEffect(() => {
    if (!hayPendientes) return;
    const t = setInterval(() => {
      if (navigator.onLine) void sincronizar();
    }, REINTENTO_MS);
    return () => clearInterval(t);
  }, [hayPendientes]);

  return null;
}
