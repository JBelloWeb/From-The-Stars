import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { firma, firmaPartes } from '@/lib/firma';
import { Chip } from './Chip';
import { Paper } from './Paper';
import { StarEight } from './icons/StarEight';

export interface QuoteCardProps {
  id: string;
  texto: string;
  personaje?: string | null;
  libro?: string | null;
  categorias?: string[];
  sellada?: boolean;
  /** `card` = archivo (q-body, truncado a 4 líneas); `feature` = respuesta/detalle (q-feature). */
  variant?: 'card' | 'feature';
  /** Idioma de la cita si difiere del español (nunca se traduce). */
  lang?: string;
  footer?: ReactNode;
  className?: string;
}

/** Firma "— Personaje, *Libro*" o "— Desde las Estrellas". */
export function Firma({ personaje, libro }: { personaje?: string | null; libro?: string | null }) {
  const partes = firmaPartes({ personaje, libro });
  const clase = 'font-quote text-q-source text-sepia-700 [font-variant-caps:all-small-caps]';
  if (!partes.personaje) return <p className={clase}>{firma({ personaje, libro })}</p>;
  return (
    <p className={clase}>
      <span className="sr-only">{firma({ personaje, libro })}</span>
      <span aria-hidden="true">
        — {partes.personaje}
        {partes.libro && (
          <>
            , <cite className="italic [font-variant-caps:normal]">{partes.libro}</cite>
          </>
        )}
      </span>
    </p>
  );
}

export function QuoteCard({
  id,
  texto,
  personaje,
  libro,
  categorias = [],
  sellada = false,
  variant = 'card',
  lang,
  footer,
  className,
}: QuoteCardProps) {
  const feature = variant === 'feature';
  return (
    <Paper as="figure" seed={id} className={cn('m-0', className)}>
      <div className="relative pl-6">
        <span
          aria-hidden="true"
          className="absolute -top-2 -left-1 font-quote text-[2.5rem] leading-none text-laton-600"
        >
          “
        </span>
        <blockquote
          lang={lang}
          className={cn(
            'font-quote text-tinta-900',
            feature ? 'text-q-feature italic' : 'text-q-body',
            !feature && 'line-clamp-4',
          )}
        >
          {texto}
        </blockquote>
      </div>
      {feature && (
        <p aria-hidden="true" className="my-3 text-center text-laton-600">
          —✦—
        </p>
      )}
      <figcaption
        className={cn('mt-3 flex items-start justify-between gap-3', feature && 'justify-center')}
      >
        <Firma personaje={personaje} libro={libro} />
        {sellada && (
          <span className="text-lacre-600" title="Sellada">
            <StarEight size={20} filled aria-hidden="true" />
            <span className="sr-only">Sellada</span>
          </span>
        )}
      </figcaption>
      {categorias.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Categorías">
          {categorias.map((c) => (
            <li key={c}>
              <Chip surface="paper">{c}</Chip>
            </li>
          ))}
        </ul>
      )}
      {footer}
    </Paper>
  );
}
