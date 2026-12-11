import { Check } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ChipProps {
  children: ReactNode;
  /** Si se pasa, el chip es un botón con `aria-pressed`; si no, es una etiqueta. */
  onToggle?: (selected: boolean) => void;
  selected?: boolean;
  /** `paper` = chip mini dentro de tarjetas de papel. */
  surface?: 'night' | 'paper';
  className?: string;
}

/** Chip de categoría: pill de 32 px con área táctil de 44 px; activo = latón + check. */
export function Chip({
  children,
  onToggle,
  selected = false,
  surface = 'night',
  className,
}: ChipProps) {
  if (!onToggle || surface === 'paper') {
    return (
      <span
        className={cn(
          'inline-flex h-7 items-center rounded-pill px-3 text-caption',
          surface === 'paper'
            ? 'bg-papel-200 text-tinta-700'
            : 'border border-noche-400 text-marfil-100',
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
      <span
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-pill px-3 text-caption',
          'transition-colors duration-(--dur-s) ease-standard',
          selected
            ? 'bg-laton-400 text-noche-900'
            : 'border border-noche-400 text-marfil-100 group-hover:border-laton-400',
        )}
      >
        {selected && <Check size={16} weight="bold" aria-hidden="true" />}
        {children}
      </span>
    </button>
  );
}
