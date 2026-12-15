import type { Icon } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

export interface OpcionEleccion<T extends string> {
  id: T;
  etiqueta: string;
  icono?: Icon;
}

/**
 * Elección sobre papel (Correcciones §16): en vez de píldoras de formulario, pequeñas fichas con
 * ícono; la elegida queda sellada en lacre. Botones con `aria-pressed` dentro de un fieldset.
 */
export function Eleccion<T extends string>({
  etiqueta,
  opciones,
  valor,
  onChange,
  permitirNinguna = false,
  descripcion,
  className,
}: {
  etiqueta: string;
  opciones: readonly OpcionEleccion<T>[];
  valor: T | null;
  onChange: (v: T | null) => void;
  permitirNinguna?: boolean;
  /** Aclaración solo para lector de pantalla. */
  descripcion?: string;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 font-display text-caption tracking-[0.14em] text-sepia-700 uppercase">
        {etiqueta}
        {descripcion && <span className="sr-only">. {descripcion}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o, i) => {
          const elegida = valor === o.id;
          const Icono = o.icono;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={elegida}
              onClick={() => onChange(permitirNinguna && elegida ? null : o.id)}
              className={cn(
                'flex min-h-11 items-center gap-2 rounded-[14px] px-3.5 py-2 text-body-sm',
                'transition-[background-color,color,border-color,transform,box-shadow] duration-(--dur-s) ease-standard',
                elegida
                  ? 'bg-[radial-gradient(circle_at_30%_25%,var(--color-vino-400),var(--color-lacre-600)_65%,var(--color-lacre-800))] text-papel-50 shadow-[0_2px_4px_rgb(60_10_20/0.35),inset_0_1px_0_rgb(255_255_255/0.15)]'
                  : 'border border-dashed border-sepia-500 text-tinta-700 hover:border-lacre-600 hover:text-lacre-600',
                elegida && (i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'),
              )}
            >
              {Icono && <Icono size={18} weight={elegida ? 'fill' : 'light'} aria-hidden="true" />}
              {o.etiqueta}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
