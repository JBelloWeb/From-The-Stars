import { EyeSlash, Fire, PencilSimple } from '@phosphor-icons/react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { PageHeader } from '@/components/PageHeader';
import { Paper } from '@/components/Paper';
import { QuoteCard } from '@/components/QuoteCard';
import { StarEight } from '@/components/icons/StarEight';
import { cn } from '@/lib/cn';
import { toast } from '@/stores/toast';
import { mensajeDeError } from './api';
import { ConfirmarQuemar } from './components/ConfirmarQuemar';
import { useBorrarCita, useCita, useMarcas } from './hooks';

/** Detalle de una cita: papel con firma, datos, categorías y acciones. */
export function CitaDetallePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const cita = useCita(id);
  const marcas = useMarcas(id);
  const borrar = useBorrarCita();
  const [confirmar, setConfirmar] = useState(false);

  const cambiar = (m: { favorita?: boolean; excluir_de_cartas?: boolean }) =>
    marcas.mutate(m, { onError: (e) => toast(mensajeDeError(e), 'error') });

  return (
    <main className="mx-auto max-w-content px-screen pb-6">
      <PageHeader title="Cita" back="/citas" backLabel="Citas" />
      {cita.isPending ? (
        <p role="status" className="mt-6 text-center text-body text-bruma-300">
          Buscando la cita en el cajón…
        </p>
      ) : cita.isLoadingError ? (
        <Paper seed="detalle-error" className="mx-auto mt-4 max-w-sm text-center">
          <p className="font-quote text-q-body text-tinta-900">{mensajeDeError(cita.error)}</p>
          <Link
            to="/citas"
            className="mt-3 inline-flex min-h-11 items-center text-estelar-600 underline"
          >
            Volver al cajón
          </Link>
        </Paper>
      ) : (
        (() => {
          const c = cita.data;
          const propia = c.origen === 'usuario';
          const favorita =
            marcas.isPending && marcas.variables?.favorita !== undefined
              ? marcas.variables.favorita
              : c.favorita;
          const excluida =
            marcas.isPending && marcas.variables?.excluir_de_cartas !== undefined
              ? marcas.variables.excluir_de_cartas
              : c.excluir_de_cartas;
          return (
            <>
              <QuoteCard
                id={c.id}
                variant="feature"
                texto={c.texto}
                personaje={c.personaje_nombre}
                libro={c.libro_titulo}
                sellada={favorita}
                lang={c.idioma !== 'es' ? c.idioma : undefined}
                className="mt-2"
              />

              <div className="mt-6 grid grid-cols-2 gap-3">
                <Accion
                  pressed={favorita}
                  onClick={() => cambiar({ favorita: !favorita })}
                  icon={<StarEight size={20} filled={favorita} aria-hidden="true" />}
                >
                  Favorita
                </Accion>
                <Accion
                  pressed={excluida}
                  onClick={() => cambiar({ excluir_de_cartas: !excluida })}
                  icon={<EyeSlash size={20} aria-hidden="true" />}
                >
                  Excluir de cartas
                </Accion>
              </div>

              <dl className="mt-6 flex flex-col gap-3 text-body text-marfil-100">
                <Dato titulo="Libro">
                  {c.libro_titulo ? (
                    <>
                      <cite className="italic">{c.libro_titulo}</cite>
                      {c.libro_autor && <span className="text-bruma-300"> · {c.libro_autor}</span>}
                    </>
                  ) : (
                    '—'
                  )}
                </Dato>
                {c.saga_nombre && <Dato titulo="Saga">{c.saga_nombre}</Dato>}
                <Dato titulo="Personaje">{c.personaje_nombre ?? 'Narrador'}</Dato>
                {c.pagina && <Dato titulo="Página">{c.pagina}</Dato>}
                {c.idioma !== 'es' && <Dato titulo="Idioma">{c.idioma}</Dato>}
                {propia && c.nota_personal && (
                  <Dato titulo="Nota personal">
                    <span className="whitespace-pre-line">{c.nota_personal}</span>
                  </Dato>
                )}
                <Dato titulo="Categorías">
                  {c.categorias.length ? (
                    <ul className="mt-1 flex flex-wrap gap-2" aria-label="Categorías">
                      {c.categorias.map((k) => (
                        <li key={k.id}>
                          <Chip>{k.nombre}</Chip>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-bruma-300">Todavía sin categorías.</span>
                  )}
                </Dato>
              </dl>

              {propia ? (
                <div className="mt-8 flex flex-col gap-3">
                  <Link
                    to={`/citas/${c.id}/editar`}
                    className="inline-flex min-h-12 items-center justify-center gap-2 vidrio rounded-pill border-laton-400/45 px-6 text-label text-laton-300"
                  >
                    <PencilSimple size={20} aria-hidden="true" />
                    Editar
                  </Link>
                  <Button
                    variant="destructive"
                    icon={<Fire size={20} aria-hidden="true" />}
                    onClick={() => setConfirmar(true)}
                  >
                    Quemar cita
                  </Button>
                </div>
              ) : (
                <p className="mt-8 text-body-sm text-bruma-300">
                  Es de la biblioteca de las estrellas: no se edita ni se quema, pero podés sellarla
                  o apartarla de las cartas.
                </p>
              )}

              <ConfirmarQuemar
                open={confirmar}
                onClose={() => setConfirmar(false)}
                pending={borrar.isPending}
                onConfirm={() =>
                  borrar.mutate(c.id, {
                    onSuccess: () => {
                      toast('Cita quemada', 'info');
                      void navigate('/citas', { replace: true });
                    },
                    onError: (e) => {
                      setConfirmar(false);
                      toast(mensajeDeError(e), 'error');
                    },
                  })
                }
              />
            </>
          );
        })()
      )}
    </main>
  );
}

function Dato({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-bruma-300 uppercase">{titulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Accion({
  pressed,
  onClick,
  icon,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-control border px-3 text-label',
        pressed
          ? 'border-laton-400 bg-laton-400 text-noche-900'
          : 'border-noche-400 text-marfil-100',
      )}
    >
      {icon}
      {children}
    </button>
  );
}
