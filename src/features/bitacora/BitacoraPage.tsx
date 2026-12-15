import { Books, MagnifyingGlass, Plus, Rows, SquaresFour } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { PageHeader } from '@/components/PageHeader';
import { Paper } from '@/components/Paper';
import { PaperInput } from '@/components/PaperInput';
import { Sheet } from '@/components/Sheet';
import { cn } from '@/lib/cn';
import { toast } from '@/stores/toast';
import { mensajeDeError } from './api';
import { EstrellasFijas } from './components/Estrellas';
import { Lomo, PortadaLibro } from './components/Portada';
import { useEstanteUi, type Segmento } from './estante';
import { useCrearSaga, useEstante, useSagasResumen } from './hooks';
import {
  ORDENES,
  PESTANAS,
  estadoSaga,
  filtrarEstante,
  formatearOrden,
  periodoCorto,
  progresoSaga,
  tonoLomo,
} from './reglas';
import type { LibroEstante, SagaResumen } from './tipos';

const SEGMENTOS: { id: Segmento; etiqueta: string }[] = [
  { id: 'libros', etiqueta: 'Libros' },
  { id: 'sagas', etiqueta: 'Sagas' },
];

/** Bitácora: estantería (grilla de portadas o filas tipo lomo) y sagas. */
export function BitacoraPage() {
  const segmento = useEstanteUi((s) => s.segmento);
  const set = useEstanteUi((s) => s.set);
  const [nuevaSaga, setNuevaSaga] = useState(false);

  return (
    <main className="mx-auto max-w-content px-screen pb-8">
      <PageHeader
        title="Bitácora"
        action={
          segmento === 'libros' ? (
            <Link
              to="/libros/nuevo"
              aria-label="Nuevo libro"
              className="grid size-11 place-items-center rounded-full text-laton-400"
            >
              <Plus size={24} weight="light" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              aria-label="Nueva saga"
              onClick={() => setNuevaSaga(true)}
              className="grid size-11 place-items-center rounded-full text-laton-400"
            >
              <Plus size={24} weight="light" aria-hidden="true" />
            </button>
          )
        }
      />

      <div
        role="group"
        aria-label="Ver"
        className="mb-3 grid grid-cols-2 gap-1 rounded-field bg-noche-800 p-1"
      >
        {SEGMENTOS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={segmento === s.id}
            onClick={() => set({ segmento: s.id })}
            className={cn(
              'min-h-11 rounded-control px-2 text-body-sm',
              segmento === s.id ? 'bg-laton-400 font-bold text-noche-900' : 'text-bruma-300',
            )}
          >
            {s.etiqueta}
          </button>
        ))}
      </div>

      {segmento === 'libros' ? <Libros /> : <Sagas />}
      <NuevaSagaSheet open={nuevaSaga} onClose={() => setNuevaSaga(false)} />
    </main>
  );
}

// ───────────────────────────── libros ─────────────────────────────

