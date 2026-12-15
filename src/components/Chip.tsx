import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Destello } from './icons/Destello';

export interface ChipProps {
  children: ReactNode;
  /** Si se pasa, el chip es un botón con `aria-pressed`; si no, es una etiqueta. */
  onToggle?: (selected: boolean) => void;
  selected?: boolean;
  /** `paper` = sobre papel (etiqueta mini en tarjetas o, con `onToggle`, chip de formulario). */
  surface?: 'night' | 'paper';
  className?: string;
}

/** Aspecto de chip compartido (también lo usan otros disparadores con forma de chip). */
export function claseChip(selected: boolean, surface: 'night' | 'paper' = 'night') {
  return cn(
    'inline-flex h-8 items-center gap-1.5 rounded-pill px-3.5 text-caption',
    'transition-[background-color,border-color,box-shadow,color] duration-(--dur-s) ease-standard',
    surface === 'night'
      ? selected
        ? 'border border-violeta-400/70 bg-[rgb(122_84_200/0.32)] text-marfil-100 shadow-[0_0_14px_rgb(154_123_216/0.45)]'
        : 'vidrio text-bruma-300 group-hover:border-estelar-300/40 group-hover:text-marfil-100'
      : selected
        ? 'bg-[radial-gradient(circle_at_35%_30%,var(--color-vino-400),var(--color-lacre-600)_70%)] text-papel-50 shadow-[0_1px_2px_rgb(0_0_0/0.35)]'
        : 'border border-dashed border-sepia-500 text-tinta-700 group-hover:border-lacre-600 group-hover:text-lacre-600',
  );
}

/**
 * Chip de categoría (Correcciones §15): píldora de vidrio sobre el cielo que se enciende en violeta
 * con una estrella al elegirla; sobre papel, trazo punteado que se vuelve lacre. Área táctil de 44 px.
 */
export function Chip({
  children,
  onToggle,
  selected = false,
  surface = 'night',
  className,
}: ChipProps) {
  if (!onToggle) {
    return (
      <span
        className={cn(
          'inline-flex h-7 items-center rounded-pill px-3 text-caption',
          surface === 'paper'
            ? 'bg-papel-200/80 text-tinta-700 [font-variant-caps:all-small-caps] tracking-wide'
            : 'vidrio text-marfil-100',
          className,
        )}
      >
        {children}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onToggle(!selected)}
      className={cn(
        // Área táctil de 44 px con el chip visible de 32 px centrado.
        'group inline-flex min-h-11 shrink-0 items-center',
        className,
      )}
    >
      <span className={claseChip(selected, surface)}>
        {selected && <Destello size={10} />}
        {children}
      </span>
    </button>
  );
}
