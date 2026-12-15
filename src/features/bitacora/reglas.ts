/**
 * Reglas de la bitácora (docs/03_Funcionalidades.md §3.3 y §3.6), puras y testeables.
 * El servidor recalcula el estado del libro con la misma regla (`estado_libro_derivado`).
 */

import { normalizarTexto } from '@/features/citas/importar';
import type {
  EstadoLectura,
  EstadoLibro,
  EstadoSaga,
  Lectura,
  LibroEstante,
  PrecisionFecha,
} from './tipos';

// ───────────────────────────── estado y lecturas ─────────────────────────────

type LecturaMin = Pick<Lectura, 'estado'>;

/** Sin lecturas → por leer; alguna en curso → leyendo; alguna terminada → terminado. */
export function estadoDerivado(lecturas: readonly LecturaMin[]): EstadoLibro {
  if (lecturas.some((l) => l.estado === 'en_curso')) return 'leyendo';
  if (lecturas.some((l) => l.estado === 'terminada')) return 'terminado';
  return 'por_leer';
}

export function vecesLeido(lecturas: readonly LecturaMin[]): number {
  return lecturas.filter((l) => l.estado === 'terminada').length;
}

export type AccionPrincipal =
  | { tipo: 'empezar'; etiqueta: 'Empezar a leer' }
  | { tipo: 'terminar'; etiqueta: 'Lo terminé' }
  | { tipo: 'releer'; etiqueta: 'Releer' };

/** Botón principal de la ficha según el estado (§3.3). */
export function accionPrincipal(
  estado: EstadoLibro,
  lecturas: readonly LecturaMin[],
): AccionPrincipal {
  if (lecturas.some((l) => l.estado === 'en_curso') || estado === 'leyendo')
    return { tipo: 'terminar', etiqueta: 'Lo terminé' };
  if (estado === 'terminado' || vecesLeido(lecturas) > 0)
    return { tipo: 'releer', etiqueta: 'Releer' };
  return { tipo: 'empezar', etiqueta: 'Empezar a leer' };
}

/** Lecturas en orden cronológico de carga (número 1, 2, 3…). */
export function ordenarLecturas<T extends Pick<Lectura, 'numero'>>(lecturas: readonly T[]): T[] {
  return [...lecturas].sort((a, b) => a.numero - b.numero);
}

/** "1.ª", "2.ª"… (lectura). */
export function ordinal(n: number): string {
  return `${n}.ª`;
}

// ───────────────────────────── puntuación ─────────────────────────────

export const PUNTUACION_MIN = 1;
export const PUNTUACION_MAX = 5;

/** 1,0 a 5,0 en pasos de 0,5. */
export function esPuntuacionValida(n: number): boolean {
  return (
    Number.isFinite(n) && n >= PUNTUACION_MIN && n <= PUNTUACION_MAX && Number.isInteger(n * 2)
  );
}

/** Solo se puntúa lo leído: estado terminado o al menos una lectura terminada. */
export function puedePuntuar(estado: EstadoLibro, veces: number): boolean {
  return estado === 'terminado' || veces > 0;
}

/** Valor al tocar la estrella `indice` (1–5): mitad izquierda = media estrella. */
export function valorDesdeToque(indice: number, mitadIzquierda: boolean): number {
  return mitadIzquierda ? indice - 0.5 : indice;
}

/**
 * Paso con teclado. `null` = sin puntuar; bajar de 1 vuelve a sin puntuar (no existe el 0).
 */
export function pasoPuntuacion(actual: number | null, delta: number): number | null {
  if (actual === null) return delta > 0 ? PUNTUACION_MIN : null;
  const siguiente = actual + delta;
  if (siguiente < PUNTUACION_MIN) return null;
  return Math.min(PUNTUACION_MAX, siguiente);
}

/** "3,5" · "4". */
export function formatearPuntuacion(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}

/** Texto accesible: "3,5 de 5" · "Sin puntuar". */
export function textoPuntuacion(valor: number | null): string {
  return valor === null ? 'Sin puntuar' : `${formatearPuntuacion(valor)} de 5`;
}

/** Para cada estrella (1–5): llena, media o vacía. */
export function estrellas(valor: number | null): ('llena' | 'media' | 'vacia')[] {
  return [1, 2, 3, 4, 5].map((i) => {
    if (valor === null) return 'vacia';
    if (valor >= i) return 'llena';
    if (valor >= i - 0.5) return 'media';
    return 'vacia';
  });
}

