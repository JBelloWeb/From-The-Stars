import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Paper } from '@/components/Paper';
import { Firma } from '@/components/QuoteCard';
import { StarEight } from '@/components/icons/StarEight';
import { cn } from '@/lib/cn';
import type { CitaRespuesta } from './api';
import { duracionEscritura, escalonado } from './ritual';
import { useFavoritaCarta } from './useCarta';

/** La tinta empieza mientras el papel termina de llegar (600 ms). */
export const INICIO_TINTA_MS = 400;
export const DESVANECER_MS = 900;
export const DESVANECER_REDUCE_MS = 200;

interface Props {
  cita: CitaRespuesta;
  reduce: boolean;
  /** La cita ya está completa (terminó la tinta, se tocó el papel o reduced motion). */
  escrita: boolean;
  onEscrita: () => void;
  onOtra: () => void;
  onDesvanecer: () => void;
}

type Parte = { palabra: true; texto: string; i: number } | { palabra: false; texto: string };

function partir(texto: string): Parte[] {
  let i = 0;
  return texto
    .split(/(\s+)/)
    .filter(Boolean)
    .map((t) =>
      /^\s+$/.test(t) ? { palabra: false, texto: t } : { palabra: true, texto: t, i: i++ },
    );
}

/** Papel que llega del cielo con la cita escrita en tinta, la firma y las acciones. */
export function RespuestaCarta({ cita, reduce, escrita, onEscrita, onOtra, onDesvanecer }: Props) {
  const partes = useMemo(() => partir(cita.texto), [cita.texto]);
  const palabras = partes.filter((p) => p.palabra).length;
  const paso = escalonado(palabras);
  const [apurada, setApurada] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const grupoRef = useRef<HTMLDivElement>(null);
  const { favorita, alternar } = useFavoritaCarta(cita);
  const conTinta = !reduce && !apurada;

  // Foco en la respuesta apenas llega (sin leerla: el anuncio va por la región viva).
  useEffect(() => {
    grupoRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (escrita) return;
    const t = setTimeout(onEscrita, INICIO_TINTA_MS + duracionEscritura(palabras));
    return () => clearTimeout(t);
  }, [escrita, onEscrita, palabras]);

  useEffect(() => {
    if (!saliendo) return;
    const t = setTimeout(onDesvanecer, reduce ? DESVANECER_REDUCE_MS : DESVANECER_MS);
    return () => clearTimeout(t);
  }, [saliendo, onDesvanecer, reduce]);

  const completar = () => {
    if (escrita) return;
    setApurada(true);
    onEscrita();
  };

  const lang = cita.idioma && cita.idioma !== 'es' ? cita.idioma : undefined;

  return (
    <div
      className={cn(
        'relative z-10 mx-auto flex w-full max-w-content flex-1 flex-col',
        saliendo && (reduce ? 'carta-fundido-salida' : 'carta-desvanece'),
      )}
    >
      {!reduce && <Constelacion />}

      <div
        ref={grupoRef}
        tabIndex={-1}
        role="group"
        aria-label="Respuesta de las estrellas"
        onClick={completar}
        onKeyDown={(e) => {
          if (!escrita && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            completar();
          }
        }}
        className={cn(
          'mt-6 rounded-paper focus:outline-none',
          reduce ? 'carta-fade' : 'carta-llega',
          !escrita && 'cursor-pointer',
        )}
      >
        <Paper seed={cita.id} flat as="figure" className="m-0">
          <div className="max-h-[55dvh] overflow-y-auto">
            <div className="relative pl-6">
              <span
                aria-hidden="true"
                className="absolute -top-2 -left-1 font-quote text-[2.5rem] leading-none text-laton-600"
              >
                “
              </span>
              <blockquote
                lang={lang}
                aria-hidden="true"
                className="font-quote text-q-feature whitespace-pre-line text-tinta-900 italic"
              >
                {partes.map((p, k) =>
                  p.palabra ? (
                    <span
                      key={k}
                      className={cn('inline-block', conTinta && 'carta-tinta')}
                      style={
                        conTinta
                          ? { animationDelay: `${INICIO_TINTA_MS + p.i * paso}ms` }
                          : undefined
                      }
                    >
                      {p.texto}
                    </span>
                  ) : (
                    p.texto
                  ),
                )}
              </blockquote>
            </div>
          </div>
          <figcaption className={cn('mt-3', !escrita && 'invisible')}>
            <p
              aria-hidden="true"
              className={cn('text-center text-laton-600', escrita && 'carta-fade-lento')}
            >
              —✦—
            </p>
            {escrita && (
              <div className="carta-fade-lento mt-3 flex justify-end">
                <Firma personaje={cita.personaje_nombre} libro={cita.libro_titulo} />
              </div>
            )}
          </figcaption>
        </Paper>
      </div>

      {escrita && (
        <div
          className="carta-fade mt-6 flex flex-col items-center gap-3"
          style={{ animationDelay: reduce ? undefined : '300ms' }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={alternar}
              aria-pressed={favorita}
              aria-label="Guardar como favorita"
              className="grid size-12 place-items-center rounded-control border border-laton-400 text-laton-400 transition-colors duration-(--dur-xs) hover:bg-laton-400/10"
            >
              <span key={String(favorita)} className={cn(favorita && !reduce && 'carta-estampa')}>
                <StarEight size={24} filled={favorita} />
              </span>
            </button>
            <Button variant="secondary" onClick={onOtra}>
              Escribir otra
            </Button>
          </div>
          <Button variant="tertiary" onClick={() => setSaliendo(true)} disabled={saliendo}>
            Dejar que se desvanezca
          </Button>
        </div>
      )}
    </div>
  );
}

/** Constelación que se traza sobre el papel mientras llega (decorativa). */
function Constelacion() {
  const puntos: [number, number][] = [
    [18, 30],
    [52, 14],
    [86, 26],
    [70, 52],
  ];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 60"
      className="pointer-events-none mx-auto h-14 w-40 text-laton-300"
    >
      <polyline
        points={puntos.map((p) => p.join(',')).join(' ')}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={0.6}
        strokeOpacity={0.6}
        className="carta-trazo"
      />
      {puntos.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill="currentColor" />
      ))}
    </svg>
  );
}
