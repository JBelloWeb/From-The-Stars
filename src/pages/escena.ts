import horizontal from '@/assets/escena/escena-horizontal.webp';
import vertical from '@/assets/escena/escena-vertical.webp';

/** Rectángulo en % de la ilustración: [izquierda, arriba, ancho, alto]. */
export type Rect = readonly [number, number, number, number];

export type ZonaId = 'carta' | 'citas' | 'bitacora' | 'ajustes';

export interface Zona {
  id: ZonaId;
  to: string;
  /** Nombre accesible y etiqueta que aparece al pasar o enfocar. */
  label: string;
  rect: Rect;
}

export interface Escena {
  src: string;
  ancho: number;
  alto: number;
  zonas: Zona[];
  /** Lugar libre del escritorio donde se apoya el libro que se está leyendo: [izq, arriba, ancho]. */
  libro: readonly [number, number, number];
}

/** Convierte píxeles de la ilustración a %. */
function rect(w: number, h: number, x0: number, y0: number, x1: number, y1: number): Rect {
  const r = (n: number) => Math.round(n * 100) / 100;
  return [r((x0 / w) * 100), r((y0 / h) * 100), r(((x1 - x0) / w) * 100), r(((y1 - y0) / h) * 100)];
}

function zonas(w: number, h: number, px: Record<ZonaId, [number, number, number, number]>): Zona[] {
  const meta: Record<ZonaId, { to: string; label: string }> = {
    carta: { to: '/carta', label: 'Escribir a las estrellas' },
    citas: { to: '/citas', label: 'Citas' },
    bitacora: { to: '/bitacora', label: 'Bitácora' },
    ajustes: { to: '/ajustes', label: 'Ajustes' },
  };
  return (Object.keys(px) as ZonaId[]).map((id) => ({
    id,
    ...meta[id],
    rect: rect(w, h, ...px[id]),
  }));
}

/**
 * Ilustraciones del escritorio (Correcciones §8): una vertical (celular) y una horizontal
 * (pantallas anchas). Las zonas marcan los objetos pintados: carta → escribir, frasco de
 * estrellas → citas, libros → bitácora, vela → ajustes. Coordenadas en píxeles del original.
 */
export const ESCENAS: Record<'vertical' | 'horizontal', Escena> = {
  vertical: {
    src: vertical,
    ancho: 864,
    alto: 1536,
    zonas: zonas(864, 1536, {
      carta: [262, 1195, 700, 1400],
      citas: [705, 1160, 848, 1335],
      bitacora: [580, 960, 864, 1180],
      ajustes: [30, 880, 150, 1128],
    }),
    libro: [7.5, 77, 19],
  },
  horizontal: {
    src: horizontal,
    ancho: 1536,
    alto: 864,
    zonas: zonas(1536, 864, {
      carta: [565, 665, 1030, 815],
      citas: [1035, 600, 1160, 738],
      bitacora: [1240, 505, 1536, 780],
      ajustes: [18, 440, 168, 718],
    }),
    libro: [18.5, 70, 9.5],
  },
};
