import { ArrowLeft } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** Cabecera de pantalla sobre la noche: título t-title y acción opcional. */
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
      {back && (
        <Link
          to={back}
          aria-label="Volver"
          className="-ml-2 grid size-11 place-items-center rounded-full text-marfil-100"
        >
          <ArrowLeft size={24} weight="light" aria-hidden="true" />
        </Link>
      )}
      <h1 className="flex-1 text-title text-marfil-100">{title}</h1>
      {action}
    </header>
  );
}
