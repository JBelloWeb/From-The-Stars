import type { KeyboardEvent, MouseEvent } from 'react';
import { StarEight } from '@/components/icons/StarEight';
import { cn } from '@/lib/cn';
import {
  PUNTUACION_MAX,
  estrellas,
  formatearPuntuacion,
  pasoPuntuacion,
  textoPuntuacion,
  valorDesdeToque,
} from '../reglas';

function Estrella({ tipo, tamano }: { tipo: 'llena' | 'media' | 'vacia'; tamano: number }) {
  return (
    <span className="relative inline-block" style={{ width: tamano, height: tamano }}>
      <StarEight size={tamano} className="absolute inset-0 opacity-60" />
      {tipo !== 'vacia' && (
        <span
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: tipo === 'media' ? tamano / 2 : tamano }}
        >
          <StarEight size={tamano} filled />
        </span>
      )}
    </span>
  );
}

/** Solo lectura: estrellas de 8 puntas con medias (§5.7 del diseño). */
export function EstrellasFijas({
  valor,
  tamano = 18,
  className,
}: {
  valor: number | null;
  tamano?: number;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={textoPuntuacion(valor)}
      className={cn('inline-flex items-center gap-0.5 text-laton-600', className)}
    >
      {estrellas(valor).map((t, i) => (
        <Estrella key={i} tipo={t} tamano={tamano} />
      ))}
    </span>
  );
}

/**
 * Control de puntuación: tocar la mitad izquierda de una estrella da media estrella; con teclado,
 * flechas de a 0,5 (Inicio = sin puntuar, Fin = 5). `role="slider"` con valor 0–5 (0 = sin puntuar).
 */
export function EstrellasPuntuacion({
  valor,
  onChange,
  deshabilitado = false,
  motivo,
  etiqueta = 'Puntuación',
  tamano = 30,
}: {
  valor: number | null;
  onChange: (valor: number | null) => void;
  deshabilitado?: boolean;
  /** Se muestra debajo cuando está deshabilitado. */
  motivo?: string;
  etiqueta?: string;
  tamano?: number;
}) {
  const cambiar = (v: number | null) => {
    if (!deshabilitado && v !== valor) onChange(v);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const mapa: Record<string, () => number | null> = {
      ArrowRight: () => pasoPuntuacion(valor, 0.5),
      ArrowUp: () => pasoPuntuacion(valor, 0.5),
      ArrowLeft: () => pasoPuntuacion(valor, -0.5),
      ArrowDown: () => pasoPuntuacion(valor, -0.5),
      Home: () => null,
      End: () => PUNTUACION_MAX,
    };
    const f = mapa[e.key];
    if (!f) return;
    e.preventDefault();
    cambiar(f());
  };

  const onClick = (indice: number) => (e: MouseEvent<HTMLSpanElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mitadIzquierda = r.width > 0 && e.clientX - r.left < r.width / 2;
    const nuevo = valorDesdeToque(indice, mitadIzquierda);
    // Tocar de nuevo el mismo valor lo borra.
    cambiar(nuevo === valor ? null : nuevo);
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={valor ?? 0}
        aria-valuetext={textoPuntuacion(valor)}
        aria-disabled={deshabilitado || undefined}
        aria-describedby={deshabilitado && motivo ? 'estrellas-motivo' : undefined}
        title={deshabilitado ? motivo : undefined}
        onKeyDown={onKeyDown}
        className={cn(
          'inline-flex w-fit items-center rounded-control text-laton-600',
          deshabilitado && 'opacity-40',
        )}
      >
        {estrellas(valor).map((t, i) => (
          <span
            key={i}
            data-estrella={i + 1}
            onClick={onClick(i + 1)}
            className={cn('grid h-11 place-items-center', !deshabilitado && 'cursor-pointer')}
            style={{ width: Math.max(44, tamano + 8) }}
          >
            <Estrella tipo={t} tamano={tamano} />
          </span>
        ))}
        <span aria-hidden="true" className="ml-1 min-w-8 text-body-sm text-sepia-700">
          {valor !== null && formatearPuntuacion(valor)}
        </span>
      </div>
      {deshabilitado && motivo && (
        <p id="estrellas-motivo" className="text-body-sm text-sepia-700">
          {motivo}
        </p>
      )}
    </div>
  );
}