// ───────────────────────────── fechas ─────────────────────────────
// En la DB la fecha es un `date` completo más la precisión: solo año → AAAA-01-01; mes → AAAA-MM-01.
// En el formulario se edita como texto según la precisión: AAAA-MM-DD, AAAA-MM o AAAA.

const PATRON: Record<PrecisionFecha, RegExp> = {
  dia: /^(\d{4})-(\d{2})-(\d{2})$/,
  mes: /^(\d{4})-(\d{2})$/,
  anio: /^(\d{4})$/,
};

/** Convierte el valor del campo (según la precisión) a `date` de la DB. `undefined` = inválido. */
export function aFechaDb(valor: string, precision: PrecisionFecha): string | null | undefined {
  const v = valor.trim();
  if (!v) return null;
  const m = PATRON[precision].exec(v);
  if (!m) return undefined;
  const anio = Number(m[1]);
  const mes = m[2] ? Number(m[2]) : 1;
  const dia = m[3] ? Number(m[3]) : 1;
  if (anio < 1000 || mes < 1 || mes > 12) return undefined;
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return undefined;
  return `${m[1]}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Inverso de `aFechaDb`: valor para el campo según la precisión. */
export function desdeFechaDb(fecha: string | null, precision: PrecisionFecha): string {
  if (!fecha) return '';
  if (precision === 'anio') return fecha.slice(0, 4);
  if (precision === 'mes') return fecha.slice(0, 7);
  return fecha.slice(0, 10);
}

/** Pasa el valor de una precisión a otra sin perder lo que ya se escribió. */
export function convertirPrecision(valor: string, de: PrecisionFecha, a: PrecisionFecha): string {
  const db = aFechaDb(valor, de);
  return db ? desdeFechaDb(db, a) : '';
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "12 abr 2026" · "abr 2026" · "2026". `conAnio: false` omite el año (para rangos). */
export function formatearFecha(fecha: string, precision: PrecisionFecha, conAnio = true): string {
  const [a, m, d] = fecha.slice(0, 10).split('-');
  const mes = MESES[Number(m) - 1] ?? '';
  if (precision === 'anio') return a ?? '';
  const sinAnio = precision === 'mes' ? mes : `${Number(d)} ${mes}`;
  return conAnio ? `${sinAnio} ${a}` : sinAnio;
}

/** Período de una lectura para la línea de tiempo. */
export function formatearPeriodo(
  l: Pick<Lectura, 'fecha_inicio' | 'fecha_fin' | 'precision_fecha' | 'estado'>,
): string {
  const p = l.precision_fecha;
  const { fecha_inicio: ini, fecha_fin: fin } = l;
  if (l.estado === 'en_curso') return ini ? `${formatearFecha(ini, p)} – en curso` : 'En curso';
  if (ini && fin) {
    if (p === 'anio' && ini.slice(0, 4) === fin.slice(0, 4)) return formatearFecha(fin, p);
    if (p === 'mes' && ini.slice(0, 7) === fin.slice(0, 7)) return formatearFecha(fin, p);
    if (p === 'dia' && ini === fin) return formatearFecha(fin, p);
    const mismoAnio = ini.slice(0, 4) === fin.slice(0, 4) && p !== 'anio';
    return `${formatearFecha(ini, p, !mismoAnio)} – ${formatearFecha(fin, p)}`;
  }
  if (fin) return `Terminado ${p === 'dia' ? 'el' : 'en'} ${formatearFecha(fin, p)}`;
  if (ini) return `Desde ${formatearFecha(ini, p)}`;
  return 'Sin fechas';
}

/** "mar–abr 2026" (fila de la estantería): período corto de la última lectura. */
export function periodoCorto(inicio: string | null, fin: string | null): string | null {
  const f = fin ?? inicio;
  if (!f) return null;
  if (!inicio || !fin || inicio.slice(0, 7) === fin.slice(0, 7)) return formatearFecha(f, 'mes');
  if (inicio.slice(0, 4) === fin.slice(0, 4))
    return `${formatearFecha(inicio, 'mes', false)}–${formatearFecha(fin, 'mes')}`;
  return `${formatearFecha(inicio, 'mes')}–${formatearFecha(fin, 'mes')}`;
}

/** Hoy en la zona del dispositivo, como `date` (AAAA-MM-DD). */
export function hoyIso(ahora: Date = new Date()): string {
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface LecturaForm {
  precision: PrecisionFecha;
  inicio: string;
  fin: string;
  estado: EstadoLectura;
  reflexion: string;
}

export interface ValidacionLectura {
  errores: { inicio?: string; fin?: string; reflexion?: string };
  avisos: { inicio?: string };
  fechaInicio: string | null;
  fechaFin: string | null;
}

const FORMATO_ESPERADO: Record<PrecisionFecha, string> = {
  dia: 'Usá una fecha válida.',
  mes: 'Usá el formato AAAA-MM.',
  anio: 'Usá un año de cuatro cifras.',
};

/** §3.6: fin ≥ inicio; fin nunca futura; inicio futura se permite con aviso. */
export function validarLectura(f: LecturaForm, hoy: string = hoyIso()): ValidacionLectura {
  const r: ValidacionLectura = { errores: {}, avisos: {}, fechaInicio: null, fechaFin: null };
  const ini = aFechaDb(f.inicio, f.precision);
  const fin = aFechaDb(f.fin, f.precision);
  if (ini === undefined) r.errores.inicio = FORMATO_ESPERADO[f.precision];
  else r.fechaInicio = ini;
  if (fin === undefined) r.errores.fin = FORMATO_ESPERADO[f.precision];
  else r.fechaFin = fin;

  if (f.estado === 'en_curso' && r.fechaFin)
    r.errores.fin = 'Una lectura en curso todavía no tiene fecha de fin.';
  if (r.fechaFin && r.fechaFin > hoy) r.errores.fin ??= 'La fecha de fin no puede ser futura.';
  if (r.fechaInicio && r.fechaFin && r.fechaFin < r.fechaInicio)
    r.errores.fin ??= 'Termina antes de empezar: revisá las fechas.';
  if (r.fechaInicio && r.fechaInicio > hoy && !r.errores.inicio)
    r.avisos.inicio = 'Es una fecha futura: queda como lectura planificada.';
  return r;
}

// ───────────────────────────── sagas ─────────────────────────────

export function estadoSaga(s: {
  libros: number;
  terminados: number;
  leyendo: number;
  total_libros: number | null;
}): EstadoSaga {
  const total = s.total_libros ?? s.libros;
  if (total > 0 && s.terminados >= total) return 'completa';
  if (s.terminados > 0 || s.leyendo > 0) return 'en_curso';
  return 'sin_empezar';
}

/** "3 de 5 leídos" y fracción para la barra (0–1). */
export function progresoSaga(s: {
  libros: number;
  terminados: number;
  total_libros: number | null;
}): {
  texto: string;
  fraccion: number;
} {
  const total = Math.max(s.total_libros ?? s.libros, s.terminados);
  const texto = total === 0 ? 'Sin libros todavía' : `${s.terminados} de ${total} leídos`;
  return { texto, fraccion: total === 0 ? 0 : s.terminados / total };
}

/** "#2" · "#2,5". */
export function formatearOrden(n: number | null): string | null {
  if (n === null) return null;
  return `#${Number.isInteger(n) ? n : String(n).replace('.', ',')}`;
}

