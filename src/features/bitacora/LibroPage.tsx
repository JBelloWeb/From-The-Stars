import { PencilSimple } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/Button';
import { PageHeader } from '@/components/PageHeader';
import { Paper } from '@/components/Paper';
import { PaperTextarea } from '@/components/PaperInput';
import { toast } from '@/stores/toast';
import { mensajeDeError } from './api';
import { CitasDe } from './components/CitasDe';
import { EstrellasPuntuacion } from './components/Estrellas';
import { LecturaSheet, type ModoLectura } from './components/LecturaSheet';
import { PortadaLibro } from './components/Portada';
import {
  useCitasDeLibro,
  useEmpezarLectura,
  useLibro,
  usePuntuar,
  useReflexionLibro,
} from './hooks';
import {
  accionPrincipal,
  formatearOrden,
  formatearPeriodo,
  ordinal,
  puedePuntuar,
  vecesLeido,
} from './reglas';
import { ETIQUETA_ESTADO, ETIQUETA_FORMATO, REFLEXION_MAX, type LibroDetalle } from './tipos';

/** Ficha de libro (§3.4 y diseño 5.7). */
export function LibroPage() {
  const { id = '' } = useParams();
  const libro = useLibro(id);

  return (
    <main className="mx-auto max-w-content px-screen pb-8">
      <PageHeader
        title="Ficha"
        back="/bitacora"
        action={
          libro.data && (
            <Link
              to={`/libros/${id}/editar`}
              aria-label="Editar libro"
              className="grid size-11 place-items-center rounded-full text-laton-400"
            >
              <PencilSimple size={24} weight="light" aria-hidden="true" />
            </Link>
          )
        }
      />
      {libro.isPending ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Buscando el libro en la estantería…
        </p>
      ) : libro.isError ? (
        <Paper seed="libro-error" className="mx-auto mt-4 max-w-sm text-center">
          <p className="font-quote text-q-body text-tinta-900">{mensajeDeError(libro.error)}</p>
          <Link
            to="/bitacora"
            className="mt-3 inline-flex min-h-11 items-center text-estelar-600 underline"
          >
            Volver a la estantería
          </Link>
        </Paper>
      ) : (
        <Ficha libro={libro.data} />
      )}
    </main>
  );
}

