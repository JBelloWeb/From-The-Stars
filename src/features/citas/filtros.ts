import { create } from 'zustand';
import { FILTROS_VACIOS, type FiltrosCitas } from './tipos';

interface FiltrosState {
  filtros: FiltrosCitas;
  /** Título del libro filtrado (para el chip). */
  libroTitulo: string | null;
  set: (cambios: Partial<FiltrosCitas>) => void;
  setLibro: (libro: { id: string; titulo: string } | null) => void;
  limpiar: () => void;
}

/** Filtros del archivo: viven en memoria para que volver del detalle conserve la búsqueda. */
export const useFiltrosCitas = create<FiltrosState>((set) => ({
  filtros: FILTROS_VACIOS,
  libroTitulo: null,
  set: (cambios) => set((s) => ({ filtros: { ...s.filtros, ...cambios } })),
  setLibro: (libro) =>
    set((s) => ({
      filtros: { ...s.filtros, libroId: libro?.id ?? null },
      libroTitulo: libro?.titulo ?? null,
    })),
  limpiar: () =>
    set((s) => ({
      filtros: { ...FILTROS_VACIOS, origen: s.filtros.origen },
      libroTitulo: null,
    })),
}));

export function hayFiltros(f: FiltrosCitas): boolean {
  return Boolean(
    f.q.trim() ||
    f.categorias.length ||
    f.libroId ||
    f.sagaId ||
    f.personajeId ||
    f.soloFavoritas ||
    f.pendientes,
  );
}
