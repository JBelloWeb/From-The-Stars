import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  TAMANO_PAGINA,
  actualizarMarcas,
  agruparCategorias,
  borrarCita,
  buscarCitas,
  buscarLibros,
  crearLibro,
  crearPersonaje,
  guardarCita,
  importarCitas,
  listarCategorias,
  listarLibros,
  listarPersonajes,
  listarSagas,
  obtenerCita,
  reintentarPendientes,
  type NuevoLibro,
  type PlanImportacion,
} from './api';
import type { CitaInput, FiltrosCitas, Libro } from './tipos';

export const claves = {
  citas: ['citas'] as const,
  lista: (f: FiltrosCitas) => ['citas', 'lista', f] as const,
  detalle: (id: string) => ['citas', 'detalle', id] as const,
  categorias: ['categorias'] as const,
  libros: ['libros'] as const,
  librosBusqueda: (q: string) => ['libros', 'busqueda', q] as const,
  sagas: ['sagas'] as const,
  personajes: (libroId: string | null) => ['personajes', libroId] as const,
};

/** Refresca listado y detalle cuando la IA terminó de etiquetar (en silencio). */
function alEtiquetar(qc: QueryClient, asignacion: Promise<boolean> | null) {
  void asignacion?.then((ok) => {
    if (ok) void qc.invalidateQueries({ queryKey: claves.citas });
  });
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
  return useInfiniteQuery({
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
}

export function useCita(id: string | undefined) {
  return useQuery({
    queryKey: claves.detalle(id ?? ''),
    queryFn: () => obtenerCita(id!),
    enabled: Boolean(id),
  });
}

export function useCategorias() {
  const query = useQuery({
    queryKey: claves.categorias,
    queryFn: () => listarCategorias(),
    staleTime: 10 * 60_000,
  });
  return { ...query, grupos: query.data ? agruparCategorias(query.data) : [] };
}

export function useBuscarLibros(q: string) {
  const debounced = useDebounced(q.trim(), 250);
  return useQuery({
    queryKey: claves.librosBusqueda(debounced),
    queryFn: () => buscarLibros(debounced),
    staleTime: 60_000,
  });
}

export function useLibros(enabled = true) {
  return useQuery({
    queryKey: claves.libros,
    queryFn: () => listarLibros(),
    staleTime: 60_000,
    enabled,
  });
}

export function useSagas(enabled = true) {
  return useQuery({
    queryKey: claves.sagas,
    queryFn: () => listarSagas(),
    staleTime: 60_000,
    enabled,
  });
}

export function usePersonajes(libro: Pick<Libro, 'id' | 'saga_id'> | null) {
  return useQuery({
    queryKey: [...claves.personajes(libro?.id ?? null), libro?.saga_id ?? null],
    queryFn: () => listarPersonajes(libro!),
    enabled: Boolean(libro),
    staleTime: 60_000,
  });
}

export function useCrearLibro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nuevo: NuevoLibro) => crearLibro(nuevo),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: claves.libros });
      void qc.invalidateQueries({ queryKey: claves.sagas });
    },
  });
}

export function useCrearPersonaje() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ nombre, libro }: { nombre: string; libro: Pick<Libro, 'id' | 'saga_id'> }) =>
      crearPersonaje(nombre, libro),
    onSuccess: (_p, { libro }) => {
      void qc.invalidateQueries({ queryKey: claves.personajes(libro.id) });
    },
  });
}

export function useGuardarCita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: CitaInput; id?: string; categoriasPrevias?: string[] }) =>
      guardarCita(args.input, { id: args.id, categoriasPrevias: args.categoriasPrevias }),
    onSuccess: ({ asignacion }) => {
      void qc.invalidateQueries({ queryKey: claves.citas });
      alEtiquetar(qc, asignacion);
    },
  });
}

export function useMarcas(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (marcas: { favorita?: boolean; excluir_de_cartas?: boolean }) =>
      actualizarMarcas(id, marcas),
    onSuccess: () => void qc.invalidateQueries({ queryKey: claves.citas }),
  });
}

export function useBorrarCita() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => borrarCita(id),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: claves.detalle(id) });
      void qc.invalidateQueries({ queryKey: claves.citas });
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
