import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { Monograma } from '@/components/Logo';
import { StarrySky } from '@/components/StarrySky';
import { PortadaLibro } from '@/features/bitacora/components/Portada';
import { useEstante } from '@/features/bitacora/hooks';
import type { LibroEstante } from '@/features/bitacora/tipos';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { ESCENAS, useEscena, type Rect } from '@/lib/escena';

/** Uno de los libros en curso, al azar (Correcciones §5). `r` en [0, 1). */
export function elegirLeyendo(libros: readonly LibroEstante[], r: number): LibroEstante | null {
  const leyendo = libros.filter((l) => l.estado === 'leyendo');
  if (leyendo.length === 0) return null;
  return leyendo[Math.min(leyendo.length - 1, Math.floor(r * leyendo.length))] ?? null;
}

const posicion = ([left, top, width, height]: Rect): CSSProperties => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  height: `${height}%`,
});

/**
 * Encuadre de la ilustración (Correcciones §14). En vertical llena la pantalla de abajo hacia
 * arriba: se agranda hasta recortar como mucho un 10 % de los costados (más el izquierdo, donde solo
 * está la vela) para no cortar los objetos; lo poco que sobre arriba queda tras la barra de estado y
 * sigue en cielo. En horizontal ocupa todo el ancho apoyada abajo.
 */
function encuadre(ar: number, ancha: boolean): CSSProperties {
  if (ancha) return { left: 0, right: 0, aspectRatio: `${ar}` };
  const ancho = `max(100vw, min(calc(100dvh * ${ar}), 110vw))`;
  return {
    width: ancho,
    aspectRatio: `${ar}`,
    left: `calc((100vw - ${ancho}) * 0.58)`,
  };
}

/**
 * El escritorio (Correcciones §4, §8): una ilustración bajo la ventana al cielo. Se navega
 * tocando los objetos de la escena, sin menús ni carteles.
 */
export function EscritorioPage() {
  const ancha = useMediaQuery('(min-aspect-ratio: 1/1)');
  const estilo = useEscena((s) => s.estilo);
  const escena = ESCENAS[estilo][ancha ? 'horizontal' : 'vertical'];
  const estante = useEstante();
  const [azar] = useState(() => Math.random());
  const libro = elegirLeyendo(estante.data ?? [], azar);

  return (
    <main className="fixed inset-0 overflow-hidden bg-noche-950">
      <h1 className="sr-only">From The Stars</h1>
      <StarrySky seed="escritorio" />

      <div className="absolute bottom-0" style={encuadre(escena.ancho / escena.alto, ancha)}>
        <img
          src={escena.src}
          alt=""
          width={escena.ancho}
          height={escena.alto}
          decoding="async"
          fetchPriority="high"
          draggable={false}
          className="absolute inset-0 size-full select-none [mask-image:linear-gradient(to_bottom,transparent,black_7%)]"
        />

        <nav aria-label="Escritorio">
          {escena.zonas.map((z, i) => (
            <Link
              key={z.id}
              to={z.to}
              aria-label={z.label}
              style={{ ...posicion(z.rect), '--i': i } as CSSProperties}
              className="group absolute rounded-[40%] outline-none"
            >
              {/* Brillo: se insinúa una vez al llegar y vuelve al pasar o enfocar. */}
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute -inset-[12%] rounded-full opacity-0',
                  'bg-[radial-gradient(closest-side,rgb(244_184_96/0.38),rgb(185_196_255/0.12)_60%,transparent)]',
                  'transition-opacity duration-(--dur-m) ease-standard',
                  'motion-safe:animate-insinuar group-hover:opacity-100 group-focus-visible:opacity-100',
                )}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-[40%] opacity-0 ring-1 ring-estelar-300/70 group-focus-visible:opacity-100"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap',
                  'font-display text-caption tracking-[0.14em] text-marfil-100 uppercase',
                  'opacity-0 transition-opacity duration-(--dur-m) [text-shadow:0_0_10px_rgb(10_9_25/0.9)]',
                  'group-hover:opacity-100 group-focus-visible:opacity-100',
                )}
              >
                {z.label}
              </span>
            </Link>
          ))}

          {libro && (
            <Link
              to={`/libros/${libro.id}`}
              aria-label={`Leyendo: ${libro.titulo}`}
              className="group absolute outline-none"
              style={{
                left: `${escena.libro[0]}%`,
                top: `${escena.libro[1]}%`,
                width: `${escena.libro[2]}%`,
              }}
            >
              <span
                className={cn(
                  'block origin-bottom transition-transform duration-(--dur-m) ease-standard',
                  '[transform:perspective(700px)_rotateX(42deg)_rotateZ(-9deg)]',
                  'group-hover:[transform:perspective(700px)_rotateX(34deg)_rotateZ(-9deg)_translateY(-4%)]',
                  'group-focus-visible:ring-2 group-focus-visible:ring-estelar-300',
                  'shadow-[0_18px_22px_rgb(0_0_0/0.55)]',
                )}
              >
                <PortadaLibro
                  src={libro.portada_src}
                  titulo={libro.titulo}
                  compacto
                  className="rounded-[2px] brightness-[0.82] saturate-[0.9]"
                />
              </span>
            </Link>
          )}
        </nav>
      </div>

      <Monograma
        size={44}
        className="absolute top-[calc(1rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 text-marfil-100/85 drop-shadow-[0_0_10px_rgb(185_196_255/0.5)]"
      />
    </main>
  );
}
