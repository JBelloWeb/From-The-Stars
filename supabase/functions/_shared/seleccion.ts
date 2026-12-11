// Selección de candidatas para responder una carta (docs/03_Funcionalidades.md §1.6–1.8).
// Módulo puro (sin Deno ni npm): testeable con `node --test`. El RNG se inyecta para los tests.
//
// Reglas:
// - Nunca la cita de la respuesta inmediatamente anterior.
// - Excluir las mostradas en las últimas 30 respuestas o en los últimos 14 días (lo que excluya más).
// - Las citas con `excluir_de_cartas` ya no llegan al pool (las filtra la RPC `carta_contexto`).
// - Relajación si quedan < 5: (a) ventana de 10 respuestas; (b) + categorías afines; (c) cualquier
//   cita no mostrada en las últimas 10. Si aun así no queda ninguna, cualquiera menos la anterior.
// - Prioridad (§1.7): < 30 propias en total → mezcla sin preferencia; ≥ 30 → propias primero y la
//   base solo completa si hay < 10 candidatas propias.
// - Hasta 40 candidatas, en orden aleatorio.

export const MAX_CANDIDATAS = 40;
export const MINIMO_CANDIDATAS = 5;
export const VENTANA_RESPUESTAS = 30;
export const VENTANA_DIAS = 14;
export const VENTANA_RELAJADA = 10;
export const UMBRAL_PROPIAS = 30;
export const MINIMO_PROPIAS = 10;

export type Rng = () => number;

export interface CitaPool {
  id: string;
  origen: 'usuario' | 'base';
  /** Claves de categoría de la cita. */
  categorias: readonly string[];
}

export interface Mostrada {
  cita_id: string;
  respondida_at: string | Date;
}

export type Etapa =
  | 'categorias' // categorías pedidas, ventana completa
  | 'ventana_10' // (a)
  | 'afines' // (b)
  | 'cualquiera' // (c), o sin categorías: cualquiera no mostrada recientemente
  | 'ultimo_recurso' // cualquiera menos la anterior
  | 'sin_alternativa' // el pool solo tiene la cita anterior
  | 'vacio';

export interface OpcionesCandidatas {
  /** Categorías detectadas (IA o palabras clave). Vacío = sin filtro por categoría. */
  categorias: readonly string[];
  /** Historial de respuestas (cualquier orden; se ordena por fecha desc). */
  historial: readonly Mostrada[];
  /** Mapa de afinidad entre categorías (`categorias.afines`). */
  afines?: Readonly<Record<string, readonly string[]>>;
  /** Total de citas propias del usuario (no borradas). */
  totalPropias: number;
  ahora?: Date;
  rng?: Rng;
  max?: number;
}

export interface ResultadoCandidatas {
  candidatas: CitaPool[];
  etapa: Etapa;
  /** Cantidad que cumplía la etapa antes de aplicar prioridad y el tope de 40. */
  total: number;
  /** Ids mostrados en la ventana completa (30 respuestas / 14 días) y la anterior: el azar los evita. */
  recientes: Set<string>;
}

/** Fisher–Yates con RNG inyectable. No modifica el array recibido. */
export function mezclar<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function ordenarHistorial(historial: readonly Mostrada[]): Array<{ cita_id: string; t: number }> {
  return historial
    .map((m) => ({ cita_id: m.cita_id, t: new Date(m.respondida_at).getTime() }))
    .filter((m) => Number.isFinite(m.t))
    .sort((a, b) => b.t - a.t);
}

/** Ids a excluir: las últimas `n` respuestas y, si se pasa `desde`, todas las posteriores a esa fecha. */
function excluidas(orden: ReadonlyArray<{ cita_id: string; t: number }>, n: number, desde?: number): Set<string> {
  const ids = new Set<string>();
  orden.forEach((m, i) => {
    if (i < n || (desde !== undefined && m.t >= desde)) ids.add(m.cita_id);
  });
  return ids;
}

/** Categorías pedidas más sus afines (sin repetir). */
export function ampliarConAfines(
  categorias: readonly string[],
  afines: Readonly<Record<string, readonly string[]>> = {},
): string[] {
  const res = new Set(categorias);
  for (const c of categorias) for (const a of afines[c] ?? []) res.add(a);
  return [...res];
}

