import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  CajonError,
  MENSAJE_DUPLICADA,
  TAMANO_PAGINA,
  agruparCategorias,
  buscarCitas,
  buscarLibros,
  importarCitas,
  listarCategorias,
  listarLibros,
  listarPersonajes,
  listarSagas,
  listarTodosLosPersonajes,
  obtenerCita,
  reintentarPendientes,
  type NuevoLibro,
  type PlanImportacion,
  type ResultadoGuardado,
} from './api';
import { descartarHechas, registrar, useCola, type Fin } from './cola';
import { aInput, vistaDeCita, type CitaFormState } from './formulario';
import { normalizarTexto } from './importar';
import {
  aplicarAFila,
  aplicarALista,
  filasEnCache,
  librosPendientes,
  personajesPendientes,
  sumar,
  yaEsta,
} from './pendientes';
import type { Categoria, CitaFila, FiltrosCitas, Libro, Personaje, Saga } from './tipos';

export const claves = {
  citas: ['citas'] as const,
  lista: (f: FiltrosCitas) => ['citas', 'lista', f] as const,
  detalle: (id: string) => ['citas', 'detalle', id] as const,
  categorias: ['categorias'] as const,
  libros: ['libros'] as const,
  librosBusqueda: (q: string) => ['libros', 'busqueda', q] as const,
  sagas: ['sagas'] as const,
  personajes: (libroId: string | null) => ['personajes', libroId] as const,
  todosLosPersonajes: ['personajes', 'todos'] as const,
};

/** Refresca listado y detalle cuando la IA terminó de etiquetar (en silencio). */
function alEtiquetar(qc: QueryClient, asignacion: Promise<boolean> | null) {
  void asignacion?.then((ok) => {
    if (ok) void qc.invalidateQueries({ queryKey: claves.citas });
  });
}

const useOps = () => useCola((s) => s.ops);

/** Vuelve a pedir lo que cambió y recién entonces deja de mostrar la copia del dispositivo. */
export async function refrescar(qc: QueryClient): Promise<void> {
  const hechas = useCola.getState().ops.filter((o) => o.hecha);
  const tipos = new Set(hechas.map((o) => o.datos.tipo));
  const cambio: (readonly string[])[] = [claves.citas];
  if (tipos.has('libro')) cambio.push(claves.libros, claves.sagas);
  if (tipos.has('personaje')) cambio.push(['personajes']);
  await Promise.all(cambio.map((queryKey) => qc.invalidateQueries({ queryKey })));
  descartarHechas(hechas.map((o) => o.clave));
}

export function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function useCitas(filtros: FiltrosCitas) {
  const ops = useOps();
  const query = useInfiniteQuery({
    queryKey: claves.lista(filtros),
    queryFn: ({ pageParam }) => buscarCitas(filtros, pageParam),
    initialPageParam: 0,
    getNextPageParam: (ultima) => {
      const siguiente = ultima.offset + TAMANO_PAGINA;
      return ultima.filas.length === TAMANO_PAGINA && siguiente < ultima.total
        ? siguiente
        : undefined;
    },
  });
  const lista = aplicarALista(
    query.data?.pages.flatMap((p) => p.filas) ?? [],
    query.data?.pages[0]?.total ?? 0,
    ops,
    filtros,
  );
  return { ...query, ...lista };
}

type EstadoCita =
  | { isPending: true; isLoadingError: false }
  | { isPending: false; isLoadingError: true; error: Error }
  | { isPending: false; isLoadingError: false; data: CitaFila };

/** Una cita con sus cambios sin subir. Sin conexión, sirve cualquier copia ya vista. */
export function useCita(id: string): EstadoCita {
  const qc = useQueryClient();
  const ops = useOps();
  const sinSubir = ops.some(
    ({ datos: d, hecha }) => !hecha && d.tipo === 'cita' && d.nueva && d.id === id,
  );
  const query = useQuery({
    queryKey: claves.detalle(id),
    queryFn: () => obtenerCita(id),
    enabled: Boolean(id) && !sinSubir,
  });
  const noEsta = query.error instanceof CajonError && query.error.code === 'no_encontrada';
  const fila = query.data ?? (noEsta ? undefined : filasEnCache(qc).find((f) => f.id === id));
  // Mientras se quema, la pantalla la sigue mostrando hasta volver al cajón.
  const data = aplicarAFila(
    fila,
    id,
    ops.filter((o) => o.datos.tipo !== 'borrar'),
  );
  if (data) return { isPending: false, isLoadingError: false, data };
  if (query.isLoadingError) return { isPending: false, isLoadingError: true, error: query.error };
  return { isPending: true, isLoadingError: false };
}

export function useCategorias() {
  const query = useQuery({
    queryKey: claves.categorias,
    queryFn: () => listarCategorias(),
    staleTime: 10 * 60_000,
  });
  return { ...query, grupos: query.data ? agruparCategorias(query.data) : [] };
}

const buscarEn = (libros: Libro[], q: string) => {
  const clave = normalizarTexto(q);
  return libros.filter((l) => normalizarTexto(`${l.titulo} ${l.autor ?? ''}`).includes(clave));
};

export function useBuscarLibros(q: string) {
  const debounced = useDebounced(q.trim(), 250);
  const ops = useOps();
  const todos = useQuery({ ...opcionesLibros, enabled: false });
  const query = useQuery({
    queryKey: claves.librosBusqueda(debounced),
    queryFn: () => buscarLibros(debounced),
    staleTime: 60_000,
  });
  // Mientras no responde el servidor (o sin conexión) se busca en los libros ya guardados.
  const libros = query.data ?? buscarEn(todos.data ?? [], debounced).slice(0, 20);
  return { ...query, data: sumar(libros, buscarEn(librosPendientes(ops), debounced)) };
}

