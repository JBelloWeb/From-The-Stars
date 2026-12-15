import { cn } from '@/lib/cn';
import { Destello } from './icons/Destello';

/**
 * Pestañas sobre el cielo (Correcciones §15): nombres en Cinzel; la elegida se ilumina con una
 * estrella debajo. Botones con `aria-pressed` dentro de un grupo con nombre.
 */
export function Pestanas<T extends string>({
  label,
  opciones,
  valor,
  onChange,
  className,
}: {
  label: string;
  opciones: readonly { id: T; etiqueta: string }[];
  valor: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'relative mb-4 flex justify-center gap-5 border-b border-marfil-100/10',
        className,
      )}
    >
      {opciones.map((o) => {
        const activa = o.id === valor;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={activa}
            onClick={() => onChange(o.id)}
            className={cn(
              'relative min-h-11 px-1 pb-2 font-display text-[0.75rem] tracking-[0.08em] whitespace-nowrap uppercase',
              'transition-colors duration-(--dur-s) ease-standard',
              activa
                ? 'text-marfil-100 [text-shadow:0_0_12px_rgb(185_196_255/0.55)]'
                : 'text-bruma-300 hover:text-marfil-100',
            )}
          >
            {o.etiqueta}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-x-0 -bottom-px flex justify-center transition-opacity duration-(--dur-s)',
                activa ? 'opacity-100' : 'opacity-0',
              )}
            >
              <span className="absolute bottom-0 h-px w-full bg-[linear-gradient(to_right,transparent,var(--color-estelar-300),transparent)]" />
              <Destello
                size={10}
                className="relative translate-y-1/2 text-estelar-300 drop-shadow-[0_0_6px_rgb(185_196_255/0.9)]"
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
