import { MagnifyingGlass } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

/** Buscador sobre el cielo: píldora de vidrio con lupa; el foco se enciende en luz estelar. */
export function CampoBusqueda({
  id,
  label,
  value,
  onChange,
  placeholder,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <MagnifyingGlass
        size={18}
        weight="light"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-bruma-300"
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'vidrio min-h-12 w-full rounded-pill py-2 pr-4 pl-11 text-body text-marfil-100',
          'placeholder:text-bruma-300/80 placeholder:italic',
          'transition-shadow duration-(--dur-s) focus:shadow-[0_0_0_1px_rgb(185_196_255/0.5),0_0_22px_rgb(154_123_216/0.35)] focus:outline-none',
        )}
      />
    </div>
  );
}
