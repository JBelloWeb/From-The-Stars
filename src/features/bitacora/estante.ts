import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { OrdenEstante, Pestana } from './reglas';

export type Vista = 'estante' | 'filas';
export type Segmento = 'libros' | 'sagas';

interface EstanteState {
  segmento: Segmento;
  pestana: Pestana;
  orden: OrdenEstante;
  vista: Vista;
  q: string;
  set: (c: Partial<Omit<EstanteState, 'set'>>) => void;
}

/**
 * Preferencias de la estantería. La vista y el orden se recuerdan entre visitas (solo preferencias
 * de interfaz, nada del contenido); la búsqueda y la pestaña viven en memoria.
 */
export const useEstanteUi = create<EstanteState>()(
  persist(
    (set) => ({
      segmento: 'libros',
      pestana: 'todos',
      orden: 'ultima_lectura',
      vista: 'estante',
      q: '',
      set: (c) => set(c),
    }),
    {
      name: 'fts-estante',
      partialize: (s) => ({ vista: s.vista, orden: s.orden }),
      // v1: la grilla de portadas pasó a ser la estantería de lomos (Correcciones §11).
      version: 1,
      migrate: (guardado) => {
        const g = (guardado ?? {}) as { vista?: string; orden?: OrdenEstante };
        return { ...g, vista: g.vista === 'filas' ? 'filas' : 'estante' } as EstanteState;
      },
    },
  ),
);
