/**
 * Acceso a datos de la bitácora. Todo pasa por supabase-js con RLS. El estado del libro lo
 * recalcula el servidor cuando cambian sus lecturas (trigger), así que acá no se toca salvo
 * corrección manual.
 *
 * Cada función recibe el cliente como último parámetro (por defecto el real) para testear sin red.
 */

import type { PostgrestError } from '@supabase/supabase-js';
import { CajonError, mensajeDeError as mensajeCajon, paramsDeFiltros } from '@/features/citas/api';
import { FILTROS_VACIOS, type CitaFila } from '@/features/citas/tipos';
import { supabase } from '@/lib/supabase';
import { BUCKET_PORTADAS, esPortadaSubida, refStorage, rutaStorage } from './portada';
import { hoyIso } from './reglas';
import type {
  EstadoLectura,
  EstadoLibro,
  Formato,
  Lectura,
  LibroDetalle,
  LibroEstante,
  PrecisionFecha,
  SagaDetalle,
  SagaResumen,
} from './tipos';

export type Cliente = typeof supabase;

/** Las URLs firmadas de portadas duran un día (el caché de consultas las renueva antes). */
export const VIGENCIA_PORTADA_S = 24 * 60 * 60;

function esPostgrestError(e: unknown): e is PostgrestError {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e;
}

function lanzar(error: unknown): never {
  throw error instanceof Error || esPostgrestError(error)
    ? error
    : new CajonError('Algo salió mal en la bitácora.');
}

/** Mensaje para la persona, con los casos propios de la bitácora. */
export function mensajeDeError(e: unknown): string {
  if (esPostgrestError(e)) {
    const texto = `${e.message} ${e.details ?? ''}`;
    if (e.code === '23505' && texto.includes('orden_en_saga'))
      return 'Ese número ya lo tiene otro libro de la saga. Reordená la saga o elegí otro.';
    if (e.code === '23505' && texto.includes('sagas_nombre'))
      return 'Ya tenés una saga con ese nombre.';
    if (e.code === '23505' && texto.includes('lecturas_una_en_curso'))
      return 'Ya hay una lectura en curso de este libro.';
    if (e.code === '23503' && texto.includes('citas'))
      return 'Este libro tiene citas guardadas: movelas a otro libro o quemalas antes de sacarlo.';
    if (e.code === '23514' && texto.includes('lecturas_fechas'))
      return 'Termina antes de empezar: revisá las fechas.';
  }
  return mensajeCajon(e);
}

async function usuarioId(client: Cliente): Promise<string> {
  const { data } = await client.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new CajonError('La sesión se cerró. Volvé a entrar con tu PIN.');
  return id;
}

// ───────────────────────────── portadas ─────────────────────────────

/** Firma de una vez todas las portadas subidas; las URLs externas pasan tal cual. */
export async function resolverPortadas(
  refs: readonly (string | null)[],
  client: Cliente = supabase,
): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const rutas = [...new Set(refs.filter(esPortadaSubida).map(rutaStorage))];
  for (const r of refs) if (r && !esPortadaSubida(r)) mapa.set(r, r);
  if (rutas.length === 0) return mapa;
  const { data, error } = await client.storage
    .from(BUCKET_PORTADAS)
    .createSignedUrls(rutas, VIGENCIA_PORTADA_S);
  // Sin portada firmada se muestra el lomo: no vale la pena romper la estantería.
  if (error || !data) return mapa;
  for (const f of data) if (f.path && f.signedUrl) mapa.set(refStorage(f.path), f.signedUrl);
  return mapa;
}

