import { WifiSlash } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { Paper } from '@/components/Paper';
import { WaxSeal } from '@/components/icons/WaxSeal';
import { cn } from '@/lib/cn';
import { MAX_CARACTERES, UMBRAL_CONTADOR } from './api';
import { useLetraImprenta } from './letra';
import { animarEnvio } from './ritual';
import type { useCarta } from './useCarta';

export const MENSAJE_SIN_CIELO =
  'Las estrellas no se ven esta noche. Volvé cuando haya cielo despejado.';

interface Props {
  carta: ReturnType<typeof useCarta>;
  reduce: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

/** Papel de la carta + sello de lacre. Durante el envío, el mismo papel hace el ritual. */
export function EscribirCarta({ carta, reduce, textareaRef }: Props) {
  const { texto, escribir, fase, aviso, sinCielo, online, puedeEnviar, enviar } = carta;
  const enviando = fase === 'enviando';
  const imprenta = useLetraImprenta();

  const sobreRef = useRef<HTMLDivElement>(null);
  const papelRef = useRef<HTMLDivElement>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  const pliegueRef = useRef<HTMLDivElement>(null);
  const lacreRef = useRef<HTMLDivElement>(null);
  const selloRef = useRef<HTMLButtonElement>(null);

  // El ritual corre mientras dure la fase; al salir (respuesta, corte, error) se cancela
  // y el papel vuelve a estar como antes, con el texto si todavía está en memoria.
  useEffect(() => {
    if (!enviando || !sobreRef.current || !papelRef.current || !contenidoRef.current) return;
    if (!lacreRef.current) return;
    return animarEnvio(
      {
        sobre: sobreRef.current,
        papel: papelRef.current,
        contenido: contenidoRef.current,
        pliegue: pliegueRef.current,
        lacre: lacreRef.current,
        sello: selloRef.current,
      },
      reduce,
    );
  }, [enviando, reduce]);

  // El papel crece con el contenido hasta el 60 % del alto; después, scroll interno.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, window.innerHeight * 0.6)}px`;
  }, [texto, imprenta, textareaRef]);

  const largo = texto.length;
  const conContador = largo >= UMBRAL_CONTADOR;
  const describedBy =
    [conContador && 'carta-contador', aviso && aviso !== 'sin_conexion' && 'carta-nota']
      .filter(Boolean)
      .join(' ') || undefined;

  const alSellar = () => {
    if (!puedeEnviar || enviando) return;
    textareaRef.current?.blur(); // el teclado se cierra
    enviar();
  };

  return (
    <>
      <div className="relative z-10 mx-auto mt-4 w-full max-w-content" inert={enviando}>
        <div ref={sobreRef} className="relative origin-center will-change-transform">
          <div ref={papelRef} className="origin-center">
            <Paper seed="carta" flat>
              <div ref={contenidoRef}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-hand text-h-sign text-tinta-900" aria-hidden="true">
                    A las estrellas,
                  </p>
                  <label
                    htmlFor="carta-texto"
                    className="shrink-0 text-caption text-sepia-700 [font-variant-caps:all-small-caps]"
                  >
                    Tu carta
                  </label>
                </div>
                <textarea
                  ref={textareaRef}
                  id="carta-texto"
                  name="carta"
                  value={texto}
                  onChange={(e) => escribir(e.target.value)}
                  readOnly={enviando}
                  rows={5}
                  spellCheck
                  autoComplete="off"
                  autoCorrect="on"
                  aria-describedby={describedBy}
                  placeholder="hoy me siento…"
                  className={cn(
                    'mt-2 block min-h-[10.9375rem] w-full resize-none overflow-y-auto bg-transparent text-tinta-900',
                    'bg-[repeating-linear-gradient(180deg,transparent_0_34px,var(--color-papel-300)_34px_35px)] bg-local',
                    'leading-[35px] placeholder:text-sepia-700 placeholder:italic',
                    'rounded-control focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4',
                    imprenta ? 'font-ui text-body' : 'font-hand text-h-letter',
                  )}
                />
                <div className="mt-1 flex min-h-5 items-center justify-end gap-3 text-caption text-sepia-700">
                  {aviso === 'truncado' && <p id="carta-nota">El papel no alcanza para más.</p>}
                  {aviso === 'texto_invalido' && (
                    <p id="carta-nota">El papel necesita entre 3 y {MAX_CARACTERES} letras.</p>
                  )}
                  {conContador && (
                    <p id="carta-contador" className="tabular-nums">
                      <span aria-hidden="true">
                        {largo}/{MAX_CARACTERES}
                      </span>
                      <span className="sr-only">
                        {largo} de {MAX_CARACTERES} caracteres
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </Paper>
            {/* Sombra de los pliegues durante el ritual. */}
            <div
              ref={pliegueRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-paper bg-[linear-gradient(180deg,transparent_0_47%,var(--color-tinta-900)_50%,transparent_53%_72%,var(--color-tinta-900)_75%,transparent_78%)] opacity-0"
            />
          </div>
          {/* Lacre que sella el sobre (aparece en el ritual). */}
          <div
            ref={lacreRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 opacity-0"
          >
            <WaxSeal size={40} />
          </div>
        </div>

        <p
          id="carta-aviso"
          className={cn(
            'mt-3 flex items-center justify-center gap-2 text-center text-body-sm',
            sinCielo ? 'text-marfil-100' : 'text-bruma-300',
          )}
        >
          {sinCielo ? (
            <>
              <WifiSlash size={18} className="shrink-0" aria-hidden="true" />
              {MENSAJE_SIN_CIELO}
            </>
          ) : (
            'Esta carta no se guardará.'
          )}
        </p>
      </div>

      <div className="relative z-10 mt-auto flex flex-col items-center pt-8" inert={enviando}>
        <button
          ref={selloRef}
          type="button"
          onClick={alSellar}
          aria-disabled={!puedeEnviar || enviando || undefined}
          aria-describedby={!online ? 'carta-aviso' : undefined}
          className={cn(
            'flex min-h-11 min-w-11 flex-col items-center gap-2 rounded-field px-4 py-2',
            'transition-[opacity,transform] duration-(--dur-xs) ease-standard',
            puedeEnviar ? 'active:scale-[0.97]' : 'cursor-not-allowed opacity-40',
          )}
        >
          <span className="rounded-full shadow-seal">
            <WaxSeal size={64} />
          </span>
          <span className="text-label text-marfil-100">Enviar a las estrellas</span>
        </button>
      </div>
    </>
  );
}