/** Aplica la prioridad propias/base (§1.7), el orden aleatorio y el tope. */
export function priorizar(
  citas: readonly CitaPool[],
  totalPropias: number,
  rng: Rng = Math.random,
  max = MAX_CANDIDATAS,
): CitaPool[] {
  if (totalPropias < UMBRAL_PROPIAS) return mezclar(citas, rng).slice(0, max);
  const propias = mezclar(citas.filter((c) => c.origen === 'usuario'), rng).slice(0, max);
  if (propias.length >= MINIMO_PROPIAS) return propias;
  const base = mezclar(citas.filter((c) => c.origen !== 'usuario'), rng).slice(0, max - propias.length);
  return mezclar([...propias, ...base], rng);
}

export function seleccionarCandidatas(pool: readonly CitaPool[], o: OpcionesCandidatas): ResultadoCandidatas {
  const rng = o.rng ?? Math.random;
  const max = o.max ?? MAX_CANDIDATAS;
  if (pool.length === 0) return { candidatas: [], etapa: 'vacio', total: 0, recientes: new Set() };

  const orden = ordenarHistorial(o.historial);
  const anterior = orden[0]?.cita_id;
  const ahora = (o.ahora ?? new Date()).getTime();
  const completa = excluidas(orden, VENTANA_RESPUESTAS, ahora - VENTANA_DIAS * 24 * 60 * 60 * 1000);
  const relajada = excluidas(orden, VENTANA_RELAJADA);
  if (anterior) {
    completa.add(anterior);
    relajada.add(anterior);
  }

  const conCategoria = (cats: readonly string[] | null) => {
    if (!cats) return () => true;
    const set = new Set(cats);
    return (c: CitaPool) => c.categorias.some((k) => set.has(k));
  };
  const cats = o.categorias.length > 0 ? o.categorias : null;

  const etapas: Array<[Etapa, (c: CitaPool) => boolean, Set<string>]> = cats
    ? [
      ['categorias', conCategoria(cats), completa],
      ['ventana_10', conCategoria(cats), relajada],
      ['afines', conCategoria(ampliarConAfines(cats, o.afines)), relajada],
      ['cualquiera', conCategoria(null), relajada],
    ]
    : [
      ['cualquiera', conCategoria(null), completa],
      ['cualquiera', conCategoria(null), relajada],
    ];

  let ultima: { etapa: Etapa; citas: CitaPool[] } | null = null;
  for (const [etapa, coincide, fuera] of etapas) {
    const citas = pool.filter((c) => coincide(c) && !fuera.has(c.id));
    if (citas.length > 0) ultima = { etapa, citas };
    if (citas.length >= MINIMO_CANDIDATAS) break;
  }

  if (!ultima) {
    const resto = pool.filter((c) => c.id !== anterior);
    // Solo existe la cita anterior: se repite antes que dejar la carta sin respuesta.
    ultima = resto.length > 0
      ? { etapa: 'ultimo_recurso', citas: resto }
      : { etapa: 'sin_alternativa', citas: [...pool] };
  }

  // En una etapa relajada, si las no mostradas en la ventana completa siguen siendo ≥ 5, se usan solo esas:
  // la relajación amplía categorías sin volver a ofrecer citas recientes que no hacen falta.
  const frescas = ultima.citas.filter((c) => !completa.has(c.id));
  if (frescas.length >= MINIMO_CANDIDATAS) ultima.citas = frescas;

  return {
    candidatas: priorizar(ultima.citas, o.totalPropias, rng, max),
    etapa: ultima.etapa,
    total: ultima.citas.length,
    recientes: completa,
  };
}

/**
 * Respaldo y modo palabras clave: elige al azar ponderando por coincidencias.
 * Peso de cada cita = 1 + suma de los puntajes de sus categorías (`puntajes` de palabras_clave.ts).
 * Si se pasa `evitar` (ids recientes) y queda alguna candidata fuera de ese conjunto, se elige solo
 * entre esas: así el azar no repite una cita mientras haya otras sin mostrar.
 */
export function elegirPonderada<T extends Pick<CitaPool, 'id' | 'categorias'>>(
  candidatas: readonly T[],
  puntajes: ReadonlyMap<string, number>,
  rng: Rng = Math.random,
  evitar?: ReadonlySet<string>,
): T | null {
  if (evitar) {
    const frescas = candidatas.filter((c) => !evitar.has(c.id));
    if (frescas.length > 0) candidatas = frescas;
  }
  if (candidatas.length === 0) return null;
  const pesos = candidatas.map((c) => 1 + c.categorias.reduce((s, k) => s + Math.max(0, puntajes.get(k) ?? 0), 0));
  const total = pesos.reduce((s, p) => s + p, 0);
  let r = rng() * total;
  for (let i = 0; i < candidatas.length; i++) {
    r -= pesos[i];
    if (r < 0) return candidatas[i];
  }
  return candidatas[candidatas.length - 1];
}
