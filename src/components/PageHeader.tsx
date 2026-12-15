import { ArrowLeft } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Ornamento } from './Ornamento';

/**
 * Cabecera de pantalla sobre la noche. Arriba, la vuelta (al escritorio o a la pantalla anterior)
 * escrita con todas las letras (Correcciones §18) y la acción; abajo, el título en Cinzel con un
 * ornamento de estrella.
 */
export function PageHeader({
  title,
  back,
  backLabel,
  action,
}: {
  title: string;
  back?: string;
  /** Texto de la vuelta cuando `back` no es el escritorio (por defecto "Volver"). */
  backLabel?: string;
  action?: ReactNode;
}) {
  const destino = back ?? '/';
  const etiqueta = back ? (backLabel ?? 'Volver') : 'Escritorio';
  return (
    <header className="pt-[env(safe-area-inset-top)]">
      <div className="flex min-h-14 items-center justify-between gap-2">
        <Link
          to={destino}
          aria-label={back ? etiqueta : 'Volver al escritorio'}
          className="group -ml-2 inline-flex min-h-11 items-center gap-2 rounded-pill px-2 text-bruma-300 transition-colors duration-(--dur-s) hover:text-marfil-100"
        >
          <ArrowLeft
            size={20}
            weight="light"
            aria-hidden="true"
            className="transition-transform duration-(--dur-s) group-hover:-translate-x-0.5"
          />
          <span className="font-display text-caption tracking-[0.16em] uppercase">{etiqueta}</span>
        </Link>
        {action && <div className="flex items-center">{action}</div>}
      </div>
      <h1 className="mt-1 text-center font-display text-title tracking-[0.12em] text-marfil-100 uppercase [text-shadow:0_0_18px_rgb(185_196_255/0.35)]">
        {title}
      </h1>
      <Ornamento className="mt-2 mb-5" />
    </header>
  );
}
