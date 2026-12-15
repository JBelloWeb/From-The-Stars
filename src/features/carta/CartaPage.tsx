import { ArrowLeft } from '@phosphor-icons/react';
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useBlocker, useNavigate } from 'react-router';
import { Button } from '@/components/Button';
import { Paper } from '@/components/Paper';
import { StarrySky } from '@/components/StarrySky';
import { cn } from '@/lib/cn';
import { firma } from '@/lib/firma';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { EscribirCarta } from './EscribirCarta';
import { RespuestaCarta } from './RespuestaCarta';
import { useCarta, type Espera, type Fase } from './useCarta';
import './carta.css';

// La hoja de confirmación anima con Motion: se carga recién cuando hay algo escrito.
const cargarSheet = () => import('@/components/Sheet');
const Sheet = lazy(async () => ({ default: (await cargarSheet()).Sheet }));

export const MENSAJE_ERROR = 'Las estrellas guardan silencio esta vez.';
export const MENSAJE_SIN_CITAS =
  'Las estrellas todavía no tienen palabras. Guardá tu primera cita.';

function textoDeEspera(espera: Espera, reduce: boolean): string | null {
  if (espera === 'leyendo') return 'Las estrellas están leyendo…';
  if (espera === 'tardan') return 'Las estrellas tardan esta noche…';
  return reduce ? 'Enviada.' : null;
}

/** Pantalla inmersiva de la carta (sin nav): escribir → ritual → respuesta. */
export function CartaPage() {
  const reduce = useReducedMotion();
  const carta = useCarta({ reduce });
  const { fase, espera, cita, texto } = carta;
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const accionRef = useRef<HTMLElement>(null);
  const faseAnterior = useRef<Fase>(fase);
  const [escritaId, setEscritaId] = useState<string | null>(null);

  const hayTexto = texto.trim().length > 0;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hayTexto &&
      (fase === 'escribiendo' || fase === 'error') &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  // Foco gestionado entre fases (la respuesta enfoca su propio papel).
  useEffect(() => {
    const antes = faseAnterior.current;
    faseAnterior.current = fase;
    if (antes === fase) return;
    if (fase === 'escribiendo') textareaRef.current?.focus({ preventScroll: true });
    else if (fase === 'enviando') mainRef.current?.focus({ preventScroll: true });
    else if (fase === 'error' || fase === 'sin_citas') accionRef.current?.focus();
  }, [fase]);

  useEffect(() => {
    if (hayTexto) void cargarSheet();
  }, [hayTexto]);

  const escrita = !!cita && (reduce || escritaId === cita.id);
  const marcarEscrita = useCallback(() => setEscritaId(cita?.id ?? null), [cita]);
  const { descartar } = carta;
  const desvanecer = useCallback(() => {
    descartar();
    navigate('/');
  }, [descartar, navigate]);

  // Región viva única: estados de la espera y la respuesta completa, una sola vez.
  let anuncio: ReactNode = '';
  if (fase === 'enviando') {
    anuncio =
      espera === 'ritual'
        ? 'Enviando carta.'
        : espera === 'leyendo'
          ? 'Las estrellas están leyendo.'
          : 'Las estrellas tardan esta noche.';
  } else if (fase === 'respuesta' && cita && escrita) {
    anuncio = (
      <>
        Respuesta recibida.{' '}
        <span lang={cita.idioma !== 'es' ? cita.idioma : undefined}>{cita.texto}</span>{' '}
        {firma({ personaje: cita.personaje_nombre, libro: cita.libro_titulo })}
      </>
    );
  } else if (fase === 'error') anuncio = MENSAJE_ERROR;
  else if (fase === 'sin_citas') anuncio = MENSAJE_SIN_CITAS;

  const espera_ = fase === 'enviando' ? textoDeEspera(espera, reduce) : null;
  const leyendo = fase === 'enviando' && espera !== 'ritual';
  const conVolver = fase === 'escribiendo' || fase === 'error' || fase === 'sin_citas';

  return (
    <main
      ref={mainRef}
      tabIndex={-1}
      className="relative flex min-h-dvh flex-col px-screen pt-[env(safe-area-inset-top)] pb-[calc(2rem+env(safe-area-inset-bottom))] focus:outline-none"
    >
      <StarrySky fondo={false} seed="carta" intense={leyendo} />

      <div className="relative z-10 flex h-14 items-center justify-between">
        <Link
          to="/"
          aria-label="Volver al escritorio"
          className={cn(
            '-ml-2 inline-flex min-h-11 items-center gap-2 px-2 text-bruma-300 hover:text-marfil-100',
            !conVolver && 'invisible',
          )}
          tabIndex={conVolver ? undefined : -1}
        >
          <ArrowLeft size={20} weight="light" aria-hidden="true" />
          <span className="font-display text-caption tracking-[0.16em] uppercase">Escritorio</span>
        </Link>
      </div>

      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {anuncio}
      </div>

      {espera_ && (
        <p
          aria-hidden="true"
          className={cn(
            'relative z-20 mt-2 text-center text-body-sm text-bruma-300',
            reduce ? 'carta-fade' : 'carta-fade-lento carta-respira',
          )}
        >
          {espera_}
        </p>
      )}

      {(fase === 'escribiendo' || fase === 'enviando') && (
        <EscribirCarta carta={carta} reduce={reduce} textareaRef={textareaRef} />
      )}

      {fase === 'respuesta' && cita && (
        <RespuestaCarta
          key={cita.id}
          cita={cita}
          reduce={reduce}
          escrita={escrita}
          onEscrita={marcarEscrita}
          onOtra={carta.escribirOtra}
          onDesvanecer={desvanecer}
        />
      )}

      {fase === 'error' && (
        <PapelChico>
          <p className="font-quote text-q-body text-tinta-900 italic">{MENSAJE_ERROR}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              ref={(el) => {
                accionRef.current = el;
              }}
              surface="paper"
              onClick={carta.enviar}
            >
              Volver a intentar
            </Button>
            <Button variant="tertiary" surface="paper" onClick={carta.volverAlPapel}>
              Volver al papel
            </Button>
          </div>
        </PapelChico>
      )}

      {fase === 'sin_citas' && (
        <PapelChico>
          <p className="font-quote text-q-body text-tinta-900 italic">{MENSAJE_SIN_CITAS}</p>
          <Link
            ref={(el) => {
              accionRef.current = el;
            }}
            to="/citas/nueva"
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-control bg-[linear-gradient(180deg,var(--color-laton-300),var(--color-laton-400)_45%)] px-5 text-label text-noche-900 shadow-[inset_0_0_0_1px_var(--color-laton-300)]"
          >
            Guardar una cita
          </Link>
        </PapelChico>
      )}

      {hayTexto && (
        <Suspense fallback={null}>
          <Sheet
            open={blocker.state === 'blocked'}
            onClose={() => blocker.reset?.()}
            title="¿Dejar la carta?"
          >
            <p className="text-body-sm text-bruma-300">
              Lo que escribiste no se guarda: si te vas, se pierde.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <Button block onClick={() => blocker.reset?.()}>
                Seguir escribiendo
              </Button>
              <Button
                block
                variant="secondary"
                onClick={() => {
                  carta.descartar();
                  blocker.proceed?.();
                }}
              >
                Dejar la carta
              </Button>
            </div>
          </Sheet>
        </Suspense>
      )}
    </main>
  );
}

function PapelChico({ children }: { children: ReactNode }) {
  return (
    <div className="carta-fade relative z-10 mx-auto mt-10 w-full max-w-sm">
      <Paper seed="carta-aviso">{children}</Paper>
    </div>
  );
}