/** Sube la portada comprimida y, si la anterior era otra subida (jpg ↔ webp), la borra. */
export async function subirPortada(
  libroId: string,
  imagen: Blob,
  anterior: string | null = null,
  client: Cliente = supabase,
): Promise<string> {
  const uid = await usuarioId(client);
  const ext = imagen.type === 'image/jpeg' ? 'jpg' : 'webp';
  const ruta = `${uid}/${libroId}.${ext}`;
  const { error } = await client.storage
    .from(BUCKET_PORTADAS)
    .upload(ruta, imagen, { upsert: true, contentType: imagen.type, cacheControl: '31536000' });
  if (error) throw new CajonError('No se pudo subir la portada. Probá de nuevo.');
  const ref = refStorage(ruta);
  const { error: e2 } = await client.from('libros').update({ portada_url: ref }).eq('id', libroId);
  if (e2) lanzar(e2);
  if (esPortadaSubida(anterior) && anterior !== ref)
    await client.storage.from(BUCKET_PORTADAS).remove([rutaStorage(anterior)]);
  return ref;
}

/** Cambia la portada a una URL externa (o la quita con `null`) y borra la subida anterior. */
export async function cambiarPortadaUrl(
  libroId: string,
  anterior: string | null,
  url: string | null,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('libros').update({ portada_url: url }).eq('id', libroId);
  if (error) lanzar(error);
  if (esPortadaSubida(anterior))
    await client.storage.from(BUCKET_PORTADAS).remove([rutaStorage(anterior)]);
}

// ───────────────────────────── estantería ─────────────────────────────

export async function listarEstante(client: Cliente = supabase): Promise<LibroEstante[]> {
  const { data, error } = await client.rpc('listar_bitacora');
  if (error) lanzar(error);
  const filas = data ?? [];
  const portadas = await resolverPortadas(
    filas.map((f) => f.portada_url),
    client,
  );
  return filas.map((f) => ({
    ...f,
    estado: f.estado as EstadoLibro,
    formato: f.formato as Formato | null,
    portada_src: f.portada_url ? (portadas.get(f.portada_url) ?? null) : null,
  }));
}

// ───────────────────────────── libro ─────────────────────────────

const SELECT_DETALLE =
  'id, titulo, autor, saga_id, orden_en_saga, portada_url, estado, puntuacion, ' +
  'reflexion_general, formato, idioma, sagas(nombre), ' +
  'lecturas(id, libro_id, numero, fecha_inicio, fecha_fin, precision_fecha, estado, reflexion, deleted_at)';

interface DetalleConRelaciones {
  id: string;
  titulo: string;
  autor: string | null;
  saga_id: string | null;
  orden_en_saga: number | null;
  portada_url: string | null;
  estado: string;
  puntuacion: number | null;
  reflexion_general: string | null;
  formato: string | null;
  idioma: string;
  sagas: { nombre: string } | null;
  lecturas: (Omit<Lectura, 'estado' | 'precision_fecha'> & {
    estado: string;
    precision_fecha: string;
    deleted_at: string | null;
  })[];
}

export async function obtenerLibro(id: string, client: Cliente = supabase): Promise<LibroDetalle> {
  const { data, error } = await client
    .from('libros')
    .select(SELECT_DETALLE)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
    .overrideTypes<DetalleConRelaciones, { merge: false }>();
  if (error) lanzar(error);
  if (!data) throw new CajonError('Ese libro no está en tu estantería.', 'no_encontrado');
  const portadas = await resolverPortadas([data.portada_url], client);
  return {
    id: data.id,
    titulo: data.titulo,
    autor: data.autor,
    saga_id: data.saga_id,
    saga_nombre: data.sagas?.nombre ?? null,
    orden_en_saga: data.orden_en_saga,
    portada_url: data.portada_url,
    portada_src: data.portada_url ? (portadas.get(data.portada_url) ?? null) : null,
    estado: data.estado as EstadoLibro,
    puntuacion: data.puntuacion,
    reflexion_general: data.reflexion_general,
    formato: data.formato as Formato | null,
    idioma: data.idioma,
    lecturas: data.lecturas
      .filter((l) => !l.deleted_at)
      .map((l): Lectura => ({
        id: l.id,
        libro_id: l.libro_id,
        numero: l.numero,
        fecha_inicio: l.fecha_inicio,
        fecha_fin: l.fecha_fin,
        reflexion: l.reflexion,
        estado: l.estado as EstadoLectura,
        precision_fecha: l.precision_fecha as PrecisionFecha,
      }))
      .sort((a, b) => a.numero - b.numero),
  };
}

