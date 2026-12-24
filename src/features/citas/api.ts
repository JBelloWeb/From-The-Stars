/**
 * Acceso a datos del cajón de citas. Todo pasa por supabase-js con RLS; la única función
 * de servidor es `asignar-categorias`, que se llama en segundo plano y nunca bloquea.
 *
 * Cada función recibe el cliente como último parámetro (por defecto el real) para testear
 * sin red.
 */

import type { PostgrestError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { normalizarTexto } from './importar';
import {
  GRUPOS_CATEGORIAS,
  type BuscarCitasParams,
  type Categoria,
  type CategoriaDeCita,
  type CitaFila,
  type CitaInput,
  type FiltrosCitas,
  type GrupoCategorias,
  type Libro,
  type OrigenCategoria,
  type OrigenCita,
  type Personaje,
  type Saga,
} from './tipos';

export type Cliente = typeof supabase;

export const TAMANO_PAGINA = 20;

// ───────────────────────────── errores ─────────────────────────────

/** Error con mensaje listo para mostrar (en clave de la estética). */
export class CajonError extends Error {
  readonly code: string | null;
  constructor(message: string, code: string | null = null) {
    super(message);
    this.name = 'CajonError';
    this.code = code;
  }
}

export const MENSAJE_DUPLICADA = 'Esta cita ya está en tu cajón.';

function esPostgrestError(e: unknown): e is PostgrestError {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e;
}

/** Traduce un error de Supabase a un mensaje para la persona. */
export function mensajeDeError(e: unknown, contexto: 'cita' | 'general' = 'general'): string {
  if (e instanceof CajonError) return e.message;
  if (esPostgrestError(e)) {
    if (e.code === '23505') {
      return contexto === 'cita' ? MENSAJE_DUPLICADA : 'Eso ya está guardado.';
    }
    if (e.code === '23503' && contexto === 'cita')
      return 'El libro o el personaje ya no está en la bitácora. Elegí otro.';
    if (e.code === '42501')
      return 'Esta cita es de la biblioteca de las estrellas: no se puede cambiar.';
    if (e.code === '23514') return 'Algún dato no cumple las reglas del cajón. Revisalo.';
  }
  if (e instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return 'No llegamos al cajón: revisá la conexión.';
  }
  return 'Algo se trabó en el cajón. Probá de nuevo.';
}

function lanzar(error: unknown, contexto: 'cita' | 'general' = 'general'): never {
  const code = esPostgrestError(error) ? error.code : null;
  throw new CajonError(mensajeDeError(error, contexto), code);
}

// ───────────────────────────── categorías silenciosas ─────────────────────────────

export const LOTE_ETIQUETADO = 20;

/**
 * Pide a la IA que asigne categorías a citas guardadas sin ellas. Nunca lanza ni muestra nada:
 * si falla, las citas quedan `pendiente_etiquetado` y se reintentan más tarde.
 * Devuelve true si al menos un lote se etiquetó (para refrescar el listado).
 */
export async function asignarCategorias(
  citaIds: string[],
  client: Pick<Cliente, 'functions'> = supabase,
): Promise<boolean> {
  if (citaIds.length === 0) return false;
  let algunoOk = false;
  // La función acepta hasta 50 ids; se mandan lotes de 20 (doc §2.6), uno tras otro.
  for (let i = 0; i < citaIds.length; i += LOTE_ETIQUETADO) {
    try {
      const { error } = await client.functions.invoke('asignar-categorias', {
        body: { cita_ids: citaIds.slice(i, i + LOTE_ETIQUETADO) },
      });
      if (!error) algunoOk = true;
    } catch {
      // Silencio: la cita queda pendiente_etiquetado y se reintenta más tarde.
    }
  }
  return algunoOk;
}

let reintentoHecho = false;

/** Solo para tests. */
export function _reiniciarReintento() {
  reintentoHecho = false;
}

/**
 * Al abrir el cajón: si quedan citas propias pendientes de etiquetar, reintenta una vez por
 * sesión. Devuelve true si la IA respondió (para refrescar el listado).
 */
export async function reintentarPendientes(client: Cliente = supabase): Promise<boolean> {
  if (reintentoHecho) return false;
  reintentoHecho = true;
  try {
    const { data, error } = await client
      .from('citas')
      .select('id')
      .eq('origen', 'usuario')
      .eq('pendiente_etiquetado', true)
      .limit(50);
    if (error || !data?.length) return false;
    return await asignarCategorias(
      data.map((c) => c.id),
      client,
    );
  } catch {
    return false;
  }
}

// ───────────────────────────── listado / búsqueda ─────────────────────────────

interface RpcBuscarCitas {
  rpc(
    fn: 'buscar_citas',
    args: BuscarCitasParams,
  ): PromiseLike<{ data: CitaFila[] | null; error: PostgrestError | null }>;
}

export function paramsDeFiltros(
  filtros: FiltrosCitas,
  offset: number,
  limite = TAMANO_PAGINA,
): BuscarCitasParams {
  const q = filtros.q.trim();
  return {
    p_q: q || null,
    p_categorias: filtros.categorias.length ? filtros.categorias : null,
    p_libro: filtros.libroId,
    p_saga: filtros.sagaId,
    p_personaje: filtros.personajeId,
    p_origen: filtros.origen,
    p_solo_favoritas: filtros.soloFavoritas,
    p_pendientes: filtros.pendientes,
    p_limite: limite,
    p_offset: offset,
  };
}

export interface PaginaCitas {
  filas: CitaFila[];
  total: number;
  offset: number;
}

export async function buscarCitas(
  filtros: FiltrosCitas,
  offset = 0,
  client: Cliente = supabase,
): Promise<PaginaCitas> {
  // Cast acotado: db.ts tipa `categorias` como Json y `origen` como string; RpcBuscarCitas los estrecha.
  const { data, error } = await (client as unknown as RpcBuscarCitas).rpc(
    'buscar_citas',
    paramsDeFiltros(filtros, offset),
  );
  if (error) lanzar(error);
  const filas = (data ?? []).map((f) => ({ ...f, categorias: f.categorias ?? [] }));
  return { filas, total: filas[0]?.total ?? 0, offset };
}

const SELECT_CITA =
  'id, texto, pagina, idioma, origen, favorita, excluir_de_cartas, pendiente_etiquetado, ' +
  'nota_personal, created_at, libro_id, personaje_id, ' +
  'libros(titulo, autor, saga_id, sagas(nombre)), personajes(nombre), ' +
  'cita_categorias(origen, categorias(id, clave, nombre, grupo))';

interface CitaConRelaciones {
  id: string;
  texto: string;
  pagina: string | null;
  idioma: string;
  origen: string;
  favorita: boolean;
  excluir_de_cartas: boolean;
  pendiente_etiquetado: boolean;
  nota_personal: string | null;
  created_at: string;
  libro_id: string;
  personaje_id: string | null;
  libros: {
    titulo: string;
    autor: string | null;
    saga_id: string | null;
    sagas: { nombre: string } | null;
  } | null;
  personajes: { nombre: string } | null;
  cita_categorias: {
    origen: string;
    categorias: { id: string; clave: string; nombre: string; grupo: string } | null;
  }[];
}

function aFila(c: CitaConRelaciones): CitaFila {
  return {
    id: c.id,
    texto: c.texto,
    pagina: c.pagina,
    idioma: c.idioma,
    origen: c.origen as OrigenCita,
    favorita: c.favorita,
    excluir_de_cartas: c.excluir_de_cartas,
    pendiente_etiquetado: c.pendiente_etiquetado,
    nota_personal: c.nota_personal,
    created_at: c.created_at,
    libro_id: c.libro_id,
    libro_titulo: c.libros?.titulo ?? null,
    libro_autor: c.libros?.autor ?? null,
    saga_id: c.libros?.saga_id ?? null,
    saga_nombre: c.libros?.sagas?.nombre ?? null,
    personaje_id: c.personaje_id,
    personaje_nombre: c.personajes?.nombre ?? null,
    categorias: c.cita_categorias
      .filter((cc) => cc.categorias)
      .map((cc): CategoriaDeCita => ({
        ...cc.categorias!,
        origen: cc.origen as OrigenCategoria,
      })),
    total: 1,
  };
}

/** Una cita con libro, saga, personaje y categorías (lectura directa con RLS). */
export async function obtenerCita(id: string, client: Cliente = supabase): Promise<CitaFila> {
  const { data, error } = await client
    .from('citas')
    .select(SELECT_CITA)
    .eq('id', id)
    .maybeSingle<CitaConRelaciones>();
  if (error) lanzar(error);
  if (!data) throw new CajonError('Esta cita ya no está en el cajón.', 'no_encontrada');
  return aFila(data);
}

// ───────────────────────────── categorías ─────────────────────────────

export async function listarCategorias(client: Cliente = supabase): Promise<Categoria[]> {
  const { data, error } = await client
    .from('categorias')
    .select('id, clave, nombre, grupo')
    .eq('oculta', false)
    .is('deleted_at', null)
    .order('nombre');
  if (error) lanzar(error);
  return data ?? [];
}

/** Agrupa por `grupo` en el orden de la taxonomía (las propias al final). */
export function agruparCategorias(categorias: Categoria[]): GrupoCategorias[] {
  const orden = Object.keys(GRUPOS_CATEGORIAS);
  const grupos = new Map<string, Categoria[]>();
  for (const c of categorias) {
    const lista = grupos.get(c.grupo) ?? [];
    lista.push(c);
    grupos.set(c.grupo, lista);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => {
      const ia = orden.indexOf(a);
      const ib = orden.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map(([grupo, lista]) => ({
      grupo,
      etiqueta: GRUPOS_CATEGORIAS[grupo] ?? grupo,
      categorias: lista,
    }));
}

// ───────────────────────────── libros, sagas y personajes ─────────────────────────────

const SELECT_LIBRO = 'id, titulo, autor, saga_id, origen, sagas(nombre)';

interface LibroConSaga {
  id: string;
  titulo: string;
  autor: string | null;
  saga_id: string | null;
  origen: string;
  sagas: { nombre: string } | null;
}

const aLibro = (l: LibroConSaga): Libro => ({
  id: l.id,
  titulo: l.titulo,
  autor: l.autor,
  saga_id: l.saga_id,
  saga_nombre: l.sagas?.nombre ?? null,
  origen: l.origen,
});

/** Escapa los comodines de `ilike` y los separadores de `or()`. */
const patron = (q: string) => `%${q.replace(/[%_\\]/g, (m) => `\\${m}`).replace(/[,()]/g, ' ')}%`;

/** Libros de la bitácora (y de la base) que coinciden con el texto. Vacío = los más recientes. */
export async function buscarLibros(q: string, client: Cliente = supabase): Promise<Libro[]> {
  let query = client
    .from('libros')
    .select(SELECT_LIBRO)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(20);
  const t = q.trim();
  if (t) query = query.or(`titulo.ilike.${patron(t)},autor.ilike.${patron(t)}`);
  const { data, error } = await query.overrideTypes<LibroConSaga[], { merge: false }>();
  if (error) lanzar(error);
  return (data ?? []).map(aLibro);
}

/** Todos los libros visibles (para importar y para el filtro por libro). */
export async function listarLibros(client: Cliente = supabase): Promise<Libro[]> {
  const { data, error } = await client
    .from('libros')
    .select(SELECT_LIBRO)
    .is('deleted_at', null)
    .order('titulo')
    .limit(2000)
    .overrideTypes<LibroConSaga[], { merge: false }>();
  if (error) lanzar(error);
  return (data ?? []).map(aLibro);
}

export async function listarSagas(client: Cliente = supabase): Promise<Saga[]> {
  const { data, error } = await client
    .from('sagas')
    .select('id, nombre')
    .is('deleted_at', null)
    .order('nombre');
  if (error) lanzar(error);
  return data ?? [];
}

export interface NuevoLibro {
  /** Generado en el cliente: repetir el alta no duplica el libro. */
  id?: string;
  titulo: string;
  autor: string;
  /** Nombre de saga (opcional): se reutiliza si existe, si no se crea. */
  saga?: string | null;
}

async function obtenerOCrearSaga(nombre: string, client: Cliente): Promise<string> {
  const { data: existentes, error } = await client
    .from('sagas')
    .select('id, nombre')
    .ilike(
      'nombre',
      nombre.replace(/[%_\\]/g, (m) => `\\${m}`),
    )
    .is('deleted_at', null)
    .limit(1);
  if (error) lanzar(error);
  if (existentes?.[0]) return existentes[0].id;
  const { data, error: e2 } = await client.from('sagas').insert({ nombre }).select('id').single();
  if (e2) lanzar(e2);
  return data.id;
}

/** Crea una ficha mínima en la bitácora (estado *por leer*). */
export async function crearLibro(nuevo: NuevoLibro, client: Cliente = supabase): Promise<Libro> {
  const titulo = nuevo.titulo.trim();
  const autor = nuevo.autor.trim();
  if (!titulo || !autor) throw new CajonError('El libro necesita título y autor.');
  const sagaNombre = nuevo.saga?.trim() || null;
  const sagaId = sagaNombre ? await obtenerOCrearSaga(sagaNombre, client) : null;
  const { data, error } = await client
    .from('libros')
    .insert({ id: nuevo.id, titulo, autor, saga_id: sagaId, estado: 'por_leer' })
    .select(SELECT_LIBRO)
    .single()
    .overrideTypes<LibroConSaga, { merge: false }>();
  if (error?.code === '23505' && nuevo.id) {
    // Un intento anterior llegó al servidor aunque no volviera la respuesta.
    const { data: previo, error: e } = await client
      .from('libros')
      .select(SELECT_LIBRO)
      .eq('id', nuevo.id)
      .maybeSingle()
      .overrideTypes<LibroConSaga, { merge: false }>();
    if (e) lanzar(e);
    if (previo) return aLibro(previo);
  }
  if (error) lanzar(error);
  return aLibro(data);
}

/** Personajes del libro y de su saga (se reutilizan en todos los libros de la saga). */
export async function listarPersonajes(
  libro: Pick<Libro, 'id' | 'saga_id'>,
  client: Cliente = supabase,
): Promise<Personaje[]> {
  const filtro = libro.saga_id
    ? `libro_id.eq.${libro.id},saga_id.eq.${libro.saga_id}`
    : `libro_id.eq.${libro.id}`;
  const { data, error } = await client
    .from('personajes')
    .select('id, nombre, libro_id, saga_id')
    .or(filtro)
    .is('deleted_at', null)
    .order('nombre');
  if (error) lanzar(error);
  return data ?? [];
}

/** Todos los personajes, para elegirlos sin conexión. */
export async function listarTodosLosPersonajes(client: Cliente = supabase): Promise<Personaje[]> {
  const { data, error } = await client
    .from('personajes')
    .select('id, nombre, libro_id, saga_id')
    .is('deleted_at', null)
    .order('nombre')
    .limit(5000);
  if (error) lanzar(error);
  return data ?? [];
}

/**
 * Crea un personaje. Si el libro pertenece a una saga, queda ligado a la saga (se reutiliza en
 * toda la saga); si no, al libro. Si ya existía con ese nombre, devuelve el existente.
 */
export async function crearPersonaje(
  nombre: string,
  libro: Pick<Libro, 'id' | 'saga_id'>,
  client: Cliente = supabase,
  id?: string,
): Promise<Personaje> {
  const limpio = nombre.trim();
  if (!limpio) throw new CajonError('El personaje necesita un nombre.');
  const fila: { id?: string; nombre: string; libro_id: string | null; saga_id: string | null } =
    libro.saga_id
      ? { id, nombre: limpio, saga_id: libro.saga_id, libro_id: null }
      : { id, nombre: limpio, libro_id: libro.id, saga_id: null };
  const { data, error } = await client
    .from('personajes')
    .insert(fila)
    .select('id, nombre, libro_id, saga_id')
    .single();
  if (!error) return data;
  if (error.code === '23505') {
    const existentes = await listarPersonajes(libro, client);
    const clave = normalizarTexto(limpio);
    const igual = existentes.find((p) => normalizarTexto(p.nombre) === clave);
    if (igual) return igual;
  }
  lanzar(error);
}

// ───────────────────────────── alta / edición / borrado ─────────────────────────────

export interface ResultadoGuardado {
  id: string;
  /**
   * Promesa de la asignación silenciosa de categorías (solo si se guardó sin categorías).
   * Resuelve true si la IA respondió; nunca rechaza.
   */
  asignacion: Promise<boolean> | null;
}

function filaDeInput(input: CitaInput) {
  const sinCategorias = input.categorias.length === 0;
  return {
    texto: input.texto.trim(),
    libro_id: input.libroId,
    personaje_id: input.personajeId,
    pagina: input.pagina.trim() || null,
    idioma: input.idioma.trim() || 'es',
    nota_personal: input.nota.trim() || null,
    favorita: input.favorita,
    excluir_de_cartas: input.excluirDeCartas,
    pendiente_etiquetado: sinCategorias,
  };
}

async function existeCita(id: string, client: Cliente): Promise<boolean> {
  const { data, error } = await client.from('citas').select('id').eq('id', id).maybeSingle();
  if (error) lanzar(error);
  return data !== null;
}

/**
 * Alta (sin `id`, o con `nueva` y un id generado en el cliente) o edición de una cita propia.
 * Repetir la misma llamada deja el mismo resultado: la cola la reintenta si se cortó a mitad.
 *
 * Regla clave: si quedan 0 categorías, la cita se marca `pendiente_etiquetado` y se pide a la
 * IA que las asigne en segundo plano, sin bloquear ni mostrar sugerencias. Si el usuario eligió
 * categorías, la IA no interviene.
 *
 * @param categoriasPrevias en edición, ids de las categorías que la cita ya tenía.
 */
export async function guardarCita(
  input: CitaInput,
  {
    id,
    nueva = !id,
    categoriasPrevias = [],
    client = supabase,
  }: { id?: string; nueva?: boolean; categoriasPrevias?: string[]; client?: Cliente } = {},
): Promise<ResultadoGuardado> {
  const fila = filaDeInput(input);
  let citaId = id;
  let recienCreada = false;

  if (nueva) {
    const { data, error } = await client
      .from('citas')
      .insert({ id, ...fila })
      .select('id')
      .single();
    if (!error) {
      citaId = data.id;
      recienCreada = true;
    } else if (!id || error.code !== '23505' || !(await existeCita(id, client))) {
      lanzar(error, 'cita');
    }
  }
  if (!citaId) throw new CajonError('Algo se trabó en el cajón. Probá de nuevo.');

  if (!recienCreada) {
    const { error } = await client.from('citas').update(fila).eq('id', citaId);
    if (error) lanzar(error, 'cita');
    const quitar = categoriasPrevias.filter((c) => !input.categorias.includes(c));
    if (quitar.length) {
      const { error: e } = await client
        .from('cita_categorias')
        .delete()
        .eq('cita_id', citaId)
        .in('categoria_id', quitar);
      if (e) lanzar(e);
    }
  }

  if (input.categorias.length) {
    const { error } = await client.from('cita_categorias').upsert(
      input.categorias.map((c) => ({ cita_id: citaId, categoria_id: c, origen: 'usuario' })),
      { onConflict: 'cita_id,categoria_id', ignoreDuplicates: true, defaultToNull: false },
    );
    if (error) {
      // Sin categorías a medias: si el servidor las rechazó, se deshace el alta.
      if (recienCreada && error.code) await client.from('citas').delete().eq('id', citaId);
      lanzar(error);
    }
  }

  const asignacion = fila.pendiente_etiquetado ? asignarCategorias([citaId], client) : null;
  return { id: citaId, asignacion };
}

/** Favorita / excluir de cartas: lo único que se puede cambiar en las citas de la base. */
export async function actualizarMarcas(
  id: string,
  marcas: { favorita?: boolean; excluir_de_cartas?: boolean },
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('citas').update(marcas).eq('id', id);
  if (error) lanzar(error);
}

/** Borra ("quema") una cita propia. Las de la base no se pueden borrar (RLS). */
export async function borrarCita(id: string, client: Cliente = supabase): Promise<void> {
  const { error, count } = await client
    .from('citas')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('origen', 'usuario');
  if (error) lanzar(error);
  if (count === 0) throw new CajonError('Esta cita no se puede quemar.', 'no_encontrada');
}

// ───────────────────────────── importación ─────────────────────────────

export interface FilaAImportar {
  texto: string;
  /** Libro existente; si es null se usa `libroTitulo` contra `librosNuevos`. */
  libroId: string | null;
  libroSagaId: string | null;
  libroTitulo: string;
  personaje: string | null;
  pagina: string | null;
}

export interface PlanImportacion {
  filas: FilaAImportar[];
  /** Libros a crear como *por leer* (ya confirmados por la persona). */
  librosNuevos: { titulo: string; autor: string }[];
  idioma?: string;
}

export interface ResultadoImportacion {
  archivadas: number;
  /** Duplicadas detectadas por la DB (además de las omitidas en la vista previa). */
  duplicadas: number;
  ids: string[];
  asignacion: Promise<boolean> | null;
}

/** Hash de las citas propias ya archivadas, para marcar duplicados en la vista previa. */
export async function hashesExistentes(
  hashes: string[],
  client: Cliente = supabase,
): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  const { data, error } = await client
    .from('citas')
    .select('texto_hash')
    .eq('origen', 'usuario')
    .in('texto_hash', hashes);
  if (error) lanzar(error);
  return new Set((data ?? []).map((d) => d.texto_hash));
}

/**
 * Importa las filas válidas: crea los libros nuevos confirmados, resuelve o crea personajes y
 * archiva todas las citas en una sola inserción (atómica). Los duplicados se omiten en la DB
 * (`on conflict do nothing`). Como la importación por texto no trae categorías, todas las
 * citas nuevas se etiquetan en silencio.
 */
export async function importarCitas(
  plan: PlanImportacion,
  client: Cliente = supabase,
): Promise<ResultadoImportacion> {
  if (plan.filas.length === 0) return { archivadas: 0, duplicadas: 0, ids: [], asignacion: null };

  // 1. Libros nuevos.
  const librosPorClave = new Map<string, { id: string; saga_id: string | null }>();
  for (const nuevo of plan.librosNuevos) {
    const libro = await crearLibro(nuevo, client);
    librosPorClave.set(normalizarTexto(nuevo.titulo), libro);
  }
  const libroDe = (f: FilaAImportar) => {
    if (f.libroId) return { id: f.libroId, saga_id: f.libroSagaId };
    const l = librosPorClave.get(normalizarTexto(f.libroTitulo));
    if (!l) throw new CajonError(`Falta confirmar el libro «${f.libroTitulo}».`);
    return l;
  };

  // 2. Personajes (reutiliza los del libro o la saga).
  const conPersonaje = plan.filas.filter((f) => f.personaje?.trim());
  const personajePorClave = new Map<string, string>();
  if (conPersonaje.length) {
    const { data: existentes, error } = await client
      .from('personajes')
      .select('id, nombre, libro_id, saga_id')
      .is('deleted_at', null)
      .limit(5000);
    if (error) lanzar(error);
    for (const f of conPersonaje) {
      const libro = libroDe(f);
      const nombre = f.personaje!.trim();
      const clave = `${libro.id}|${normalizarTexto(nombre)}`;
      if (personajePorClave.has(clave)) continue;
      const hallado = (existentes ?? []).find(
        (p) =>
          normalizarTexto(p.nombre) === normalizarTexto(nombre) &&
          (p.libro_id === libro.id || (libro.saga_id !== null && p.saga_id === libro.saga_id)),
      );
      const personaje = hallado ?? (await crearPersonaje(nombre, libro, client));
      personajePorClave.set(clave, personaje.id);
    }
  }

  // 3. Citas: una sola inserción, duplicados ignorados.
  const filas = plan.filas.map((f) => {
    const libro = libroDe(f);
    const personajeId = f.personaje?.trim()
      ? (personajePorClave.get(`${libro.id}|${normalizarTexto(f.personaje.trim())}`) ?? null)
      : null;
    return {
      texto: f.texto.trim(),
      libro_id: libro.id,
      personaje_id: personajeId,
      pagina: f.pagina?.trim() || null,
      idioma: plan.idioma ?? 'es',
      nota_personal: null,
      favorita: false,
      excluir_de_cartas: false,
      pendiente_etiquetado: true,
    };
  });
  const { data, error } = await client
    .from('citas')
    .upsert(filas, {
      onConflict: 'origen,texto_hash',
      ignoreDuplicates: true,
      defaultToNull: false,
    })
    .select('id');
  if (error) lanzar(error, 'cita');

  const ids = (data ?? []).map((d) => d.id);
  return {
    archivadas: ids.length,
    duplicadas: filas.length - ids.length,
    ids,
    asignacion: ids.length ? asignarCategorias(ids, client) : null,
  };
}
