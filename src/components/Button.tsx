import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';
export type ButtonSurface = 'night' | 'paper';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Fondo sobre el que se apoya el botón (cambia colores del secundario y terciario). */
  surface?: ButtonSurface;
  compact?: boolean;
  icon?: ReactNode;
  block?: boolean;
}

const base =
  'inline-flex items-center justify-center gap-2 select-none font-ui text-label rounded-pill ' +
  'transition-[transform,background-color,box-shadow,color,border-color] duration-(--dur-s) ease-standard ' +
  'active:scale-[0.97] aria-disabled:opacity-40 aria-disabled:cursor-not-allowed ' +
  'aria-disabled:active:scale-100';

/** Dorado de vela con un halo suave (Correcciones §15). */
const dorado =
  'px-6 text-noche-950 bg-[linear-gradient(180deg,var(--color-laton-300),var(--color-laton-400)_60%)] ' +
  'shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_0_18px_rgb(224_194_127/0.28)] ' +
  'hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_0_26px_rgb(224_194_127/0.45)]';

const variants: Record<ButtonVariant, Record<ButtonSurface, string>> = {
  primary: { night: dorado, paper: dorado },
  secondary: {
    night:
      'vidrio px-6 text-laton-300 border-laton-400/45 hover:border-laton-300 hover:shadow-[0_0_18px_rgb(224_194_127/0.25)]',
    paper: 'px-6 text-lacre-600 border border-dashed border-sepia-500 hover:border-lacre-600',
  },
  tertiary: {
    night: 'px-3 text-bruma-300 underline underline-offset-4 decoration-1 hover:text-marfil-100',
    paper: 'px-3 text-lacre-600 underline underline-offset-4 decoration-1',
  },
  destructive: {
    night:
      'px-6 text-papel-50 bg-[radial-gradient(circle_at_35%_30%,var(--color-vino-400),var(--color-lacre-600)_70%)] hover:brightness-110',
    paper:
      'px-6 text-papel-50 bg-[radial-gradient(circle_at_35%_30%,var(--color-vino-400),var(--color-lacre-600)_70%)] hover:brightness-110',
  },
};

/**
 * Botón: primario dorado con halo, secundario de vidrio (noche) o punteado (papel), terciario
 * (link) y destructivo (lacre). Todos en píldora.
 * Deshabilitado = `aria-disabled` + opacidad 40 % (sigue siendo enfocable y anunciable).
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    surface = 'night',
    compact = false,
    block = false,
    icon,
    disabled,
    className,
    children,
    onClick,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-disabled={disabled || undefined}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      className={cn(
        base,
        compact ? 'min-h-11' : 'min-h-12',
        block && 'w-full',
        variants[variant][surface],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});
