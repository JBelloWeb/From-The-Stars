import type { ElementType } from 'react';
import { cn } from '@/lib/cn';

/** Trazos del monograma (viewBox 0 0 100 100). Los usan también el favicon y los íconos PWA. */
export const MONOGRAMA_PATHS = {
  cuerpo:
    'M66 21.5 C58 16.5 48.5 15.5 40 18.5 C24 24 15 38.5 15 54 C15 72 29 86 47 86 C51 86 54.5 85.3 57.5 84 C47 84.5 38.5 80 34 72 C29.5 64.5 29 53.5 31.5 44 C34.5 32 42.5 23 54.5 21 C58.5 20.3 62.5 20.6 66 21.5 Z',
  cola: 'M47 86 C61 86.4 71.5 78.5 77.2 67 C71.6 77 61.5 83.6 50 84.4 Z',
  estrella:
    'M80 50.5 C80.9 56.6 82.4 58.1 88.5 59 C82.4 59.9 80.9 61.4 80 67.5 C79.1 61.4 77.6 59.9 71.5 59 C77.6 58.1 79.1 56.6 80 50.5 Z',
} as const;

/**
 * Monograma: una C de serifa alta con terminal en gota y la cola rematada en una estrella de
 * cuatro puntas (Correcciones §10). Decorativo salvo que se le pase `label`.
 */
export function Monograma({
  size = 48,
  label,
  className,
}: {
  size?: number;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      className={className}
    >
      <path d={MONOGRAMA_PATHS.cuerpo} />
      <circle cx="64.5" cy="30.5" r="9" />
      <path d={MONOGRAMA_PATHS.cola} />
      <path d={MONOGRAMA_PATHS.estrella} />
    </svg>
  );
}

/** Logotipo: monograma sobre el nombre en Cinzel (pantalla de entrada). */
export function Logo({ as: Tag = 'p', className }: { as?: ElementType; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <Monograma
        size={72}
        className="text-marfil-100 drop-shadow-[0_0_12px_rgb(185_196_255/0.45)]"
      />
      <Tag className="font-display text-title tracking-[0.18em] text-bruma-300 uppercase">
        From The Stars
      </Tag>
    </div>
  );
}