function Libros() {
  const { pestana, orden, vista, q, set } = useEstanteUi();
  const estante = useEstante();
  const todos = estante.data ?? [];
  const libros = filtrarEstante(todos, { pestana, q, orden });

  return (
    <>
      <div className="relative mb-2">
        <label htmlFor="buscar-libros" className="sr-only">
          Buscar por título, autor o saga
        </label>
        <MagnifyingGlass
          size={20}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-bruma-300"
        />
        <input
          id="buscar-libros"
          type="search"
          value={q}
          onChange={(e) => set({ q: e.target.value })}
          placeholder="Título, autor o saga"
          className="min-h-12 w-full rounded-field border border-noche-400 bg-noche-800 py-2 pr-3 pl-10 text-body text-marfil-100 placeholder:text-bruma-300"
        />
      </div>

      <div
        role="group"
        aria-label="Estado"
        className="-mx-screen mb-1 flex gap-2 overflow-x-auto px-screen [mask-image:linear-gradient(to_right,black_88%,transparent)]"
      >
        {PESTANAS.map((p) => (
          <Chip key={p.id} selected={pestana === p.id} onToggle={() => set({ pestana: p.id })}>
            {p.etiqueta}
          </Chip>
        ))}
      </div>

      <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor="orden-estante" className="text-caption text-bruma-300">
            Orden
          </label>
          <select
            id="orden-estante"
            value={orden}
            onChange={(e) => set({ orden: e.target.value as typeof orden })}
            className="min-h-11 rounded-field border border-noche-400 bg-noche-800 px-2 text-body-sm text-marfil-100"
          >
            {ORDENES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div role="group" aria-label="Vista" className="flex">
          {(
            [
              ['grilla', 'Portadas', SquaresFour],
              ['filas', 'Lomos', Rows],
            ] as const
          ).map(([id, etiqueta, Icono]) => (
            <button
              key={id}
              type="button"
              aria-label={etiqueta}
              aria-pressed={vista === id}
              onClick={() => set({ vista: id })}
              className={cn(
                'grid size-11 place-items-center rounded-full',
                vista === id ? 'text-laton-400' : 'text-bruma-300',
              )}
            >
              <Icono size={24} weight={vista === id ? 'fill' : 'light'} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {estante.isSuccess && `${libros.length} ${libros.length === 1 ? 'libro' : 'libros'}`}
      </p>

      {estante.isPending ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Desempolvando la estantería…
        </p>
      ) : estante.isError ? (
        <Paper seed="estante-error" className="mx-auto max-w-sm text-center">
          <p className="font-quote text-q-body text-tinta-900">
            La estantería no quiso abrirse. {mensajeDeError(estante.error)}
          </p>
          <Button
            variant="secondary"
            surface="paper"
            compact
            className="mt-4"
            onClick={() => void estante.refetch()}
          >
            Intentar de nuevo
          </Button>
        </Paper>
      ) : todos.length === 0 ? (
        <Vacio />
      ) : libros.length === 0 ? (
        <p className="mt-6 text-center text-body text-bruma-300">Ningún libro coincide con eso.</p>
      ) : vista === 'grilla' ? (
        <Grilla libros={libros} />
      ) : (
        <Filas libros={libros} />
      )}
    </>
  );
}

function Grilla({ libros }: { libros: LibroEstante[] }) {
  return (
    <ul aria-label="Libros" className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4">
      {libros.map((l) => (
        <li key={l.id}>
          <Link to={`/libros/${l.id}`} className="group block rounded-paper">
            <div className="transition-transform duration-(--dur-s) ease-standard group-hover:-translate-y-0.5">
              <PortadaLibro src={l.portada_src} titulo={l.titulo} compacto />
            </div>
            <p className="mt-1.5 line-clamp-2 text-caption text-marfil-100">{l.titulo}</p>
            {l.puntuacion !== null && (
              <EstrellasFijas valor={l.puntuacion} tamano={11} className="text-laton-400" />
            )}
            {l.estado === 'leyendo' && <p className="text-caption text-laton-400">Leyendo</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const FRANJA = ['bg-lomo-0', 'bg-lomo-1', 'bg-lomo-2', 'bg-lomo-3', 'bg-lomo-4', 'bg-lomo-5'];

function Filas({ libros }: { libros: LibroEstante[] }) {
  return (
    <ul aria-label="Libros" className="flex flex-col gap-3">
      {libros.map((l) => {
        const periodo =
          l.estado === 'leyendo'
            ? `leyendo desde ${periodoCorto(l.inicio_en_curso, l.inicio_en_curso) ?? 'hace poco'}`
            : periodoCorto(null, l.ultima_lectura);
        const orden = formatearOrden(l.orden_en_saga);
        return (
          <li key={l.id}>
            <Link to={`/libros/${l.id}`} className="block">
              <Paper seed={`fila-${l.id}`} padded={false}>
                <div className="flex">
                  <span
                    aria-hidden="true"
                    className={cn('w-1.5 shrink-0', FRANJA[tonoLomo(l.titulo)])}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-4 py-3">
                    <p className="font-quote text-[1.0625rem] leading-snug font-semibold text-tinta-900">
                      {l.titulo}
                    </p>
                    {(l.autor || l.saga_nombre) && (
                      <p className="truncate text-body-sm text-sepia-700">
                        {[l.autor, l.saga_nombre && `${l.saga_nombre}${orden ? ` ${orden}` : ''}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    <p className="flex flex-wrap items-center gap-x-2 text-body-sm text-sepia-700">
                      {l.puntuacion !== null && <EstrellasFijas valor={l.puntuacion} tamano={14} />}
                      {l.veces_leido > 1 && <span>leído {l.veces_leido} veces</span>}
                      {l.estado === 'por_leer' && <span>por leer</span>}
                      {periodo && <span>{periodo}</span>}
                    </p>
                  </div>
                </div>
              </Paper>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Vacio() {
  return (
    <Paper seed="estante-vacio" className="mx-auto mt-4 max-w-sm">
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <Books size={32} weight="light" className="text-laton-600" aria-hidden="true" />
        <p className="font-quote text-q-body text-tinta-900">
          La estantería espera sus primeros lomos.
        </p>
        <p aria-hidden="true" className="text-laton-600">
          —✦—
        </p>
        <Link
          to="/libros/nuevo"
          className="inline-flex min-h-12 items-center rounded-control bg-laton-400 px-5 text-label text-noche-900"
        >
          Agregar mi primer libro
        </Link>
      </div>
    </Paper>
  );
}

// ───────────────────────────── sagas ─────────────────────────────

const ETIQUETA_SAGA = { sin_empezar: 'Sin empezar', en_curso: 'En curso', completa: 'Completa' };

function Sagas() {
  const sagas = useSagasResumen();
  if (sagas.isPending)
    return (
      <p role="status" className="mt-6 text-center text-body text-bruma-300">
        Buscando las sagas…
      </p>
    );
  if (sagas.isError)
    return (
      <p role="alert" className="mt-6 text-center text-body text-error-noche">
        {mensajeDeError(sagas.error)}
      </p>
    );
  if (sagas.data.length === 0)
    return (
      <Paper seed="sagas-vacio" className="mx-auto mt-4 max-w-sm text-center">
        <p className="font-quote text-q-body text-tinta-900">
          Todavía no hay sagas. Se crean al cargar un libro o con el «+» de arriba.
        </p>
      </Paper>
    );
  return (
    <ul aria-label="Sagas" className="flex flex-col gap-3">
      {sagas.data.map((s) => (
        <li key={s.id}>
          <FilaSaga saga={s} />
        </li>
      ))}
    </ul>
  );
}

function FilaSaga({ saga }: { saga: SagaResumen }) {
  const p = progresoSaga(saga);
  return (
    <Link to={`/sagas/${saga.id}`} className="block">
      <Paper seed={`saga-${saga.id}`} padded={false}>
        <div className="flex gap-3 px-4 py-3">
          <div className="w-10 shrink-0">
            <Lomo titulo={saga.nombre} compacto className="p-0 [&>span:last-child]:hidden" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="font-quote text-[1.0625rem] font-semibold text-tinta-900">
              {saga.nombre}
            </p>
            {saga.autor && <p className="text-body-sm text-sepia-700">{saga.autor}</p>}
            <div
              role="progressbar"
              aria-label={`Progreso de ${saga.nombre}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(p.fraccion * 100)}
              aria-valuetext={p.texto}
              className="h-1 overflow-hidden rounded-pill bg-papel-300"
            >
              <div className="h-full bg-laton-600" style={{ width: `${p.fraccion * 100}%` }} />
            </div>
            <p className="text-caption text-sepia-700">
              {p.texto} · {ETIQUETA_SAGA[estadoSaga(saga)]}
            </p>
          </div>
        </div>
      </Paper>
    </Link>
  );
}

function NuevaSagaSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [nombre, setNombre] = useState('');
  const [autor, setAutor] = useState('');
  const [total, setTotal] = useState('');
  const [intentado, setIntentado] = useState(false);
  const crear = useCrearSaga();
  const totalNum = total.trim() ? Number(total) : null;
  const errorNombre = intentado && !nombre.trim() ? 'La saga necesita un nombre.' : undefined;
  const errorTotal =
    totalNum !== null && (!Number.isInteger(totalNum) || totalNum < 1)
      ? 'Un número entero, 1 o más.'
      : undefined;

  const cerrar = () => {
    setNombre('');
    setAutor('');
    setTotal('');
    setIntentado(false);
    crear.reset();
    onClose();
  };

  return (
    <Sheet open={open} onClose={cerrar} title="Nueva saga">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setIntentado(true);
          if (!nombre.trim() || errorTotal) return;
          crear.mutate(
            { nombre, autor, total_libros: totalNum },
            {
              onSuccess: () => {
                toast('Saga creada', 'success');
                cerrar();
              },
            },
          );
        }}
      >
        <Paper seed="nueva-saga" flat>
          <div className="flex flex-col gap-4">
            <PaperInput
              label="Nombre *"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              error={errorNombre}
              maxLength={300}
            />
            <PaperInput
              label="Autor"
              value={autor}
              onChange={(e) => setAutor(e.target.value)}
              maxLength={200}
            />
            <PaperInput
              label="Cantidad de libros (opcional)"
              hint="Para mostrar el progreso, por ejemplo 3 de 5."
              inputMode="numeric"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              error={errorTotal}
              maxLength={3}
            />
            {crear.isError && (
              <p role="alert" className="text-body-sm text-error-papel">
                {mensajeDeError(crear.error)}
              </p>
            )}
          </div>
        </Paper>
        <Button type="submit" block className="mt-4" disabled={crear.isPending}>
          {crear.isPending ? 'Creando…' : 'Crear saga'}
        </Button>
      </form>
    </Sheet>
  );
}
