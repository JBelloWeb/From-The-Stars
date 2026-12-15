/**
 * Tipos de la bitácora (Fase 3). Sin estado "abandonado": un libro está por leer, leyendo o
 * terminado (decisión del usuario, dic 2026).
 */

export type EstadoLibro = 'por_leer' | 'leyendo' | 'terminado';
export type EstadoLectura = 'en_curso' | 'terminada';
export type PrecisionFecha = 'dia' | 'mes' | 'anio';
export type Formato = 'papel' | 'ebook' | 'audio';
export type EstadoSaga = 'sin_empezar' | 'en_curso' | 'completa';

export const ETIQUETA_ESTADO: Record<EstadoLibro, string> = {
  por_leer: 'Por leer',
  leyendo: 'Leyendo',
  terminado: 'Terminado',
};

export const ETIQUETA_FORMATO: Record<Formato, string> = {
  papel: 'Papel',
  ebook: 'E-book',
  audio: 'Audiolibro',
};

/** Fila de la estantería (RPC `listar_bitacora`), con la portada ya resuelta. */
export interface LibroEstante {
  id: string;
  titulo: string;
  autor: string | null;
  saga_id: string | null;
  saga_nombre: string | null;
  orden_en_saga: number | null;
  portada_url: string | null;
  /** URL lista para `<img>` (firmada si la portada está en Storage). */
  portada_src: string | null;
  estado: EstadoLibro;
  puntuacion: number | null;
  formato: Formato | null;
  created_at: string;
  updated_at: string;
  veces_leido: number;
  ultima_lectura: string | null;
  inicio_en_curso: string | null;
  primera_lectura: string | null;
  citas: number;
}

export interface Lectura {
  id: string;
  libro_id: string;
  numero: number;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  precision_fecha: PrecisionFecha;
  estado: EstadoLectura;
  reflexion: string | null;
}

export interface LibroDetalle {
  id: string;
  titulo: string;
  autor: string | null;
  saga_id: string | null;
  saga_nombre: string | null;
  orden_en_saga: number | null;
  portada_url: string | null;
  portada_src: string | null;
  estado: EstadoLibro;
  puntuacion: number | null;
  reflexion_general: string | null;
  formato: Formato | null;
  idioma: string;
  lecturas: Lectura[];
}

export interface SagaDetalle {
  id: string;
  nombre: string;
  autor: string | null;
  total_libros: number | null;
  puntuacion: number | null;
  reflexion: string | null;
}

export interface SagaResumen extends SagaDetalle {
  libros: number;
  terminados: number;
  leyendo: number;
}

export const TITULO_MAX = 300;
export const AUTOR_MAX = 200;
export const SAGA_MAX = 300;
export const REFLEXION_MAX = 10000;
