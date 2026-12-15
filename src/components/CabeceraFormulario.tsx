import { X } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { Ornamento } from './Ornamento';

/**
 * Cabecera de los formularios de alta y edición: "Cancelar" a la izquierda, el sello dorado de
 * "Guardar" a la derecha y el título en Cinzel con su ornamento.
 */
export function CabeceraFormulario({
  titulo,
  cerrar,
  formId,
  guardando,
}: {
  titulo: string;
  cerrar: string;
  formId: string;
  guardando: boolean;
}) {
  return (
    <header className="pt-[env(safe-area-inset-top)]">
      <div className="flex min-h-14 items-center justify-between gap-2">
        <Link
          to={cerrar}
          aria-label="Cerrar sin guardar"
          className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-pill px-2 text-bruma-300 transition-colors duration-(--dur-s) hover:text-marfil-100"
        >
          <X size={18} weight="light" aria-hidden="true" />
          <span className="font-display text-caption tracking-[0.16em] uppercase">Cancelar</span>
        </Link>
        <button
          type="submit"
          form={formId}
          aria-disabled={guardando || undefined}
          className="min-h-11 rounded-pill bg-[linear-gradient(180deg,var(--color-laton-300),var(--color-laton-400)_60%)] px-5 font-display text-caption tracking-[0.14em] text-noche-950 uppercase shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_0_18px_rgb(224_194_127/0.3)] transition-shadow duration-(--dur-s) hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_0_26px_rgb(224_194_127/0.45)] aria-disabled:opacity-40"
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <h1 className="mt-1 text-center font-display text-title tracking-[0.12em] text-marfil-100 uppercase [text-shadow:0_0_18px_rgb(185_196_255/0.35)]">
        {titulo}
      </h1>
      <Ornamento className="mt-2 mb-4" />
    </header>
  );
}
