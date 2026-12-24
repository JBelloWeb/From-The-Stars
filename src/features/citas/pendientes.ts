/** Muestra los cambios que todavía no subieron encima de lo que devolvió el servidor. */

import type { QueryClient } from '@tanstack/react-query';
import { trabados, type Operacion } from './cola';
import { normalizarTexto } from './importar';
import type { CitaFila, FiltrosCitas, Libro, Personaje } from './tipos';

/** La cita con sus cambios pendientes; null si se quemó; undefined si no se conoce. */
export function aplicarAFila(
  fila: CitaFila | undefined,
  id: string,
  ops: Operacion[],
): CitaFila | null | undefined {
  let actual: CitaFila | null | undefined = fila;
  let pendiente = false;
  for (const { datos: d, hecha } of ops) {
    if (d.tipo === 'libro' || d.tipo === 'personaje' || d.id !== id) continue;
    if (!hecha) pendiente = true;
    if (d.tipo === 'borrar') actual = null;
    else if (d.tipo === 'cita') {
      actual = { ...d.vista, created_at: fila?.created_at ?? d.vista.created_at };
    } else if (actual) actual = { ...actual, ...d.marcas };
  }
  if (!actual || !pendiente) return actual;
  return { ...actual, pendiente: { error: trabados(ops).get(id) ?? null } };
}

/** Mismos filtros que `buscar_citas`, para lo que todavía no está en el servidor. */
export function coincide(c: CitaFila, f: FiltrosCitas): boolean {
  const donde = normalizarTexto(
    [c.texto, c.nota_personal, c.libro_titulo, c.libro_autor, c.saga_nombre, c.personaje_nombre]
      .filter(Boolean)
      .join(' '),
  );
  return (
    (f.origen === 'todas' || c.origen === f.origen) &&
    (!f.soloFavoritas || c.favorita) &&
    (!f.pendientes || c.pendiente_etiquetado) &&
    (!f.libroId || c.libro_id === f.libroId) &&
    (!f.sagaId || c.saga_id === f.sagaId) &&
    (!f.personajeId || c.personaje_id === f.personajeId) &&
    (!f.categorias.length || c.categorias.some((k) => f.categorias.includes(k.id))) &&
    normalizarTexto(f.q)
      .split(' ')
      .every((palabra) => donde.includes(palabra))
  );
}

export function aplicarALista(
  filas: CitaFila[],
  total: number,
  ops: Operacion[],
  filtros: FiltrosCitas,
): { filas: CitaFila[]; total: number } {
  if (ops.length === 0) return { filas, total };
  const tocadas = new Set(
    ops.flatMap(({ datos: d }) => (d.tipo === 'libro' || d.tipo === 'personaje' ? [] : [d.id])),
  );
  const conocidas = new Set(filas.map((f) => f.id));
  const visibles = filas.flatMap((f) => {
    if (!tocadas.has(f.id)) return [f];
    const c = aplicarAFila(f, f.id, ops);
    return c && coincide(c, filtros) ? [c] : [];
  });
  const altas = ops.flatMap(({ datos: d }) => {
    if (d.tipo !== 'cita' || !d.nueva || conocidas.has(d.id)) return [];
    const c = aplicarAFila(undefined, d.id, ops);
    return c && coincide(c, filtros) ? [c] : [];
  });
  return {
    filas: [...altas.reverse(), ...visibles],
    total: total + altas.length - (filas.length - visibles.length),
  };
}

export const librosPendientes = (ops: Operacion[]): Libro[] =>
  ops.flatMap(({ datos: d }) => (d.tipo === 'libro' ? [d.libro] : []));

export const personajesPendientes = (ops: Operacion[]): Personaje[] =>
  ops.flatMap(({ datos: d }) => (d.tipo === 'personaje' ? [d.personaje] : []));

/** Agrega los pendientes que el servidor todavía no devuelve. */
export function sumar<T extends { id: string }>(lista: T[], pendientes: T[]): T[] {
  const ids = new Set(lista.map((x) => x.id));
  const faltan = pendientes.filter((x) => !ids.has(x.id));
  return faltan.length ? [...faltan, ...lista] : lista;
}

/** Todas las citas ya vistas en este dispositivo (listados, detalles y fichas de libros). */
export function filasEnCache(qc: QueryClient): CitaFila[] {
  return qc.getQueriesData<unknown>({ queryKey: ['citas'] }).flatMap(([, data]) => {
    if (Array.isArray(data)) return data as CitaFila[];
    if (!data || typeof data !== 'object') return [];
    if ('pages' in data) return (data.pages as { filas: CitaFila[] }[]).flatMap((p) => p.filas);
    return 'texto' in data ? [data as CitaFila] : [];
  });
}

/** ¿La cita propia ya está en lo que se conoce sin conexión? (El servidor lo vuelve a revisar.) */
export function yaEsta(texto: string, id: string, qc: QueryClient, ops: Operacion[]): boolean {
  const clave = normalizarTexto(texto);
  const altas = ops.flatMap(({ datos: d }) => (d.tipo === 'cita' ? [d.vista] : []));
  return [...filasEnCache(qc), ...altas].some((f) => {
    if (f.id === id || f.origen !== 'usuario') return false;
    const actual = aplicarAFila(f, f.id, ops);
    return Boolean(actual) && normalizarTexto(actual!.texto) === clave;
  });
}
