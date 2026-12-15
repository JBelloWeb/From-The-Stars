/** Estado, validación y conversión del formulario de libro (alta y edición). */

import type { LecturaInicial, LibroInput, SagaElegida } from './api';
import type { PortadaNueva } from './hooks';
import { buscarDuplicado, parsearOrden, validarLectura } from './reglas';
import {
  AUTOR_MAX,
  SAGA_MAX,
  TITULO_MAX,
  type EstadoLibro,
  type Formato,
  type LibroDetalle,
  type LibroEstante,
  type PrecisionFecha,
} from './tipos';

export interface LibroFormState {
  titulo: string;
  autor: string;
  saga: SagaElegida;
  orden: string;
  formato: Formato | null;
  estado: EstadoLibro;
  /** Fechas de la lectura inicial (solo en el alta, si el estado es leyendo o terminado). */
  precision: PrecisionFecha;
  inicio: string;
  fin: string;
  portada: PortadaNueva | undefined;
}

export const LIBRO_VACIO: LibroFormState = {
  titulo: '',
  autor: '',
  saga: null,
  orden: '',
  formato: null,
  estado: 'por_leer',
  precision: 'dia',
  inicio: '',
  fin: '',
  portada: undefined,
};

export function estadoDesdeLibro(l: LibroDetalle): LibroFormState {
  return {
    ...LIBRO_VACIO,
    titulo: l.titulo,
    autor: l.autor ?? '',
    saga: l.saga_id ? { id: l.saga_id, nombre: l.saga_nombre ?? '' } : null,
    orden: l.orden_en_saga === null ? '' : String(l.orden_en_saga).replace('.', ','),
    formato: l.formato,
    estado: l.estado,
  };
}

export type CampoLibro = 'titulo' | 'autor' | 'saga' | 'orden' | 'inicio' | 'fin';
export type ErroresLibro = Partial<Record<CampoLibro, string>>;

export interface ValidacionLibro {
  errores: ErroresLibro;
  avisos: { inicio?: string; duplicado?: string };
}

export function validarLibro(
  s: LibroFormState,
  {
    modo,
    estante,
    libroId,
    hoy,
  }: {
    modo: 'crear' | 'editar';
    estante: readonly LibroEstante[];
    libroId?: string;
    hoy?: string;
  },
): ValidacionLibro {
  const errores: ErroresLibro = {};
  const avisos: ValidacionLibro['avisos'] = {};
  const titulo = s.titulo.trim();
  if (!titulo) errores.titulo = 'Falta el título.';
  else if (titulo.length > TITULO_MAX) errores.titulo = `Hasta ${TITULO_MAX} caracteres.`;
  if (s.autor.trim().length > AUTOR_MAX) errores.autor = `Hasta ${AUTOR_MAX} caracteres.`;
  if (s.saga && 'nueva' in s.saga) {
    const n = s.saga.nueva.trim();
    if (!n) errores.saga = 'La saga necesita un nombre.';
    else if (n.length > SAGA_MAX) errores.saga = `Hasta ${SAGA_MAX} caracteres.`;
  }

  const orden = parsearOrden(s.orden);
  if (s.saga) {
    if (orden === undefined) errores.orden = 'Usá un número como 1, 2 o 2,5.';
    else if (orden !== null && 'id' in s.saga) {
      const sagaId = s.saga.id;
      const ocupado = estante.find(
        (l) => l.saga_id === sagaId && l.orden_en_saga === orden && l.id !== libroId,
      );
      if (ocupado)
        errores.orden = `El ${s.orden.trim()} ya es «${ocupado.titulo}». Elegí otro número o reordená la saga.`;
    }
  }

  if (modo === 'crear') {
    if (s.estado !== 'por_leer') {
      const v = validarLectura(
        {
          precision: s.precision,
          inicio: s.inicio,
          fin: s.estado === 'terminado' ? s.fin : '',
          estado: s.estado === 'leyendo' ? 'en_curso' : 'terminada',
          reflexion: '',
        },
        hoy,
      );
      if (v.errores.inicio) errores.inicio = v.errores.inicio;
      if (v.errores.fin) errores.fin = v.errores.fin;
      if (v.avisos.inicio) avisos.inicio = v.avisos.inicio;
    }
    if (buscarDuplicado(estante, s.titulo, s.autor, libroId))
      avisos.duplicado = 'Ya está en tu estantería. Si es otra edición, guardalo igual.';
  }
  return { errores, avisos };
}

export function aLibroInput(s: LibroFormState): LibroInput {
  return {
    titulo: s.titulo,
    autor: s.autor,
    saga: s.saga && 'nueva' in s.saga ? { nueva: s.saga.nueva.trim() } : s.saga,
    orden: s.saga ? (parsearOrden(s.orden) ?? null) : null,
    formato: s.formato,
  };
}

/** Alta con estado leyendo/terminado: la lectura que se crea junto con el libro. */
export function lecturaInicial(s: LibroFormState, hoy?: string): LecturaInicial | null {
  if (s.estado === 'por_leer') return null;
  const v = validarLectura(
    {
      precision: s.precision,
      inicio: s.inicio,
      fin: s.estado === 'terminado' ? s.fin : '',
      estado: s.estado === 'leyendo' ? 'en_curso' : 'terminada',
      reflexion: '',
    },
    hoy,
  );
  return {
    estado: s.estado === 'leyendo' ? 'en_curso' : 'terminada',
    fecha_inicio: v.fechaInicio,
    fecha_fin: s.estado === 'terminado' ? v.fechaFin : null,
    precision_fecha: s.precision,
  };
}