/** 1 · 2 · 2,5: el orden admite un decimal (novelas cortas). `undefined` = inválido. */
export function parsearOrden(valor: string): number | null | undefined {
  const v = valor.trim().replace(',', '.');
  if (!v) return null;
  if (!/^\d{1,3}(\.\d)?$/.test(v)) return undefined;
  const n = Number(v);
  return n > 0 ? n : undefined;
}

/**
 * Reordenar una saga sin perder los números "especiales" (2,5): se reparten los mismos valores
 * de orden, de menor a mayor, en el nuevo orden. Los libros que no tenían número reciben los
 * enteros siguientes.
 */
export function reasignarOrden(
  nuevoOrden: readonly { id: string; orden_en_saga: number | null }[],
): { id: string; orden: number }[] {
  const valores = nuevoOrden
    .map((l) => l.orden_en_saga)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);
  let siguiente = Math.floor(valores[valores.length - 1] ?? 0) + 1;
  return nuevoOrden.map((l, i) => {
    const orden = valores[i] ?? siguiente++;
    return { id: l.id, orden };
  });
}

/** Libros de la saga en su orden; los que no tienen número van al final, por título. */
export function librosDeSaga(estante: readonly LibroEstante[], sagaId: string): LibroEstante[] {
  return estante
    .filter((l) => l.saga_id === sagaId)
    .sort(
      (a, b) =>
        (a.orden_en_saga ?? Number.POSITIVE_INFINITY) -
          (b.orden_en_saga ?? Number.POSITIVE_INFINITY) || a.titulo.localeCompare(b.titulo, 'es'),
    );
}