function Ficha({ libro }: { libro: LibroDetalle }) {
  const [modoLectura, setModoLectura] = useState<ModoLectura | null>(null);
  const empezar = useEmpezarLectura(libro.id);
  const puntuar = usePuntuar(libro.id);
  const citas = useCitasDeLibro(libro.id);
  const veces = vecesLeido(libro.lecturas);
  const accion = accionPrincipal(libro.estado, libro.lecturas);
  const enCurso = libro.lecturas.find((l) => l.estado === 'en_curso');
  const orden = formatearOrden(libro.orden_en_saga);

  const onAccion = () => {
    if (accion.tipo === 'terminar') {
      if (enCurso) setModoLectura({ tipo: 'terminar', lectura: enCurso });
      // Marcado "leyendo" a mano sin lectura en curso: se carga una lectura terminada.
      else setModoLectura({ tipo: 'crear' });
      return;
    }
    empezar.mutate(undefined, {
      onSuccess: () =>
        toast(accion.tipo === 'releer' ? 'Relectura empezada' : 'Lectura empezada', 'success'),
      onError: (e) => toast(mensajeDeError(e), 'error'),
    });
  };

  return (
    <>
      <Paper seed={`libro-${libro.id}`} className="mt-2">
        <div className="flex gap-4">
          <div className="w-28 shrink-0">
            <PortadaLibro
              src={libro.portada_src}
              titulo={libro.titulo}
              autor={libro.autor}
              compacto
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-quote text-[1.625rem] leading-tight font-semibold text-tinta-900">
              {libro.titulo}
            </h2>
            {libro.autor && <p className="text-body text-sepia-700">{libro.autor}</p>}
            {libro.saga_id && (
              <Link
                to={`/sagas/${libro.saga_id}`}
                className="inline-flex min-h-11 items-center text-body-sm text-estelar-600 underline underline-offset-4"
              >
                {libro.saga_nombre}
                {orden && `, ${orden}`}
              </Link>
            )}
            <p className="text-body-sm text-sepia-700">
              {ETIQUETA_ESTADO[libro.estado]}
              {veces > 0 && ` · leído ${veces === 1 ? 'una vez' : `${veces} veces`}`}
              {libro.formato && ` · ${ETIQUETA_FORMATO[libro.formato]}`}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <EstrellasPuntuacion
            valor={libro.puntuacion}
            deshabilitado={!puedePuntuar(libro.estado, veces) || puntuar.isPending}
            motivo={puedePuntuar(libro.estado, veces) ? undefined : 'Puntuá cuando lo hayas leído.'}
            onChange={(v) =>
              puntuar.mutate(v, { onError: (e) => toast(mensajeDeError(e), 'error') })
            }
          />
        </div>

        <div className="mt-4">
          <Button surface="paper" block onClick={onAccion} disabled={empezar.isPending}>
            {empezar.isPending ? 'Abriendo el libro…' : accion.etiqueta}
          </Button>
        </div>

        <p aria-hidden="true" className="my-5 text-center text-laton-600">
          —✦—
        </p>

        <section aria-labelledby="lecturas-titulo">
          <h3 id="lecturas-titulo" className="mb-2 text-label text-tinta-700">
            Lecturas
          </h3>
          {libro.lecturas.length === 0 ? (
            <p className="text-body-sm text-sepia-700">Todavía no lo empezaste.</p>
          ) : (
            <ol className="relative flex flex-col gap-1 border-l border-sepia-500 pl-4">
              {libro.lecturas.map((l, i) => (
                <li key={l.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute top-4 -left-[21px] size-2.5 rounded-full border border-sepia-500 bg-papel-100 data-[curso=true]:bg-laton-400"
                    data-curso={l.estado === 'en_curso'}
                  />
                  <button
                    type="button"
                    onClick={() => setModoLectura({ tipo: 'editar', lectura: l })}
                    className="block min-h-11 w-full rounded-control py-1 text-left hover:bg-papel-200"
                    aria-label={`${ordinal(i + 1)} lectura: ${formatearPeriodo(l)}. Editar`}
                  >
                    <span className="text-body text-tinta-900">
                      <span className="font-bold">{ordinal(i + 1)}</span> · {formatearPeriodo(l)}
                    </span>
                    {l.reflexion && (
                      <span className="mt-1 line-clamp-3 block font-quote text-body text-tinta-700 italic">
                        {l.reflexion}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ol>
          )}
          <Button
            variant="tertiary"
            surface="paper"
            compact
            className="mt-2"
            onClick={() => setModoLectura({ tipo: 'crear' })}
          >
            + Agregar lectura
          </Button>
        </section>

        <Reflexion libro={libro} />
      </Paper>

      <CitasDe
        titulo="Citas de este libro"
        citas={citas.data}
        cargando={citas.isPending}
        error={citas.error}
        libro={{ id: libro.id, titulo: libro.titulo }}
      />

      <LecturaSheet
        libroId={libro.id}
        modo={modoLectura}
        onClose={() => setModoLectura(null)}
        puntuacion={libro.puntuacion}
        hayEnCurso={Boolean(enCurso)}
      />
    </>
  );
}

function Reflexion({ libro }: { libro: LibroDetalle }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(libro.reflexion_general ?? '');
  const [abierta, setAbierta] = useState(false);
  const guardar = useReflexionLibro(libro.id);
  const largo = texto.length > REFLEXION_MAX;

  return (
    <section aria-labelledby="reflexion-titulo" className="mt-6">
      <div className="flex items-center justify-between">
        <h3 id="reflexion-titulo" className="text-label text-tinta-700">
          Reflexión
        </h3>
        {!editando && (
          <Button
            variant="tertiary"
            surface="paper"
            compact
            onClick={() => {
              setTexto(libro.reflexion_general ?? '');
              setEditando(true);
            }}
          >
            {libro.reflexion_general ? 'Editar' : 'Escribir'}
          </Button>
        )}
      </div>
      {editando ? (
        <div className="flex flex-col gap-2">
          <PaperTextarea
            label="Reflexión sobre el libro"
            tone="quote"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            error={largo ? `Hasta ${REFLEXION_MAX} caracteres.` : undefined}
            placeholder="Lo que te dejó esta historia…"
            autoFocus
          />
          <div className="flex gap-2">
            <Button
              variant="secondary"
              surface="paper"
              compact
              disabled={guardar.isPending || largo}
              onClick={() =>
                guardar.mutate(texto, {
                  onSuccess: () => {
                    setEditando(false);
                    toast('Reflexión guardada', 'success');
                  },
                  onError: (e) => toast(mensajeDeError(e), 'error'),
                })
              }
            >
              {guardar.isPending ? 'Guardando…' : 'Guardar'}
            </Button>
            <Button variant="tertiary" surface="paper" compact onClick={() => setEditando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : libro.reflexion_general ? (
        <div>
          <p
            className={
              'font-quote text-q-body whitespace-pre-line text-tinta-900 ' +
              (abierta ? '' : 'line-clamp-6')
            }
          >
            {libro.reflexion_general}
          </p>
          {libro.reflexion_general.length > 300 && (
            <Button
              variant="tertiary"
              surface="paper"
              compact
              onClick={() => setAbierta((a) => !a)}
            >
              {abierta ? 'Ver menos' : 'Leer completa'}
            </Button>
          )}
        </div>
      ) : (
        <p className="text-body-sm text-sepia-700">Sin reflexión todavía.</p>
      )}
    </section>
  );
}