const opcionesLibros = {
  queryKey: claves.libros,
  queryFn: () => listarLibros(),
  staleTime: 60_000,
};

export function useLibros(enabled = true) {
  const ops = useOps();
  const query = useQuery({ ...opcionesLibros, enabled });
  return { ...query, data: query.data && sumar(query.data, librosPendientes(ops)) };
}

export function useSagas(enabled = true) {
  return useQuery({
    queryKey: claves.sagas,
    queryFn: () => listarSagas(),
    staleTime: 60_000,
    enabled,
  });
}

const opcionesPersonajes = {
  queryKey: claves.todosLosPersonajes,
  queryFn: () => listarTodosLosPersonajes(),
  staleTime: 60_000,
};

export const useTodosLosPersonajes = () => useQuery(opcionesPersonajes);

export function usePersonajes(libro: Pick<Libro, 'id' | 'saga_id'> | null) {
  const ops = useOps();
  const todos = useQuery({ ...opcionesPersonajes, enabled: false });
  const query = useQuery({
    queryKey: [...claves.personajes(libro?.id ?? null), libro?.saga_id ?? null],
    queryFn: () => listarPersonajes(libro!),
    enabled: Boolean(libro),
    staleTime: 60_000,
  });
  const suyo = (p: Personaje) =>
    libro !== null &&
    (p.libro_id === libro.id || (libro.saga_id !== null && p.saga_id === libro.saga_id));
  return {
    ...query,
    data: sumar(
      query.data ?? (todos.data ?? []).filter(suyo),
      personajesPendientes(ops).filter(suyo),
    ),
  };
}

// ───────────────────────────── mutaciones (pasan por la cola) ─────────────────────────────

const valorO = <T>(fin: Fin, local: T): T => (fin.estado === 'guardada' ? (fin.valor as T) : local);

export function useCrearLibro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (nuevo: NuevoLibro): Promise<Libro> => {
      const saga = nuevo.saga?.trim() || null;
      const conocida = saga
        ? qc
            .getQueryData<Saga[]>(claves.sagas)
            ?.find((s) => normalizarTexto(s.nombre) === normalizarTexto(saga))
        : undefined;
      const libro: Libro = {
        id: crypto.randomUUID(),
        titulo: nuevo.titulo.trim(),
        autor: nuevo.autor.trim(),
        saga_id: conocida?.id ?? null,
        saga_nombre: conocida?.nombre ?? saga,
        origen: 'usuario',
      };
      return valorO(await registrar({ tipo: 'libro', libro, saga }), libro);
    },
    onSuccess: () => void refrescar(qc),
  });
}

export function useCrearPersonaje() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      nombre,
      libro: { id, saga_id },
    }: {
      nombre: string;
      libro: Pick<Libro, 'id' | 'saga_id'>;
    }): Promise<Personaje> => {
      const personaje: Personaje = {
        id: crypto.randomUUID(),
        nombre: nombre.trim(),
        libro_id: saga_id ? null : id,
        saga_id,
      };
      const fin = await registrar({ tipo: 'personaje', personaje, libro: { id, saga_id } });
      return valorO(fin, personaje);
    },
    onSuccess: () => void refrescar(qc),
  });
}

/** Alta (sin `previa`) o edición de una cita propia. */
export function useGuardarCita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ estado, previa }: { estado: CitaFormState; previa?: CitaFila }) => {
      const id = previa?.id ?? crypto.randomUUID();
      if (!navigator.onLine && yaEsta(estado.texto, id, qc, useCola.getState().ops)) {
        throw new CajonError(MENSAJE_DUPLICADA, '23505');
      }
      return registrar({
        tipo: 'cita',
        id,
        nueva: !previa,
        input: aInput(estado),
        categoriasPrevias: previa?.categorias.map((k) => k.id) ?? [],
        vista: vistaDeCita(
          estado,
          id,
          qc.getQueryData<Categoria[]>(claves.categorias) ?? [],
          previa,
        ),
      });
    },
    onSuccess: (fin) => {
      void refrescar(qc);
      if (fin.estado === 'guardada') alEtiquetar(qc, (fin.valor as ResultadoGuardado).asignacion);
    },
  });
}

export function useMarcas(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (marcas: { favorita?: boolean; excluir_de_cartas?: boolean }) =>
      registrar({ tipo: 'marcas', id, marcas }),
    onSuccess: () => void refrescar(qc),
  });
}

export function useBorrarCita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => registrar({ tipo: 'borrar', id }),
    onSuccess: (fin, id) => {
      if (fin.estado === 'guardada') qc.removeQueries({ queryKey: claves.detalle(id) });
      void refrescar(qc);
    },
  });
}

export function useImportarCitas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (plan: PlanImportacion) => importarCitas(plan),
    onSuccess: ({ asignacion }) => {
      void qc.invalidateQueries({ queryKey: claves.citas });
      void qc.invalidateQueries({ queryKey: claves.libros });
      alEtiquetar(qc, asignacion);
    },
  });
}

/** Al abrir el cajón: reintenta (una vez por sesión) etiquetar las citas pendientes. */
export function useReintentoPendientes() {
  const qc = useQueryClient();
  useEffect(() => {
    void reintentarPendientes().then((ok) => {
      if (ok) void qc.invalidateQueries({ queryKey: claves.citas });
    });
  }, [qc]);
}
