import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import { hashString } from '@/lib/paper';
import { tonoLomo } from '../reglas';
import type { LibroEstante } from '../tipos';

const CUERO = [
  'bg-lomo-0',
  'bg-lomo-1',
  'bg-lomo-2',
  'bg-lomo-3',
  'bg-lomo-4',
  'bg-lomo-5',
] as const;

/** Alto de cada estante (lomo más alto + aire) y grosor de la tabla, en px. */
const FILA = 184;
const TABLA = 12;

/** Medidas del lomo: salen del id, así cada libro conserva su forma entre visitas. */
export function medidasLomo(id: string): { ancho: number; alto: number; bandas: boolean } {
  const h = hashString(id);
  return {
    ancho: 34 + (h % 19), // 34–52 px
    alto: 128 + ((h >>> 5) % 36), // 128–163 px
    bandas: ((h >>> 11) & 1) === 1,
  };
}

/**
 * Bitácora como estantería (Correcciones §11): cada libro es un lomo de cuero parado sobre una
 * tabla de madera, con el título en vertical. El que se está leyendo asoma un poco.
 */
export function Estante({ libros }: { libros: LibroEstante[] }) {
  return (
    <ul
      aria-label="Libros"
      className="-mx-screen flex flex-wrap items-end gap-x-[3px] px-screen"
      style={{
        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${FILA - TABLA}px, var(--color-madera-500) ${FILA - TABLA}px ${FILA - TABLA + 2}px, var(--color-madera-700) ${FILA - TABLA + 2}px ${FILA}px)`,
      }}
    >
      {libros.map((l) => {
        const { ancho, alto, bandas } = medidasLomo(l.id);
        const leyendo = l.estado === 'leyendo';
        return (
          <li key={l.id} className="flex items-end" style={{ height: FILA, paddingBottom: TABLA }}>
            <Link
              to={`/libros/${l.id}`}
              aria-label={[l.titulo, l.autor, leyendo && 'leyendo'].filter(Boolean).join(', ')}
              style={{ width: ancho, height: alto }}
              className={cn(
                'group relative flex justify-center overflow-hidden rounded-t-[3px] rounded-b-[1px] py-3',
                CUERO[tonoLomo(l.titulo)],
                'shadow-[inset_3px_0_0_rgb(255_255_255/0.08),inset_-4px_0_6px_rgb(0_0_0/0.35),2px_0_3px_rgb(0_0_0/0.35)]',
                'transition-transform duration-(--dur-s) ease-standard hover:-translate-y-1.5 focus-visible:-translate-y-1.5',
                leyendo && '-translate-y-2.5 shadow-[0_0_14px_rgb(244_184_96/0.35)]',
              )}
            >
              {bandas && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-2 h-[3px] border-y border-laton-400/60"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-2 h-[3px] border-y border-laton-400/60"
                  />
                </>
              )}
              <span
                aria-hidden="true"
                className="overflow-hidden font-quote text-[0.8125rem] leading-none font-semibold text-ellipsis whitespace-nowrap text-laton-300 [writing-mode:vertical-rl]"
              >
                {l.titulo}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
