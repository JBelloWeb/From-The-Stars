import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useOnline } from '@/lib/useOnline';
import { useToastStore } from '@/stores/toast';
import {
  MAX_CARACTERES,
  enviarCarta,
  marcarFavorita,
  textoValido,
  type CitaRespuesta,
  type ResultadoCarta,
} from './api';

/** Ritual completo de envío (doc 02 §6.2): pliegue, lacre, ascenso y polvo de estrellas. */
export const RITUAL_MS = 2400;
/** La respuesta nunca aparece antes (doc 03 §1.4), tampoco con reduced motion. */
export const MIN_ESPERA_MS = 1500;
/** "Las estrellas tardan esta noche…" */
export const TARDANZA_MS = 8000;
/** Tope del lado del cliente: después de esto, "Las estrellas guardan silencio esta vez." */
export const TOPE_MS = 15000;

export type Fase = 'escribiendo' | 'enviando' | 'respuesta' | 'sin_citas' | 'error';
/** Qué se ve mientras se espera: el ritual, y si el servidor tarda, el cielo leyendo. */
export type Espera = 'ritual' | 'leyendo' | 'tardan';
export type Aviso = 'sin_conexion' | 'texto_invalido' | 'truncado' | null;

interface Vuelo {
  ac: AbortController;
  timers: ReturnType<typeof setTimeout>[];
  resultado: ResultadoCarta | null;
  ritualHecho: boolean;
  quitarEscucha: () => void;
}

/**
 * Máquina de estados de la carta. El texto vive SOLO en el estado de este hook (memoria del
 * componente): no pasa por TanStack Query (las mutaciones guardan sus `variables`), ni por la URL,
 * ni por ningún storage. Se descarta (`''`) en cuanto el servidor confirma el envío; si el envío
 * falla o se corta la conexión, sigue en el papel.
 */
export function useCarta({ reduce }: { reduce: boolean }) {
  const online = useOnline();
  const [texto, setTexto] = useState('');
  const [fase, setFase] = useState<Fase>('escribiendo');
  const [espera, setEspera] = useState<Espera>('ritual');
  const [cita, setCita] = useState<CitaRespuesta | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const vuelo = useRef<Vuelo | null>(null);

  const cancelarVuelo = useCallback(() => {
    const v = vuelo.current;
    if (!v) return;
    v.timers.forEach(clearTimeout);
    v.quitarEscucha();
    v.ac.abort();
    vuelo.current = null;
  }, []);

  // Salir de la pantalla durante la espera cancela todo (la carta es efímera).
  useEffect(() => cancelarVuelo, [cancelarVuelo]);

  const escribir = useCallback((valor: string) => {
    if (valor.length > MAX_CARACTERES) {
      setTexto(valor.slice(0, MAX_CARACTERES));
      setAviso('truncado');
      return;
    }
    setTexto(valor);
    setAviso((a) => (a === 'sin_conexion' ? a : null));
  }, []);

  const aplicar = useCallback((r: ResultadoCarta) => {
    if (r.ok) {
      setCita(r.cita);
      setFase('respuesta');
      return;
    }
    switch (r.motivo) {
      case 'sin_citas':
        setFase('sin_citas');
        return;
      case 'texto_invalido':
      case 'sin_conexion':
        setAviso(r.motivo);
        setFase('escribiendo');
        return;
      case 'error':
        setFase('error');
    }
  }, []);

  const enviar = useCallback(() => {
    // Idempotente: un solo envío aunque se toque dos veces.
    if (vuelo.current || !textoValido(texto)) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const v: Vuelo = {
      ac: new AbortController(),
      timers: [],
      resultado: null,
      ritualHecho: false,
      quitarEscucha: () => {},
    };
    vuelo.current = v;
    setFase('enviando');
    setEspera('ritual');
    setAviso(null);

    const intentarTerminar = () => {
      if (vuelo.current !== v || !v.resultado || !v.ritualHecho) return;
      const r = v.resultado;
      cancelarVuelo();
      aplicar(r);
    };

    v.timers.push(
      setTimeout(
        () => {
          v.ritualHecho = true;
          if (!v.resultado) setEspera('leyendo');
          intentarTerminar();
        },
        reduce ? MIN_ESPERA_MS : RITUAL_MS,
      ),
      setTimeout(() => {
        if (!v.resultado) setEspera('tardan');
      }, TARDANZA_MS),
      setTimeout(() => {
        if (v.resultado) return;
        v.resultado = { ok: false, motivo: 'error' };
        v.ac.abort();
        intentarTerminar();
      }, TOPE_MS),
    );

    // Corte de conexión durante el envío: se cancela y el texto vuelve al papel.
    const alCortarse = () => {
      if (vuelo.current !== v || v.resultado) return;
      cancelarVuelo();
      setAviso('sin_conexion');
      setFase('escribiendo');
    };
    window.addEventListener('offline', alCortarse);
    v.quitarEscucha = () => window.removeEventListener('offline', alCortarse);

    void enviarCarta(texto, { signal: v.ac.signal }).then((r) => {
      if (vuelo.current !== v || v.resultado) return;
      v.resultado = r;
      // El servidor la recibió: la carta se descarta ya, aunque el ritual siga.
      if (r.ok || r.motivo === 'sin_citas') setTexto('');
      intentarTerminar();
    });
  }, [texto, reduce, cancelarVuelo, aplicar]);

  /** Desde la respuesta: un papel en blanco. */
  const escribirOtra = useCallback(() => {
    setTexto('');
    setCita(null);
    setAviso(null);
    setFase('escribiendo');
  }, []);

  /** Desde el error: el texto sigue en memoria, se puede corregir antes de reintentar. */
  const volverAlPapel = useCallback(() => setFase('escribiendo'), []);

  /** Descarta todo lo que quede en memoria (al irse de la pantalla). */
  const descartar = useCallback(() => {
    cancelarVuelo();
    setTexto('');
    setCita(null);
  }, [cancelarVuelo]);

  return {
    texto,
    escribir,
    fase,
    espera,
    cita,
    aviso,
    online,
    sinCielo: !online || aviso === 'sin_conexion',
    puedeEnviar: online && textoValido(texto),
    enviar,
    escribirOtra,
    volverAlPapel,
    descartar,
  };
}

/** ☆ / ★ sobre la cita recibida. Optimista; si falla, vuelve atrás y avisa. */
export function useFavoritaCarta(cita: Pick<CitaRespuesta, 'id' | 'favorita'>) {
  const qc = useQueryClient();
  const [favorita, setFavorita] = useState(cita.favorita);
  const mostrar = useToastStore((s) => s.show);
  const mutation = useMutation({
    mutationFn: (valor: boolean) => marcarFavorita(cita.id, valor),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['citas'] }),
    onError: (_e, valor) => {
      setFavorita(!valor);
      mostrar({ message: 'La estrella no se guardó. Probá de nuevo.', tone: 'error' });
    },
  });

  const alternar = () => {
    if (mutation.isPending) return;
    const valor = !favorita;
    setFavorita(valor);
    mutation.mutate(valor);
  };

  return { favorita, alternar };
}