/** Saga elegida en el formulario: una existente o una nueva por nombre. */
export type SagaElegida = { id: string; nombre: string } | { nueva: string } | null;

export interface LibroInput {
  titulo: string;
  autor: string;
  saga: SagaElegida;
  orden: number | null;
  formato: Formato | null;
}

export interface LecturaInicial {
  estado: EstadoLectura;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  precision_fecha: PrecisionFecha;
}

async function resolverSaga(saga: SagaElegida, client: Cliente): Promise<string | null> {
  if (!saga) return null;
  if ('id' in saga) return saga.id;
  const nombre = saga.nueva.trim();
  const { data, error } = await client.from('sagas').insert({ nombre }).select('id').single();
  if (error) lanzar(error);
  return data.id;
}

function filaLibro(input: LibroInput, sagaId: string | null) {
  return {
    titulo: input.titulo.trim(),
    autor: input.autor.trim() || null,
    saga_id: sagaId,
    orden_en_saga: sagaId ? input.orden : null,
    formato: input.formato,
  };
}

/**
 * Alta (§3.4): el libro nace *por leer*; si se eligió *leyendo* o *terminado* se crea la lectura
 * correspondiente y el servidor ajusta el estado.
 */
export async function crearLibro(
  input: LibroInput,
  lectura: LecturaInicial | null,
  client: Cliente = supabase,
): Promise<string> {
  const sagaId = await resolverSaga(input.saga, client);
  const { data, error } = await client
    .from('libros')
    .insert({ ...filaLibro(input, sagaId), estado: 'por_leer' })
    .select('id')
    .single();
  if (error) lanzar(error);
  if (lectura) {
    const { error: e2 } = await client.from('lecturas').insert({ libro_id: data.id, ...lectura });
    if (e2) lanzar(e2);
  }
  return data.id;
}

export async function actualizarLibro(
  id: string,
  input: LibroInput & { estado?: EstadoLibro },
  client: Cliente = supabase,
): Promise<void> {
  const sagaId = await resolverSaga(input.saga, client);
  const fila = { ...filaLibro(input, sagaId), ...(input.estado ? { estado: input.estado } : {}) };
  const { error } = await client.from('libros').update(fila).eq('id', id);
  if (error) lanzar(error);
}

export async function borrarLibro(
  id: string,
  portada: string | null,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('libros').delete().eq('id', id);
  if (error) lanzar(error);
  if (esPortadaSubida(portada))
    await client.storage.from(BUCKET_PORTADAS).remove([rutaStorage(portada)]);
}

export async function puntuarLibro(
  id: string,
  puntuacion: number | null,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('libros').update({ puntuacion }).eq('id', id);
  if (error) lanzar(error);
}

export async function guardarReflexionLibro(
  id: string,
  reflexion: string,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client
    .from('libros')
    .update({ reflexion_general: reflexion.trim() || null })
    .eq('id', id);
  if (error) lanzar(error);
}

// ───────────────────────────── lecturas ─────────────────────────────

export interface LecturaInput {
  estado: EstadoLectura;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  precision_fecha: PrecisionFecha;
  reflexion: string | null;
}

/** "Empezar a leer" / "Releer": nueva lectura en curso con fecha de hoy. */
export async function empezarLectura(libroId: string, client: Cliente = supabase): Promise<void> {
  const { error } = await client.from('lecturas').insert({
    libro_id: libroId,
    estado: 'en_curso',
    fecha_inicio: hoyIso(),
    precision_fecha: 'dia',
  });
  if (error) lanzar(error);
}

export async function crearLectura(
  libroId: string,
  input: LecturaInput,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('lecturas').insert({ libro_id: libroId, ...input });
  if (error) lanzar(error);
}

export async function actualizarLectura(
  id: string,
  input: Partial<LecturaInput>,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('lecturas').update(input).eq('id', id);
  if (error) lanzar(error);
}

