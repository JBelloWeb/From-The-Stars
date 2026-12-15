import { ArrowDown, ArrowUp, DotsSixVertical, PencilSimple, Plus } from '@phosphor-icons/react';
import { Reorder, useDragControls } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/Button';
import { PageHeader } from '@/components/PageHeader';
import { Paper } from '@/components/Paper';
import { PaperInput, PaperTextarea } from '@/components/PaperInput';
import { Sheet } from '@/components/Sheet';
import { toast } from '@/stores/toast';
import { mensajeDeError } from './api';
import { CitasDe } from './components/CitasDe';
import { EstrellasFijas, EstrellasPuntuacion } from './components/Estrellas';
import { PortadaLibro } from './components/Portada';
import { useEstanteUi } from './estante';
import {
  useActualizarSaga,
  useBorrarSaga,
  useCitasDeSaga,
  useEstante,
  useReordenarSaga,
  useSaga,
} from './hooks';
import { estadoSaga, formatearOrden, librosDeSaga, progresoSaga, reasignarOrden } from './reglas';
import { ETIQUETA_ESTADO, REFLEXION_MAX, type LibroEstante, type SagaDetalle } from './tipos';

const ETIQUETA_SAGA = { sin_empezar: 'Sin empezar', en_curso: 'En curso', completa: 'Completa' };

export function SagaPage() {
  const { id = '' } = useParams();
  const saga = useSaga(id);
  const estante = useEstante();
  const [editar, setEditar] = useState(false);
  const setUi = useEstanteUi((s) => s.set);

  return (
    <main className="mx-auto max-w-content px-screen pb-8">
      <PageHeader
        title="Saga"
        back="/bitacora"
        action={
          saga.data && (
            <button
              type="button"
              aria-label="Editar saga"
              onClick={() => setEditar(true)}
              className="grid size-11 place-items-center rounded-full text-laton-400"
            >
              <PencilSimple size={24} weight="light" aria-hidden="true" />
            </button>
          )
        }
      />
      {saga.isPending || estante.isPending ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Buscando la saga…
        </p>
      ) : saga.isError || estante.isError ? (
        <Paper seed="saga-error" className="mx-auto mt-4 max-w-sm text-center">
          <p className="font-quote text-q-body text-tinta-900">
            {mensajeDeError(saga.error ?? estante.error)}
          </p>
          <Link
            to="/bitacora"
            onClick={() => setUi({ segmento: 'sagas' })}
            className="mt-3 inline-flex min-h-11 items-center text-estelar-600 underline"
          >
            Volver a las sagas
          </Link>
        </Paper>
      ) : (
        <>
          <Ficha saga={saga.data} libros={librosDeSaga(estante.data, id)} />
          <EditarSagaSheet saga={saga.data} open={editar} onClose={() => setEditar(false)} />
        </>
      )}
    </main>
  );
}

