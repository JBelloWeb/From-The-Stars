import { CaretDown, ClipboardText, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { PageHeader } from '@/components/PageHeader';
import { Paper } from '@/components/Paper';
import { QuoteCard } from '@/components/QuoteCard';
import { Sheet } from '@/components/Sheet';
import { cn } from '@/lib/cn';
import { mensajeDeError } from './api';
import { hayFiltros, useFiltrosCitas } from './filtros';
import { useCategorias, useCitas, useDebounced, useLibros, useReintentoPendientes } from './hooks';
import { normalizarTexto } from './importar';
import type { OrigenFiltro } from './tipos';

const SEGMENTOS: { origen: OrigenFiltro; label: string }[] = [
  { origen: 'usuario', label: 'Mis citas' },
  { origen: 'base', label: 'Biblioteca de las estrellas' },
];

/** Archivo de citas: segmento, buscador, chips de filtro y tarjetas de papel. */
export function CitasPage() {
  useReintentoPendientes();
  const filtros = useFiltrosCitas((s) => s.filtros);
  const libroTitulo = useFiltrosCitas((s) => s.libroTitulo);
  const setFiltros = useFiltrosCitas((s) => s.set);
  const setLibro = useFiltrosCitas((s) => s.setLibro);
  const limpiar = useFiltrosCitas((s) => s.limpiar);

  const [q, setQ] = useState(filtros.q);
  const qDebounced = useDebounced(q, 250);
  useEffect(() => {
    if (qDebounced !== useFiltrosCitas.getState().filtros.q) setFiltros({ q: qDebounced });
  }, [qDebounced, setFiltros]);

  const [libroSheet, setLibroSheet] = useState(false);
  const { data: categorias = [] } = useCategorias();
  const citas = useCitas(filtros);
  const filas = citas.data?.pages.flatMap((p) => p.filas) ?? [];
  const total = citas.data?.pages[0]?.total ?? 0;
  const propias = filtros.origen === 'usuario';

  const toggleCategoria = (id: string, on: boolean) =>
    setFiltros({
      categorias: on ? [...filtros.categorias, id] : filtros.categorias.filter((c) => c !== id),
    });

  return (
    <main className="mx-auto max-w-content px-screen">
      <PageHeader
        title="Citas"
        action={
          <div className="flex items-center">
            <Link
              to="/citas/importar"
              aria-label="Importar citas"
              className="grid size-11 place-items-center rounded-full text-laton-400"
            >
              <ClipboardText size={24} weight="light" aria-hidden="true" />
            </Link>
            <Link
              to="/citas/nueva"
              aria-label="Nueva cita"
              className="grid size-11 place-items-center rounded-full text-laton-400"
            >
              <Plus size={24} weight="light" aria-hidden="true" />
            </Link>
          </div>
        }
      />

      <div
        role="group"
        aria-label="Colección"
        className="mb-3 grid grid-cols-2 gap-1 rounded-field bg-noche-800 p-1"
      >
        {SEGMENTOS.map((s) => (
          <button
            key={s.origen}
            type="button"
            aria-pressed={filtros.origen === s.origen}
            onClick={() => setFiltros({ origen: s.origen })}
            className={cn(
              'min-h-11 rounded-control px-2 text-body-sm',
              filtros.origen === s.origen
                ? 'bg-laton-400 font-bold text-noche-900'
                : 'text-bruma-300',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="relative mb-2">
        <label htmlFor="buscar-citas" className="sr-only">
          {propias ? 'Buscar en tus citas' : 'Buscar en la biblioteca'}
        </label>
        <MagnifyingGlass
          size={20}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-bruma-300"
        />
        <input
          id="buscar-citas"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={propias ? 'Buscar en tus citas' : 'Buscar en la biblioteca'}
          className="min-h-12 w-full rounded-field border border-noche-400 bg-noche-800 py-2 pr-3 pl-10 text-body text-marfil-100 placeholder:text-bruma-300"
        />
      </div>

      <div
        role="group"
        aria-label="Filtros"
        className="-mx-screen mb-1 flex gap-2 overflow-x-auto px-screen [mask-image:linear-gradient(to_right,black_88%,transparent)]"
      >
        <Chip selected={filtros.soloFavoritas} onToggle={(on) => setFiltros({ soloFavoritas: on })}>
          Selladas
        </Chip>
        <button
          type="button"
          onClick={() => setLibroSheet(true)}
          aria-haspopup="dialog"
          className="group inline-flex min-h-11 shrink-0 items-center"
        >
          <span
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-pill px-3 text-caption',
              filtros.libroId
                ? 'bg-laton-400 text-noche-900'
                : 'border border-noche-400 text-marfil-100',
            )}
          >
            Libro: {libroTitulo ?? 'Todos'}
            <CaretDown size={14} aria-hidden="true" />
          </span>
        </button>
        {categorias.map((c) => (
          <Chip
            key={c.id}
            selected={filtros.categorias.includes(c.id)}
            onToggle={(on) => toggleCategoria(c.id, on)}
          >
            {c.nombre}
          </Chip>
        ))}
      </div>

      <div className="mb-3 flex min-h-11 items-center justify-between">
        <p className="text-caption text-bruma-300" aria-live="polite">
          {citas.isSuccess && `${total} ${total === 1 ? 'cita' : 'citas'}`}
        </p>
        {hayFiltros(filtros) && (
          <Button
            variant="tertiary"
            compact
            onClick={() => {
              limpiar();
              setQ('');
            }}
          >
            Limpiar filtros
          </Button>
        )}
      </div>

      {citas.isPending ? (
        <Esqueleto />
      ) : citas.isError ? (
        <Paper seed="citas-error" className="mx-auto max-w-sm text-center">
          <p className="font-quote text-q-body text-tinta-900">
            El cajón no quiso abrirse. {mensajeDeError(citas.error)}
          </p>
          <Button
            variant="secondary"
            surface="paper"
            compact
            className="mt-4"
            onClick={() => void citas.refetch()}
          >
            Intentar de nuevo
          </Button>
        </Paper>
      ) : filas.length === 0 ? (
        <Vacio propias={propias} filtrado={hayFiltros(filtros)} />
      ) : (
        <>
          <ul className="flex flex-col gap-5" aria-label="Citas">
            {filas.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/citas/${c.id}`}
                  className="block rounded-paper transition-transform duration-(--dur-s) ease-standard hover:-translate-y-0.5"
                >
                  <QuoteCard
                    id={c.id}
                    texto={c.texto}
                    personaje={c.personaje_nombre}
                    libro={c.libro_titulo}
                    categorias={c.categorias.map((k) => k.nombre)}
                    sellada={c.favorita}
                    lang={c.idioma !== 'es' ? c.idioma : undefined}
                  />
                </Link>
              </li>
            ))}
          </ul>
          {citas.hasNextPage && (
            <div className="mt-6 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => void citas.fetchNextPage()}
                disabled={citas.isFetchingNextPage}
              >
                {citas.isFetchingNextPage ? 'Abriendo…' : 'Cargar más citas'}
              </Button>
            </div>
          )}
        </>
      )}

      <FiltroLibroSheet
        open={libroSheet}
        onClose={() => setLibroSheet(false)}
        actual={filtros.libroId}
        onElegir={(libro) => {
          setLibro(libro);
          setLibroSheet(false);
        }}
      />
    </main>
  );
}

function Vacio({ propias, filtrado }: { propias: boolean; filtrado: boolean }) {
  const texto = filtrado
    ? 'Ninguna cita coincide con esa búsqueda.'
    : propias
      ? 'Todavía no guardaste citas. Las estrellas usarán su colección mientras tanto.'
      : 'La biblioteca de las estrellas todavía está vacía.';
  return (
    <Paper seed="citas-vacio" className="mx-auto mt-4 max-w-sm">
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <p className="font-quote text-q-body text-tinta-900">{texto}</p>
        <p aria-hidden="true" className="text-laton-600">
          —✦—
        </p>
        {propias && !filtrado && (
          <Link
            to="/citas/nueva"
            className="inline-flex min-h-12 items-center rounded-control bg-laton-400 px-5 text-label text-noche-900"
          >
            Guardar mi primera cita
          </Link>
        )}
      </div>
    </Paper>
  );
}

function Esqueleto() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <p role="status" className="sr-only">
        Abriendo el cajón…
      </p>
      {[0, 1, 2].map((i) => (
        <Paper key={i} seed={`esqueleto-${i}`} aria-hidden="true">
          <div className="flex flex-col gap-2 motion-safe:animate-pulse">
            <div className="h-4 w-11/12 rounded-paper bg-papel-200" />
            <div className="h-4 w-4/5 rounded-paper bg-papel-200" />
            <div className="h-4 w-3/5 rounded-paper bg-papel-200" />
            <div className="mt-2 h-3 w-2/5 self-end rounded-paper bg-papel-200" />
          </div>
        </Paper>
      ))}
    </div>
  );
}

function FiltroLibroSheet({
  open,
  onClose,
  actual,
  onElegir,
}: {
  open: boolean;
  onClose: () => void;
  actual: string | null;
  onElegir: (libro: { id: string; titulo: string } | null) => void;
}) {
  const [q, setQ] = useState('');
  const { data: libros = [], isPending } = useLibros(open);
  const clave = normalizarTexto(q);
  const visibles = libros.filter(
    (l) => !clave || normalizarTexto(`${l.titulo} ${l.autor ?? ''}`).includes(clave),
  );
  const item =
    'flex min-h-11 w-full items-center justify-between gap-2 rounded-control px-3 text-left text-body';

  return (
    <Sheet open={open} onClose={onClose} title="Filtrar por libro">
      <label htmlFor="buscar-libro-filtro" className="sr-only">
        Buscar libro
      </label>
      <input
        id="buscar-libro-filtro"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar libro"
        className="mb-2 min-h-11 w-full rounded-field border border-noche-400 bg-noche-900 px-3 text-body text-marfil-100 placeholder:text-bruma-300"
      />
      <ul className="max-h-[50dvh] overflow-y-auto">
        <li>
          <button
            type="button"
            aria-pressed={actual === null}
            className={cn(item, actual === null && 'text-laton-400')}
            onClick={() => onElegir(null)}
          >
            Todos los libros
          </button>
        </li>
        {isPending && <li className="px-3 py-2 text-body-sm text-bruma-300">Buscando…</li>}
        {visibles.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              aria-pressed={actual === l.id}
              className={cn(item, actual === l.id && 'text-laton-400')}
              onClick={() => onElegir(l)}
            >
              <span>{l.titulo}</span>
              {l.autor && <span className="text-caption text-bruma-300">{l.autor}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
