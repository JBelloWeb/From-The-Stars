import type { Icon } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

const clase =
  'vidrio grid size-11 place-items-center rounded-full text-laton-300 ' +
  'transition-[box-shadow,color] duration-(--dur-s) ease-standard ' +
  'hover:text-marfil-100 hover:shadow-[0_0_18px_rgb(224_194_127/0.35)]';

/** Acción de cabecera: ícono en un círculo de vidrio. Enlace si recibe `to`, si no botón. */
export function BotonIcono({
  icon: Icono,
  label,
  to,
  onClick,
  className,
}: {
  icon: Icon;
  label: string;
  to?: string;
  onClick?: () => void;
  className?: string;
}) {
  const icono = <Icono size={22} weight="light" aria-hidden="true" />;
  return to ? (
    <Link to={to} aria-label={label} className={cn(clase, className)}>
      {icono}
    </Link>
  ) : (
    <button type="button" aria-label={label} onClick={onClick} className={cn(clase, className)}>
      {icono}
    </button>
  );
}