function Ficha({ saga, libros }: { saga: SagaDetalle; libros: LibroEstante[] }) {
  const [reordenando, setReordenando] = useState(false);
  const actualizar = useActualizarSaga(saga.id);
  const citas = useCitasDeSaga(saga.id);
  const resumen = {
    libros: libros.length,
    terminados: libros.filter((l) => l.estado === 'terminado').length,
    leyendo: libros.filter((l) => l.estado === 'leyendo').length,
    total_libros: saga.total_libros,
  };
  const p = progresoSaga(resumen);

  return (
    <>
      <Paper seed={`saga-${saga.id}`} className="mt-2">
        <h2 className="font-quote text-[1.625rem] leading-tight font-semibold text-tinta-900">
          {saga.nombre}
        </h2>
        {saga.autor && <p className="text-body text-sepia-700">{saga.autor}</p>}
        <div
          role="progressbar"
          aria-label="Progreso de la saga"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p.fraccion * 100)}
          aria-valuetext={p.texto}
          className="mt-3 h-1 overflow-hidden rounded-pill bg-papel-300"
        >
          <div className="h-full bg-laton-600" style={{ width: `${p.fraccion * 100}%` }} />
        </div>
        <p className="mt-1 text-body-sm text-sepia-700">
          {p.texto} · {ETIQUETA_SAGA[estadoSaga(resumen)]}
        </p>

        <div className="mt-3">
          <EstrellasPuntuacion
            etiqueta="Puntuación de la saga"
            valor={saga.puntuacion}
            deshabilitado={resumen.terminados === 0 || actualizar.isPending}
            motivo={
              resumen.terminados === 0
                ? 'Puntuá la saga cuando hayas leído algún libro.'
                : undefined
            }
            onChange={(v) =>
              actualizar.mutate(
                { puntuacion: v },
                { onError: (e) => toast(mensajeDeError(e), 'error') },
              )
            }
          />
        </div>

        <p aria-hidden="true" className="my-5 text-center text-laton-600">
          —✦—
        </p>

        <section aria-labelledby="libros-saga">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="libros-saga" className="text-label text-tinta-700">
              Libros
            </h3>
            {libros.length > 1 && !reordenando && (
              <Button
                variant="tertiary"
                surface="paper"
                compact
                onClick={() => setReordenando(true)}
              >
                Reordenar
              </Button>
            )}
          </div>
          {reordenando ? (
            <Reordenar saga={saga} libros={libros} onFin={() => setReordenando(false)} />
          ) : libros.length === 0 ? (
            <p className="text-body-sm text-sepia-700">Todavía no hay libros en esta saga.</p>
          ) : (
            <ol className="flex flex-col gap-2" aria-label={`Libros de ${saga.nombre} en orden`}>
              {libros.map((l) => (
                <li key={l.id}>
                  <Link
                    to={`/libros/${l.id}`}
                    className="flex min-h-11 items-center gap-3 rounded-control py-1 hover:bg-papel-200"
                  >
                    <span className="w-10 shrink-0 text-right font-quote text-body text-laton-600">
                      {formatearOrden(l.orden_en_saga) ?? '—'}
                    </span>
                    <span className="w-9 shrink-0">
                      <PortadaLibro
                        src={l.portada_src}
                        titulo={l.titulo}
                        compacto
                        className="p-0 [&>span]:hidden"
                      />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body text-tinta-900">{l.titulo}</span>
                      <span className="flex items-center gap-2 text-caption text-sepia-700">
                        {ETIQUETA_ESTADO[l.estado]}
                        {l.puntuacion !== null && (
                          <EstrellasFijas valor={l.puntuacion} tamano={12} />
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          {!reordenando && (
            <Link
              to={`/libros/nuevo?saga=${saga.id}&nombre=${encodeURIComponent(saga.nombre)}`}
              className="mt-2 inline-flex min-h-11 items-center gap-1 px-3 text-label text-estelar-600 underline underline-offset-4"
            >
              <Plus size={18} aria-hidden="true" /> Libro a la saga
            </Link>
          )}
        </section>

        <ReflexionSaga saga={saga} />
      </Paper>

      <CitasDe
        titulo="Citas de la saga"
        citas={citas.data}
        cargando={citas.isPending}
        error={citas.error}
        saga={{ id: saga.id }}
      />
    </>
  );
}

// ───────────────────────────── reordenar ─────────────────────────────

function Reordenar({
  saga,
  libros,
  onFin,
}: {
  saga: SagaDetalle;
  libros: LibroEstante[];
  onFin: () => void;
}) {
  const [lista, setLista] = useState(libros);
  const reordenar = useReordenarSaga(saga.id);
  const mover = (i: number, d: -1 | 1) =>
    setLista((ls) => {
      const j = i + d;
      if (j < 0 || j >= ls.length) return ls;
      const copia = [...ls];
      [copia[i], copia[j]] = [copia[j]!, copia[i]!];
      return copia;
    });
  const nuevos = reasignarOrden(lista);

  return (
    <div>
      <p className="mb-2 text-body-sm text-sepia-700">
        Arrastrá desde el asa o usá las flechas. Los números se reparten en el nuevo orden.
      </p>
      <Reorder.Group axis="y" values={lista} onReorder={setLista} className="flex flex-col gap-1">
        {lista.map((l, i) => (
          <ItemReorden
            key={l.id}
            libro={l}
            orden={nuevos[i]!.orden}
            primero={i === 0}
            ultimo={i === lista.length - 1}
            onSubir={() => mover(i, -1)}
            onBajar={() => mover(i, 1)}
          />
        ))}
      </Reorder.Group>
      <div className="mt-3 flex gap-2">
        <Button
          variant="secondary"
          surface="paper"
          compact
          disabled={reordenar.isPending}
          onClick={() =>
            reordenar.mutate(nuevos, {
              onSuccess: () => {
                toast('Orden guardado', 'success');
                onFin();
              },
              onError: (e) => toast(mensajeDeError(e), 'error'),
            })
          }
        >
          {reordenar.isPending ? 'Guardando…' : 'Guardar orden'}
        </Button>
        <Button variant="tertiary" surface="paper" compact onClick={onFin}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function ItemReorden({
  libro,
  orden,
  primero,
  ultimo,
  onSubir,
  onBajar,
}: {
  libro: LibroEstante;
  orden: number;
  primero: boolean;
  ultimo: boolean;
  onSubir: () => void;
  onBajar: () => void;
}) {
  const controles = useDragControls();
  return (
    <Reorder.Item
      value={libro}
      dragListener={false}
      dragControls={controles}
      className="flex min-h-11 items-center gap-2 rounded-control bg-papel-200 px-1"
    >
      <span
        aria-hidden="true"
        onPointerDown={(e) => controles.start(e)}
        className="grid size-11 cursor-grab touch-none place-items-center text-sepia-700"
      >
        <DotsSixVertical size={22} />
      </span>
      <span className="w-10 shrink-0 font-quote text-laton-600">{formatearOrden(orden)}</span>
      <span className="min-w-0 flex-1 truncate text-body text-tinta-900">{libro.titulo}</span>
      <button
        type="button"
        aria-label={`Subir «${libro.titulo}»`}
        aria-disabled={primero || undefined}
        onClick={() => !primero && onSubir()}
        className="grid size-11 place-items-center text-sepia-700 aria-disabled:opacity-30"
      >
        <ArrowUp size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={`Bajar «${libro.titulo}»`}
        aria-disabled={ultimo || undefined}
        onClick={() => !ultimo && onBajar()}
        className="grid size-11 place-items-center text-sepia-700 aria-disabled:opacity-30"
      >
        <ArrowDown size={20} aria-hidden="true" />
      </button>
    </Reorder.Item>
  );
}

// ───────────────────────────── reflexión y edición ─────────────────────────────

function ReflexionSaga({ saga }: { saga: SagaDetalle }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(saga.reflexion ?? '');
  const guardar = useActualizarSaga(saga.id);
  const largo = texto.length > REFLEXION_MAX;

  return (
    <section aria-labelledby="reflexion-saga" className="mt-6">
      <div className="flex items-center justify-between">
        <h3 id="reflexion-saga" className="text-label text-tinta-700">
          Reflexión
        </h3>
        {!editando && (
          <Button
            variant="tertiary"
            surface="paper"
            compact
            onClick={() => {
              setTexto(saga.reflexion ?? '');
              setEditando(true);
            }}
          >
            {saga.reflexion ? 'Editar' : 'Escribir'}
          </Button>
        )}
      </div>
      {editando ? (
        <div className="flex flex-col gap-2">
          <PaperTextarea
            label="Reflexión sobre la saga"
            tone="quote"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            error={largo ? `Hasta ${REFLEXION_MAX} caracteres.` : undefined}
            autoFocus
          />
          <div className="flex gap-2">
            <Button
              variant="secondary"
              surface="paper"
              compact
              disabled={guardar.isPending || largo}
              onClick={() =>
                guardar.mutate(
                  { reflexion: texto.trim() || null },
                  {
                    onSuccess: () => {
                      setEditando(false);
                      toast('Reflexión guardada', 'success');
                    },
                    onError: (e) => toast(mensajeDeError(e), 'error'),
                  },
                )
              }
            >
              {guardar.isPending ? 'Guardando…' : 'Guardar'}
            </Button>
            <Button variant="tertiary" surface="paper" compact onClick={() => setEditando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : saga.reflexion ? (
        <p className="font-quote text-q-body whitespace-pre-line text-tinta-900">
          {saga.reflexion}
        </p>
      ) : (
        <p className="text-body-sm text-sepia-700">Sin reflexión todavía.</p>
      )}
    </section>
  );
}

function EditarSagaSheet({
  saga,
  open,
  onClose,
}: {
  saga: SagaDetalle;
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const setUi = useEstanteUi((s) => s.set);
  const [nombre, setNombre] = useState(saga.nombre);
  const [autor, setAutor] = useState(saga.autor ?? '');
  const [total, setTotal] = useState(saga.total_libros ? String(saga.total_libros) : '');
  const [confirmar, setConfirmar] = useState(false);
  const guardar = useActualizarSaga(saga.id);
  const borrar = useBorrarSaga();
  const totalNum = total.trim() ? Number(total) : null;
  const errorTotal =
    totalNum !== null && (!Number.isInteger(totalNum) || totalNum < 1)
      ? 'Un número entero, 1 o más.'
      : undefined;
  const errorNombre = !nombre.trim() ? 'La saga necesita un nombre.' : undefined;

  return (
    <Sheet open={open} onClose={onClose} title="Editar saga">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (errorNombre || errorTotal) return;
          guardar.mutate(
            { nombre: nombre.trim(), autor: autor.trim() || null, total_libros: totalNum },
            {
              onSuccess: () => {
                toast('Saga guardada', 'success');
                onClose();
              },
            },
          );
        }}
      >
        <Paper seed="editar-saga" flat>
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
              inputMode="numeric"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              error={errorTotal}
              maxLength={3}
            />
            {guardar.isError && (
              <p role="alert" className="text-body-sm text-error-papel">
                {mensajeDeError(guardar.error)}
              </p>
            )}
          </div>
        </Paper>
        <div className="mt-4 flex flex-col gap-2">
          <Button type="submit" block disabled={guardar.isPending}>
            {guardar.isPending ? 'Guardando…' : 'Guardar'}
          </Button>
          {confirmar ? (
            <>
              <p className="text-body-sm text-bruma-300">
                Los libros de la saga se conservan, sin saga.
              </p>
              <Button
                variant="destructive"
                block
                disabled={borrar.isPending}
                onClick={() =>
                  borrar.mutate(saga.id, {
                    onSuccess: () => {
                      toast('Saga borrada', 'info');
                      setUi({ segmento: 'sagas' });
                      void navigate('/bitacora', { replace: true });
                    },
                    onError: (e) => toast(mensajeDeError(e), 'error'),
                  })
                }
              >
                {borrar.isPending ? 'Borrando…' : 'Sí, borrar la saga'}
              </Button>
            </>
          ) : (
            <Button variant="tertiary" block onClick={() => setConfirmar(true)}>
              Borrar saga
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