export async function borrarLectura(id: string, client: Cliente = supabase): Promise<void> {
  const { error } = await client.from('lecturas').delete().eq('id', id);
  if (error) lanzar(error);
}

// ───────────────────────────── sagas ─────────────────────────────

interface SagaConLibros extends SagaDetalle {
  libros: { estado: string; deleted_at: string | null; origen: string }[];
}

export async function listarSagas(client: Cliente = supabase): Promise<SagaResumen[]> {
  const { data, error } = await client
    .from('sagas')
    .select(
      'id, nombre, autor, total_libros, puntuacion, reflexion, libros(estado, deleted_at, origen)',
    )
    .eq('origen', 'usuario')
    .is('deleted_at', null)
    .order('nombre')
    .overrideTypes<SagaConLibros[], { merge: false }>();
  if (error) lanzar(error);
  return (data ?? []).map(({ libros, ...s }) => {
    const vivos = libros.filter((l) => !l.deleted_at && l.origen === 'usuario');
    return {
      ...s,
      libros: vivos.length,
      terminados: vivos.filter((l) => l.estado === 'terminado').length,
      leyendo: vivos.filter((l) => l.estado === 'leyendo').length,
    };
  });
}

export async function obtenerSaga(id: string, client: Cliente = supabase): Promise<SagaDetalle> {
  const { data, error } = await client
    .from('sagas')
    .select('id, nombre, autor, total_libros, puntuacion, reflexion')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) lanzar(error);
  if (!data) throw new CajonError('Esa saga no está en tu bitácora.', 'no_encontrado');
  return data;
}

export type SagaInput = Pick<SagaDetalle, 'nombre' | 'autor' | 'total_libros'>;

export async function crearSaga(input: SagaInput, client: Cliente = supabase): Promise<string> {
  const { data, error } = await client
    .from('sagas')
    .insert({ ...input, nombre: input.nombre.trim(), autor: input.autor?.trim() || null })
    .select('id')
    .single();
  if (error) lanzar(error);
  return data.id;
}

export async function actualizarSaga(
  id: string,
  cambios: Partial<Omit<SagaDetalle, 'id'>>,
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.from('sagas').update(cambios).eq('id', id);
  if (error) lanzar(error);
}

/** Los libros se conservan sin saga y los personajes de la saga pasan a un libro (RPC). */
export async function borrarSaga(id: string, client: Cliente = supabase): Promise<void> {
  const { error } = await client.rpc('borrar_saga', { p_saga: id });
  if (error) lanzar(error);
}

export async function reordenarSaga(
  sagaId: string,
  orden: readonly { id: string; orden: number }[],
  client: Cliente = supabase,
): Promise<void> {
  const { error } = await client.rpc('reordenar_saga', {
    p_saga: sagaId,
    p_libros: orden.map((o) => o.id),
    p_ordenes: orden.map((o) => o.orden),
  });
  if (error) lanzar(error);
}

// ───────────────────────────── citas del libro / de la saga ─────────────────────────────

interface RpcBuscarCitas {
  rpc(
    fn: 'buscar_citas',
    args: ReturnType<typeof paramsDeFiltros>,
  ): PromiseLike<{ data: CitaFila[] | null; error: PostgrestError | null }>;
}

/** Hasta 500 citas del libro o de la saga (una estantería personal no llega a tanto). */
export async function citasDe(
  filtro: { libroId: string } | { sagaId: string },
  client: Cliente = supabase,
): Promise<CitaFila[]> {
  const filtros = {
    ...FILTROS_VACIOS,
    origen: 'todas' as const,
    libroId: 'libroId' in filtro ? filtro.libroId : null,
    sagaId: 'sagaId' in filtro ? filtro.sagaId : null,
  };
  const { data, error } = await (client as unknown as RpcBuscarCitas).rpc(
    'buscar_citas',
    paramsDeFiltros(filtros, 0, 500),
  );
  if (error) lanzar(error);
  return (data ?? []).map((f) => ({ ...f, categorias: f.categorias ?? [] }));
}
