import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCola } from '@/features/citas/cola';
import { claves as clavesCitas } from '@/features/citas/hooks';
import { aplicarALista } from '@/features/citas/pendientes';
import { FILTROS_VACIOS, type CitaFila, type FiltrosCitas } from '@/features/citas/tipos';
import {
  VIGENCIA_PORTADA_S,
  actualizarLectura,
  actualizarLibro,
  actualizarSaga,
  borrarLectura,
  borrarLibro,
  borrarSaga,
  cambiarPortadaUrl,
  citasDe,
  crearLectura,
  crearLibro,
  crearSaga,
  empezarLectura,
  guardarReflexionLibro,
  listarEstante,
  listarSagas,
  obtenerLibro,
  obtenerSaga,
  puntuarLibro,
  reordenarSaga,
  subirPortada,
  type LecturaInicial,
  type LecturaInput,
  type LibroInput,
  type SagaInput,
} from './api';
import { comprimirPortada } from './portada';
import type { EstadoLibro, SagaDetalle } from './tipos';

export const claves = {
  bitacora: ['bitacora'] as const,
  estante: ['bitacora', 'estante'] as const,
  libro: (id: string) => ['bitacora', 'libro', id] as const,
  sagas: ['bitacora', 'sagas'] as const,
  saga: (id: string) => ['bitacora', 'saga', id] as const,
  citasLibro: (id: string) => ['citas', 'de-libro', id] as const,
  citasSaga: (id: string) => ['citas', 'de-saga', id] as const,
};

/** Las URLs firmadas vencen en un día: se refrescan bastante antes. */
const STALE_CON_PORTADAS = Math.min(30 * 60_000, (VIGENCIA_PORTADA_S * 1000) / 4);

/** Todo lo de la bitácora y los libros que usa el cajón (combobox, filtros). */
function invalidar(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: claves.bitacora });
  void qc.invalidateQueries({ queryKey: clavesCitas.libros });
  void qc.invalidateQueries({ queryKey: clavesCitas.sagas });
}

export function useEstante() {
  return useQuery({
    queryKey: claves.estante,
    queryFn: () => listarEstante(),
    staleTime: STALE_CON_PORTADAS,
  });
}

export function useLibro(id: string) {
  return useQuery({
    queryKey: claves.libro(id),
    queryFn: () => obtenerLibro(id),
    enabled: Boolean(id),
    staleTime: STALE_CON_PORTADAS,
  });
}

export function useSagasResumen() {
  return useQuery({ queryKey: claves.sagas, queryFn: () => listarSagas() });
}

export function useSaga(id: string) {
  return useQuery({
    queryKey: claves.saga(id),
    queryFn: () => obtenerSaga(id),
    enabled: Boolean(id),
  });
}

/** Suma los cambios de citas que todavía no subieron. */
function useConPendientes<Q extends { data: CitaFila[] | undefined }>(
  query: Q,
  filtros: Partial<FiltrosCitas>,
) {
  const ops = useCola((s) => s.ops);
  const { data } = query;
  return {
    ...query,
    data: data && aplicarALista(data, 0, ops, { ...FILTROS_VACIOS, ...filtros }).filas,
  };
}

export function useCitasDeLibro(id: string) {
  const query = useQuery({
    queryKey: claves.citasLibro(id),
    queryFn: () => citasDe({ libroId: id }),
    enabled: Boolean(id),
  });
  return useConPendientes(query, { libroId: id });
}

export function useCitasDeSaga(id: string) {
  const query = useQuery({
    queryKey: claves.citasSaga(id),
    queryFn: () => citasDe({ sagaId: id }),
    enabled: Boolean(id),
  });
  return useConPendientes(query, { sagaId: id });
}

// ───────────────────────────── mutaciones ─────────────────────────────

function useMutacion<A, R>(fn: (args: A) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => invalidar(qc) });
}

export function useCrearLibro() {
  return useMutacion(
    ({
      input,
      lectura,
      portada,
    }: {
      input: LibroInput;
      lectura: LecturaInicial | null;
      portada?: PortadaNueva;
    }) =>
      crearLibro(input, lectura).then(async (id) => {
        if (portada) await aplicarPortada(id, null, portada);
        return id;
      }),
  );
}

export function useActualizarLibro(id: string) {
  return useMutacion(
    ({
      input,
      portada,
      portadaAnterior,
    }: {
      input: LibroInput & { estado?: EstadoLibro };
      portada?: PortadaNueva;
      portadaAnterior: string | null;
    }) =>
      actualizarLibro(id, input).then(async () => {
        if (portada) await aplicarPortada(id, portadaAnterior, portada);
      }),
  );
}

export function useBorrarLibro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, portada }: { id: string; portada: string | null }) =>
      borrarLibro(id, portada),
    onSuccess: (_r, { id }) => {
      qc.removeQueries({ queryKey: claves.libro(id) });
      invalidar(qc);
    },
  });
}

export function usePuntuar(id: string) {
  return useMutacion((valor: number | null) => puntuarLibro(id, valor));
}

export function useReflexionLibro(id: string) {
  return useMutacion((texto: string) => guardarReflexionLibro(id, texto));
}

export function useEmpezarLectura(id: string) {
  return useMutacion(() => empezarLectura(id));
}

export function useCrearLectura(libroId: string) {
  return useMutacion((input: LecturaInput) => crearLectura(libroId, input));
}

export function useActualizarLectura() {
  return useMutacion(({ id, input }: { id: string; input: Partial<LecturaInput> }) =>
    actualizarLectura(id, input),
  );
}

export function useBorrarLectura() {
  return useMutacion((id: string) => borrarLectura(id));
}

export function useCrearSaga() {
  return useMutacion((input: SagaInput) => crearSaga(input));
}

export function useActualizarSaga(id: string) {
  return useMutacion((cambios: Partial<Omit<SagaDetalle, 'id'>>) => actualizarSaga(id, cambios));
}

export function useBorrarSaga() {
  return useMutacion((id: string) => borrarSaga(id));
}

export function useReordenarSaga(id: string) {
  return useMutacion((orden: { id: string; orden: number }[]) => reordenarSaga(id, orden));
}

// ───────────────────────────── portada ─────────────────────────────

/** Lo que eligió la persona en el selector de portada. */
export type PortadaNueva =
  { tipo: 'archivo'; archivo: Blob } | { tipo: 'url'; url: string } | { tipo: 'quitar' };

async function aplicarPortada(libroId: string, anterior: string | null, p: PortadaNueva) {
  if (p.tipo === 'archivo') {
    const imagen = await comprimirPortada(p.archivo);
    await subirPortada(libroId, imagen, anterior);
    return;
  }
  await cambiarPortadaUrl(libroId, anterior, p.tipo === 'url' ? p.url.trim() : null);
}
