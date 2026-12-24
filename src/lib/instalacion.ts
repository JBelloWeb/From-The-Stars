import { useSyncExternalStore } from 'react';

/** Agregar la app a la pantalla de inicio. Se importa en `main.tsx`: el evento llega al cargar. */

interface EventoInstalar extends Event {
  prompt(): Promise<unknown>;
}

/** `lista`: el navegador ofrece su diálogo. `manual`: solo se puede desde su menú. */
export type EstadoInstalacion = 'instalada' | 'lista' | 'manual';
export type Dispositivo = 'ios' | 'android' | 'escritorio';

let evento: EventoInstalar | null = null;
let recienInstalada = false;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((cb) => cb());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // Sin cartel automático: se ofrece en Ajustes.
  evento = e as EventoInstalar;
  recienInstalada = false;
  avisar();
});
window.addEventListener('appinstalled', () => {
  evento = null;
  recienInstalada = true;
  avisar();
});

function estado(): EstadoInstalacion {
  const abiertaComoApp =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (abiertaComoApp || recienInstalada) return 'instalada';
  return evento ? 'lista' : 'manual';
}

export function useInstalacion(): EstadoInstalacion {
  return useSyncExternalStore((cb) => {
    oyentes.add(cb);
    return () => oyentes.delete(cb);
  }, estado);
}

/** Abre el diálogo del navegador. Cada evento sirve una sola vez. */
export async function instalar(): Promise<void> {
  const e = evento;
  evento = null;
  try {
    await e?.prompt();
  } finally {
    avisar();
  }
}

export function dispositivo(
  nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator,
): Dispositivo {
  if (/iPhone|iPad|iPod/.test(nav.userAgent)) return 'ios';
  // El iPad se presenta como Mac, pero es táctil.
  if (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1) return 'ios';
  return /Android/.test(nav.userAgent) ? 'android' : 'escritorio';
}
