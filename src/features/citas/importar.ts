/**
 * Parser puro de la importación por texto pegado (docs/03_Funcionalidades.md §2.6 A).
 *
 * Formato tolerante, una cita por bloque separado por una línea en blanco:
 *
 *   "Texto de la cita."
 *   — Personaje, Libro (p. 123)
 *
 * - La firma es la última línea del bloque y empieza con `—`, `–`, `-` o `~`.
 * - Personaje y página son opcionales: `— Libro` o `— Libro (cap. 3)` también valen.
 * - Los bloques sin firma (o con firma sin libro) usan el libro por defecto.
 * - Un bloque de una sola línea que empieza con raya es texto (diálogo: "—No me digas."),
 *   salvo que parezca una firma suelta ("— Feyre, ACOTAR") justo debajo de una cita sin firma:
 *   en ese caso se une a la cita anterior (línea en blanco de más entre cita y firma).
 */

import { PAGINA_MAX, TEXTO_MAX, TEXTO_MIN } from './tipos';

export interface BloqueImportado {
  /** Posición (1-based) en el texto pegado. */
  indice: number;
  texto: string;
  personaje: string | null;
  /** Título del libro de la firma o, si no hay, el libro por defecto. */
  libro: string | null;
  /** true si el libro vino de la firma (no del libro por defecto). */
  libroDeFirma: boolean;
  pagina: string | null;
  /** Índice del bloque anterior con el mismo texto normalizado (duplicado dentro del pegado). */
  duplicadoDe: number | null;
  errores: string[];
}

export interface OpcionesImportacion {
  libroPorDefecto?: string | null;
}

const MARCA_FIRMA = /^[—–~-]/;
/** Firma suelta: marca + espacio + algo (la raya de diálogo va pegada a la palabra). */
const FIRMA_SUELTA = /^[—–~-]\s+\S/;
const COMILLAS_APERTURA = '"“«\'‘„';
const COMILLAS_CIERRE = '"”»\'’“';
const NOMBRES_NARRADOR = new Set(['narrador', 'narradora', 'desde las estrellas']);

const limpiar = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Lo que `unaccent` reemplaza antes de quitar comillas en la DB (medido contra
 * `public.normalizar_texto`). Ojo: « » ‹ › pasan a << >> < > y por eso no se eliminan.
 */
const UNACCENT: Record<string, string> = {
  '«': '<<',
  '»': '>>',
  '‹': '<',
  '›': '>',
  '„': ',,',
  '‚': ',',
  '—': '-',
  '–': '-',
  '‐': '-',
  '‑': '-',
  '‒': '-',
  '―': '-',
  '¿': '?',
  '¡': '!',
  '…': '...',
  '×': '*',
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  ß: 'ss',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  ı: 'i',
  ﬁ: 'fi',
  ﬂ: 'fl',
  '½': ' 1/2',
  '¼': ' 1/4',
  '¾': ' 3/4',
  '©': '(c)',
  '®': '(r)',
};
const UNACCENT_RE = new RegExp(`[${Object.keys(UNACCENT).join('')}]`, 'g');

/**
 * Igual que `public.normalizar_texto` en la DB (unaccent → minúsculas → sin comillas → espacios
 * colapsados). Sirve para detectar duplicados con el mismo hash que `citas.texto_hash`.
 */
