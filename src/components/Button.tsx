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
  'inline-flex items-center justify-center gap-2 select-none font-ui text-label rounded-control ' +
  'transition-[transform,background-color,box-shadow,color] duration-(--dur-xs) ease-standard ' +
  'active:scale-[0.97] aria-disabled:opacity-40 aria-disabled:cursor-not-allowed ' +
  'aria-disabled:active:scale-100';

const variants: Record<ButtonVariant, Record<ButtonSurface, string>> = {
  primary: {
    night:
      'px-5 text-noche-900 bg-[linear-gradient(180deg,var(--color-laton-300),var(--color-laton-400)_45%)] ' +
      'shadow-[inset_0_0_0_1px_var(--color-laton-300)] hover:brightness-105',
    paper:
      'px-5 text-noche-900 bg-[linear-gradient(180deg,var(--color-laton-300),var(--color-laton-400)_45%)] ' +
      'shadow-[inset_0_0_0_1px_var(--color-laton-300)] hover:brightness-105',
  },
  secondary: {
    night: 'px-5 text-laton-400 border border-laton-400 hover:bg-laton-400/10',
    paper: 'px-5 text-laton-600 border border-sepia-500 hover:bg-papel-200',
  },
  tertiary: {
    night: 'px-3 text-marfil-100 underline underline-offset-4 decoration-1',
    paper: 'px-3 text-estelar-600 underline underline-offset-4 decoration-1',
  },
  destructive: {
    night: 'px-5 bg-lacre-600 text-papel-100 hover:brightness-110',
    paper: 'px-5 bg-lacre-600 text-papel-100 hover:brightness-110',
  },
};

/**
 * Botón: primario latón, secundario (noche/papel), terciario (link) y destructivo (lacre).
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
