import { useReducedMotion } from '@/lib/useReducedMotion';
import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { deckleFor, rotationFor } from '@/lib/paper';

export interface PaperProps extends HTMLAttributes<HTMLElement> {
  /** Id estable: define la rotación leve y la variante de borde deckle. */
  seed?: string;
  /** Desactiva la rotación (formularios, pantallas inmersivas). */
  flat?: boolean;
  /** Elemento raíz (por defecto `div`). */
  as?: ElementType;
  padded?: boolean;
  children?: ReactNode;
}

/**
 * Papel: pergamino `papel-100` con textura de fibra, borde deckle (clip-path) y sombra que sigue
 * el borde (drop-shadow en el contenedor). Rotación fija por id entre −0,6° y 0,6°; 0° con
 * reduced motion.
 */
export function Paper({
  seed = 'papel',
  flat = false,
  as: Tag = 'div',
  padded = true,
  className,
  children,
  style,
  ...rest
}: PaperProps) {
  const reduce = useReducedMotion();
  const rotation = flat || reduce ? 0 : rotationFor(seed);

  return (
    <Tag
      {...rest}
      data-paper=""
      className={cn(
        'on-paper relative text-text-on-paper',
        '[filter:drop-shadow(0_1px_1px_rgb(0_0_0/0.35))_drop-shadow(0_8px_14px_rgb(0_0_0/0.35))]',
        className,
      )}
      style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined, ...style }}
    >
      <div
        className={cn('texture-paper rounded-paper', padded && 'px-paper py-5')}
        style={{ clipPath: deckleFor(seed) }}
      >
        {children}
      </div>
    </Tag>
  );
}