export function normalizarTexto(texto: string): string {
  return texto
    .replace(/["'“”‘’«»„‹›]/g, '')
    .replace(UNACCENT_RE, (c) => UNACCENT[c] ?? c)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** sha256 hex del texto normalizado (mismo valor que `citas.texto_hash`). */
export async function hashTexto(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(normalizarTexto(texto));
  const digest = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function quitarComillas(texto: string): string {
  const t = texto.trim();
  if (t.length >= 2 && COMILLAS_APERTURA.includes(t[0]!) && COMILLAS_CIERRE.includes(t.at(-1)!)) {
    return t.slice(1, -1).trim();
  }
  return t;
}

function normalizarPagina(raw: string): string | null {
  const p = limpiar(raw).replace(/^(p\.|pp\.|p|pág\.?|pag\.?|página|pagina)\s*(?=\d)/i, '');
  return p || null;
}

function quitarEnfasis(s: string): string {
  return limpiar(s.trim().replace(/^[*_"“«]+|[*_"”»]+$/g, ''));
}

export interface FirmaParseada {
  personaje: string | null;
  libro: string | null;
  pagina: string | null;
}

/** Parsea una línea de firma (con la marca inicial). */
export function parsearFirma(linea: string): FirmaParseada {
  let resto = linea.trim().replace(MARCA_FIRMA, '').trim();
  let pagina: string | null = null;
  const paren = /\(([^()]*)\)\s*$/.exec(resto);
  if (paren) {
    pagina = normalizarPagina(paren[1] ?? '');
    resto = resto.slice(0, paren.index).trim();
  }
  resto = resto.replace(/[,.;]\s*$/, '');
  const coma = resto.indexOf(',');
  let personaje: string | null = null;
  let libro: string | null;
  if (coma === -1) {
    libro = quitarEnfasis(resto) || null;
  } else {
    personaje = quitarEnfasis(resto.slice(0, coma)) || null;
    libro = quitarEnfasis(resto.slice(coma + 1)) || null;
  }
  if (personaje && NOMBRES_NARRADOR.has(personaje.toLowerCase())) personaje = null;
  return { personaje, libro, pagina };
}

/** Errores de un bloque (se recalculan al editar la vista previa). */
export function validarBloque(
  b: Pick<BloqueImportado, 'texto' | 'libro' | 'pagina' | 'personaje'>,
): string[] {
  const errores: string[] = [];
  const largo = b.texto.trim().length;
  if (largo === 0) errores.push('Falta el texto de la cita.');
  else if (largo < TEXTO_MIN)
    errores.push(`La cita es muy corta (mínimo ${TEXTO_MIN} caracteres).`);
  else if (largo > TEXTO_MAX) errores.push(`La cita supera los ${TEXTO_MAX} caracteres.`);
  if (!b.libro?.trim()) {
    errores.push('Falta el libro: agregá una firma o elegí un libro por defecto.');
  } else if (b.libro.trim().length > 300) {
    errores.push('El título del libro es demasiado largo.');
  }
  if (b.personaje && b.personaje.length > 200)
    errores.push('El nombre del personaje es muy largo.');
  if (b.pagina && b.pagina.length > PAGINA_MAX) {
    errores.push(`La página admite hasta ${PAGINA_MAX} caracteres.`);
  }
  return errores;
}

/** Marca los bloques cuyo texto normalizado ya apareció antes en el mismo pegado. */
export function marcarDuplicados<T extends Pick<BloqueImportado, 'indice' | 'texto'>>(
  bloques: T[],
): (T & { duplicadoDe: number | null })[] {
  const vistos = new Map<string, number>();
  return bloques.map((b) => {
    const clave = normalizarTexto(b.texto);
    const previo = clave ? vistos.get(clave) : undefined;
    if (clave && previo === undefined) vistos.set(clave, b.indice);
    return { ...b, duplicadoDe: previo ?? null };
  });
}

/** Divide el texto pegado en bloques y los interpreta. */
export function parsearImportacion(
  entrada: string,
  { libroPorDefecto = null }: OpcionesImportacion = {},
): BloqueImportado[] {
  const crudos = entrada
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t\u00a0]*\n/)
    .map((b) =>
      b
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    )
    .filter((lineas) => lineas.length > 0);

  // Une firmas sueltas a la cita anterior sin firma.
  const grupos: string[][] = [];
  for (const lineas of crudos) {
    const previo = grupos.at(-1);
    const previoTieneFirma =
      previo !== undefined && previo.length > 1 && MARCA_FIRMA.test(previo.at(-1)!);
    if (
      lineas.length === 1 &&
      FIRMA_SUELTA.test(lineas[0]!) &&
      previo !== undefined &&
      !previoTieneFirma
    ) {
      previo.push(lineas[0]!);
    } else {
      grupos.push([...lineas]);
    }
  }

  const porDefecto = libroPorDefecto?.trim() || null;
  const bloques = grupos.map((lineas, i) => {
    const ultima = lineas.at(-1)!;
    const tieneFirma = lineas.length > 1 && MARCA_FIRMA.test(ultima);
    const firma = tieneFirma ? parsearFirma(ultima) : null;
    const texto = quitarComillas((tieneFirma ? lineas.slice(0, -1) : lineas).join('\n'));
    const libro = firma?.libro ?? porDefecto;
    const base = {
      indice: i + 1,
      texto,
      personaje: firma?.personaje ?? null,
      libro,
      libroDeFirma: Boolean(firma?.libro),
      pagina: firma?.pagina ?? null,
    };
    return { ...base, errores: validarBloque(base) };
  });

  return marcarDuplicados(bloques);
}

/** Busca un libro por título normalizado (sin acentos ni mayúsculas). */
export function buscarLibroPorTitulo<T extends { titulo: string }>(
  titulo: string | null,
  libros: T[],
): T | null {
  if (!titulo) return null;
  const clave = normalizarTexto(titulo);
  return libros.find((l) => normalizarTexto(l.titulo) === clave) ?? null;
}
