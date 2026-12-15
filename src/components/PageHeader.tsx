import { ArrowLeft } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Monograma } from './Logo';

/** Cabecera de pantalla sobre la noche: vuelta (flecha o monograma al escritorio), título y acción. */
export function PageHeader({
  title,
  back,
  action,
}: {
  title: string;
  back?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex min-h-14 items-center gap-2 pt-[env(safe-area-inset-top)]">
      {back ? (
        <Link
          to={back}
          aria-label="Volver"
          className="-ml-2 grid size-11 place-items-center rounded-full text-marfil-100"
        >
          <ArrowLeft size={24} weight="light" aria-hidden="true" />
        </Link>
      ) : (
        <Link
          to="/"
          aria-label="Volver al escritorio"
          className="-ml-2 grid size-11 place-items-center rounded-full text-marfil-100"
        >
          <Monograma size={30} />
        </Link>
      )}
      <h1 className="flex-1 text-title text-marfil-100">{title}</h1>
      {action}
    </header>
  );
}
