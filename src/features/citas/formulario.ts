import type { PersonajeElegido } from './components/PersonajeCombobox';
import {
  IDIOMA_RE,
  NOTA_MAX,
  PAGINA_MAX,
  TEXTO_MAX,
  TEXTO_MIN,
  type CitaFila,
  type CitaInput,
  type Libro,
} from './tipos';

/** Estado, validación y conversión del formulario de alta / edición de citas. */

export interface CitaFormState {
  texto: string;
  libro: Libro | null;
  personaje: PersonajeElegido | null;
  pagina: string;
  idioma: string;
  nota: string;
  categorias: string[];
  favorita: boolean;
  excluirDeCartas: boolean;
}

export const FORM_VACIO: CitaFormState = {
  texto: '',
  libro: null,
  personaje: null,
  pagina: '',
  idioma: 'es',
  nota: '',
  categorias: [],
  favorita: false,
  excluirDeCartas: false,
};

export type CampoCita = 'texto' | 'libro' | 'pagina' | 'idioma' | 'nota';
export type ErroresCita = Partial<Record<CampoCita, string>>;

export function validarCita(s: CitaFormState): ErroresCita {
  const e: ErroresCita = {};
  const largo = s.texto.trim().length;
  if (largo === 0) e.texto = 'Falta la cita.';
  else if (largo < TEXTO_MIN) e.texto = `La cita necesita al menos ${TEXTO_MIN} caracteres.`;
  else if (largo > TEXTO_MAX) e.texto = `La cita admite hasta ${TEXTO_MAX} caracteres.`;
  if (!s.libro) e.libro = 'Elegí o creá el libro.';
  if (s.pagina.trim().length > PAGINA_MAX) e.pagina = `Hasta ${PAGINA_MAX} caracteres.`;
  if (!IDIOMA_RE.test(s.idioma.trim())) e.idioma = 'Usá un código como es, en o pt-BR.';
  if (s.nota.length > NOTA_MAX) e.nota = `Hasta ${NOTA_MAX} caracteres.`;
  return e;
}

export function aInput(s: CitaFormState): CitaInput {
  return {
    texto: s.texto,
    libroId: s.libro!.id,
    personajeId: s.personaje?.id ?? null,
    pagina: s.pagina,
    idioma: s.idioma.trim(),
    nota: s.nota,
    categorias: s.categorias,
    favorita: s.favorita,
    excluirDeCartas: s.excluirDeCartas,
  };
}

export function estadoDesdeCita(c: CitaFila): CitaFormState {
  return {
    texto: c.texto,
    libro: c.libro_id
      ? {
          id: c.libro_id,
          titulo: c.libro_titulo ?? '',
          autor: c.libro_autor,
          saga_id: c.saga_id,
          saga_nombre: c.saga_nombre,
          origen: 'usuario',
        }
      : null,
    personaje:
      c.personaje_id && c.personaje_nombre
        ? { id: c.personaje_id, nombre: c.personaje_nombre }
        : null,
    pagina: c.pagina ?? '',
    idioma: c.idioma,
    nota: c.nota_personal ?? '',
    categorias: c.categorias.map((k) => k.id),
    favorita: c.favorita,
    excluirDeCartas: c.excluir_de_cartas,
  };
}