// ───────────────────────────── lomo (portada generada) ─────────────────────────────

export const TONOS_LOMO = 6;

/** Tono de cuero estable para un título (0 … TONOS_LOMO-1). */
export function tonoLomo(titulo: string): number {
  let h = 2166136261;
  for (const c of normalizarTexto(titulo)) {
    h ^= c.codePointAt(0)!;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % TONOS_LOMO;
}

// ───────────────────────────── estantería ─────────────────────────────

export type Pestana = 'leyendo' | 'por_leer' | 'terminados' | 'releidos' | 'todos';
export type OrdenEstante = 'ultima_lectura' | 'titulo' | 'puntuacion' | 'alta';

// "Todos" primero: es la pestaña por defecto y no debe quedar cortada al final del carrusel.
export const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'leyendo', etiqueta: 'Leyendo' },
  { id: 'por_leer', etiqueta: 'Por leer' },
  { id: 'terminados', etiqueta: 'Terminados' },
  { id: 'releidos', etiqueta: 'Releídos' },
];

export const ORDENES: { id: OrdenEstante; etiqueta: string }[] = [
  { id: 'ultima_lectura', etiqueta: 'Última lectura' },
  { id: 'titulo', etiqueta: 'Título' },
  { id: 'puntuacion', etiqueta: 'Puntuación' },
  { id: 'alta', etiqueta: 'Fecha de alta' },
];

function cumplePestana(l: LibroEstante, p: Pestana): boolean {
  switch (p) {
    case 'leyendo':
      return l.estado === 'leyendo';
    case 'por_leer':
      return l.estado === 'por_leer';
    case 'terminados':
      return l.estado === 'terminado';
    case 'releidos':
      return l.veces_leido >= 2;
    case 'todos':
      return true;
  }
}

const comparar = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });

/** Filtra por pestaña y búsqueda (título, autor o saga, sin tildes) y ordena. */
export function filtrarEstante(
  libros: readonly LibroEstante[],
  { pestana, q, orden }: { pestana: Pestana; q: string; orden: OrdenEstante },
): LibroEstante[] {
  const t = normalizarTexto(q);
  const filtrados = libros.filter(
    (l) =>
      cumplePestana(l, pestana) &&
      (!t || normalizarTexto(`${l.titulo} ${l.autor ?? ''} ${l.saga_nombre ?? ''}`).includes(t)),
  );
  const porTitulo = (a: LibroEstante, b: LibroEstante) => comparar(a.titulo, b.titulo);
  return filtrados.sort((a, b) => {
    switch (orden) {
      case 'titulo':
        return porTitulo(a, b);
      case 'puntuacion':
        return (b.puntuacion ?? 0) - (a.puntuacion ?? 0) || porTitulo(a, b);
      case 'alta':
        return comparar(b.created_at, a.created_at);
      case 'ultima_lectura': {
        // En curso primero (lo que se está leyendo es lo más reciente), después por fecha.
        const fa = a.estado === 'leyendo' ? '9999' : (a.ultima_lectura ?? '');
        const fb = b.estado === 'leyendo' ? '9999' : (b.ultima_lectura ?? '');
        return comparar(fb, fa) || comparar(b.updated_at, a.updated_at);
      }
    }
  });
}

/** §3.6: mismo título y autor (sin tildes ni mayúsculas) ya en la estantería. */
export function buscarDuplicado(
  libros: readonly Pick<LibroEstante, 'id' | 'titulo' | 'autor'>[],
  titulo: string,
  autor: string,
  exceptoId?: string,
): Pick<LibroEstante, 'id' | 'titulo' | 'autor'> | null {
  const t = normalizarTexto(titulo);
  const a = normalizarTexto(autor);
  if (!t) return null;
  return (
    libros.find(
      (l) =>
        l.id !== exceptoId &&
        normalizarTexto(l.titulo) === t &&
        normalizarTexto(l.autor ?? '') === a,
    ) ?? null
  );
}
