import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import horizontalSerena from '@/assets/escena/escena-horizontal-serena.webp';
import horizontalVitral from '@/assets/escena/escena-horizontal-vitral.webp';
import horizontal from '@/assets/escena/escena-horizontal.webp';
import verticalSerena from '@/assets/escena/escena-vertical-serena.webp';
import verticalVitral from '@/assets/escena/escena-vertical-vitral.webp';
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

export type EstiloEscena = 'velaris' | 'serena' | 'vitral';

export const ESTILOS_ESCENA: readonly { id: EstiloEscena; etiqueta: string }[] = [
  { id: 'velaris', etiqueta: 'Velaris' },
  { id: 'serena', etiqueta: 'Noche serena' },
  { id: 'vitral', etiqueta: 'Vitral' },
];

/**
 * Ilustraciones del escritorio (Correcciones §8): cada estilo tiene una vertical (celular) y una
 * horizontal (pantallas anchas). Las zonas marcan los objetos pintados: carta → escribir, frasco
 * de estrellas → citas, libros → bitácora, vela → ajustes. Coordenadas en píxeles del original.
 * "Velaris" es la escena saturada original; "Noche serena", una variante desaturada y más calma;
 * "Vitral" (Correcciones §20), una ventana gótica de vitral con el paisaje de referencia detrás
 * (compuesta con `design-src/escena/vitral-*-frente.png` + `paisaje-velaris.png`).
 */
export const ESCENAS: Record<EstiloEscena, Record<'vertical' | 'horizontal', Escena>> = {
  velaris: {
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
  },
  serena: {
    vertical: {
      src: verticalSerena,
      ancho: 864,
      alto: 1536,
      zonas: zonas(864, 1536, {
        carta: [278, 1265, 672, 1462],
        citas: [722, 1232, 842, 1382],
        bitacora: [585, 1058, 864, 1282],
        ajustes: [30, 955, 142, 1218],
      }),
      libro: [6.5, 82, 18],
    },
    horizontal: {
      src: horizontalSerena,
      ancho: 1536,
      alto: 864,
      zonas: zonas(1536, 864, {
        carta: [636, 682, 1060, 815],
        citas: [1076, 612, 1190, 754],
        bitacora: [1242, 526, 1536, 728],
        ajustes: [38, 476, 172, 702],
      }),
      libro: [20, 72, 9.5],
    },
  },
  vitral: {
    vertical: {
      src: verticalVitral,
      ancho: 864,
      alto: 1536,
      zonas: zonas(864, 1536, {
        carta: [190, 1262, 655, 1448],
        citas: [698, 1265, 834, 1425],
        bitacora: [550, 1065, 864, 1292],
        ajustes: [18, 970, 130, 1298],
      }),
      libro: [6, 85, 15],
    },
    horizontal: {
      src: horizontalVitral,
      ancho: 1536,
      alto: 864,
      zonas: zonas(1536, 864, {
        carta: [525, 675, 955, 820],
        citas: [980, 620, 1100, 765],
        bitacora: [1160, 580, 1536, 785],
        ajustes: [90, 475, 230, 730],
      }),
      libro: [17.5, 74, 9.5],
    },
  },
};

interface EscenaState {
  estilo: EstiloEscena;
  elegir: (estilo: EstiloEscena) => void;
}

/** Escena elegida en Ajustes (se recuerda en el dispositivo). */
export const useEscena = create<EscenaState>()(
  persist(
    (set) => ({
      estilo: 'velaris',
      elegir: (estilo) => set({ estilo }),
    }),
    { name: 'fts-escena', partialize: (s) => ({ estilo: s.estilo }) },
  ),
);
