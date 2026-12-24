/**
 * Tipos del cajón de citas (Fase 1).
 * `CitaFila` replica la fila que devuelve la RPC `buscar_citas`; mientras `src/types/db.ts`
 * no la incluya, se define acá.
 */

export type OrigenCita = 'usuario' | 'base';
export type OrigenFiltro = OrigenCita | 'todas';
export type OrigenCategoria = 'usuario' | 'ia';

export interface CategoriaDeCita {
  id: string;
  clave: string;
  nombre: string;
  grupo: string;
  /** Quién la asignó: a mano (`usuario`) o en silencio (`ia`). */
  origen: OrigenCategoria;
}

export interface CitaFila {
  id: string;
  texto: string;
  pagina: string | null;
  idioma: string;
  origen: OrigenCita;
  favorita: boolean;
  excluir_de_cartas: boolean;
  pendiente_etiquetado: boolean;
  nota_personal: string | null;
  created_at: string;
  libro_id: string | null;
  libro_titulo: string | null;
  libro_autor: string | null;
  saga_id: string | null;
  saga_nombre: string | null;
  personaje_id: string | null;
  personaje_nombre: string | null;
  categorias: CategoriaDeCita[];
  /** Total de filas que cumplen el filtro (igual en todas las filas de la página). */
  total: number;
  /** Solo en el dispositivo: tiene cambios sin subir (con el motivo, si el servidor los rechazó). */
  pendiente?: { error: string | null };
}

/** Parámetros de la RPC `buscar_citas`. */
export interface BuscarCitasParams {
  p_q: string | null;
  p_categorias: string[] | null;
  p_libro: string | null;
  p_saga: string | null;
  p_personaje: string | null;
  p_origen: OrigenFiltro;
  p_solo_favoritas: boolean;
  p_pendientes: boolean;
  p_limite: number;
  p_offset: number;
}

/** Filtros de la pantalla de archivo (sin paginación). */
export interface FiltrosCitas {
  q: string;
  categorias: string[];
  libroId: string | null;
  sagaId: string | null;
  personajeId: string | null;
  origen: OrigenFiltro;
  soloFavoritas: boolean;
  pendientes: boolean;
}

export const FILTROS_VACIOS: FiltrosCitas = {
  q: '',
  categorias: [],
  libroId: null,
  sagaId: null,
  personajeId: null,
  origen: 'usuario',
  soloFavoritas: false,
  pendientes: false,
};

export interface Categoria {
  id: string;
  clave: string;
  nombre: string;
  grupo: string;
}

export interface GrupoCategorias {
  grupo: string;
  etiqueta: string;
  categorias: Categoria[];
}

export interface Libro {
  id: string;
  titulo: string;
  autor: string | null;
  saga_id: string | null;
  saga_nombre: string | null;
  origen: string;
}

export interface Saga {
  id: string;
  nombre: string;
}

export interface Personaje {
  id: string;
  nombre: string;
  libro_id: string | null;
  saga_id: string | null;
}

/** Datos del formulario de alta / edición. */
export interface CitaInput {
  texto: string;
  libroId: string;
  personajeId: string | null;
  pagina: string;
  idioma: string;
  nota: string;
  /** Ids de categorías elegidas a mano. Vacío = la IA asigna en silencio. */
  categorias: string[];
  favorita: boolean;
  excluirDeCartas: boolean;
}

export const GRUPOS_CATEGORIAS: Record<string, string> = {
  emociones_dificiles: 'Emociones difíciles',
  emociones_luminosas: 'Emociones luminosas',
  vinculos: 'Vínculos',
  movimiento: 'Movimiento',
  mirada_interior: 'Mirada interior',
  tono: 'Tono',
  propias: 'Propias',
};

export const TEXTO_MIN = 3;
export const TEXTO_MAX = 2000;
export const PAGINA_MAX = 20;
export const NOTA_MAX = 2000;
export const IDIOMA_RE = /^[a-z]{2}(-[A-Z]{2})?$/;
