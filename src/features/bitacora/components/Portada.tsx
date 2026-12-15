import { useState } from 'react';
import { cn } from '@/lib/cn';
import { tonoLomo } from '../reglas';

const FONDO_LOMO = [
  'bg-lomo-0',
  'bg-lomo-1',
  'bg-lomo-2',
  'bg-lomo-3',
  'bg-lomo-4',
  'bg-lomo-5',
] as const;

/**
 * Portada generada (§3.5): "lomo" de cuero con costura, el título en letra de pluma y un tono
 * que sale del título.
 */
export function Lomo({
  titulo,
  autor,
  compacto = false,
  className,
}: {
  titulo: string;
  autor?: string | null;
  compacto?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-lomo={tonoLomo(titulo)}
      className={cn(
        'relative flex aspect-[2/3] flex-col items-center justify-center overflow-hidden rounded-paper p-2 text-center',
        FONDO_LOMO[tonoLomo(titulo)],
        'shadow-[inset_6px_0_0_rgb(0_0_0/0.25),inset_0_0_24px_rgb(0_0_0/0.35)]',
        className,
      )}
    >
      <span className="pointer-events-none absolute inset-1.5 rounded-paper border border-dashed border-laton-400/40" />
      <span
        className={cn(
          'relative line-clamp-4 font-hand text-laton-300',
          compacto ? 'text-[0.95rem] leading-tight' : 'text-h-sign leading-tight',
        )}
      >
        {titulo}
      </span>
      {autor && !compacto && (
        <span className="relative mt-2 line-clamp-2 text-caption text-bruma-300">{autor}</span>
      )}
    </div>
  );
}

/** Portada real si hay (y carga); si no, el lomo generado. */
export function PortadaLibro({
  src,
  titulo,
  autor,
  compacto = false,
  className,
}: {
  src: string | null;
  titulo: string;
  autor?: string | null;
  compacto?: boolean;
  className?: string;
}) {
  const [fallo, setFallo] = useState<string | null>(null);
  if (!src || fallo === src)
    return <Lomo titulo={titulo} autor={autor} compacto={compacto} className={className} />;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFallo(src)}
      className={cn(
        'aspect-[2/3] w-full rounded-paper bg-noche-800 object-cover shadow-paper',
        className,
      )}
    />
  );
}
