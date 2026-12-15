import { useReducedMotion } from '@/lib/useReducedMotion';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { hashString } from '@/lib/paper';

interface Star {
  x: number;
  y: number;
  r: number;
  tone: 'marfil' | 'laton' | 'estelar';
  twinkle: boolean;
  dur: number;
  delay: number;
}

function makeStars(count: number, seed: number): Star[] {
  let s = seed;
  const rand = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 3266489909) >>> 0;
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, () => {
    const k = rand();
    return {
      x: rand() * 100,
      y: rand() * 100,
      // Tres tamaños (doc 4.3): 2, 3 y 5 px de diámetro.
      r: k < 0.7 ? 1 : k < 0.94 ? 1.5 : 2.5,
      tone: rand() < 0.75 ? 'marfil' : rand() < 0.5 ? 'laton' : 'estelar',
      twinkle: rand() < 0.13,
      dur: 3 + rand() * 4,
      delay: rand() * -7,
    };
  });
}

const fill = {
  marfil: 'var(--color-marfil-100)',
  laton: 'var(--color-laton-300)',
  estelar: 'var(--color-estelar-300)',
} as const;

export interface StarrySkyProps {
  className?: string;
  /** Cantidad de estrellas (≈ 60 por defecto). */
  count?: number;
  /** Halo de vela en la esquina. */
  candle?: boolean;
  seed?: string;
  /** Las estrellas "leen": titila un tercio del cielo, más rápido (espera de la carta). */
  intense?: boolean;
  /** Con fondo de noche propio (por defecto) o solo las estrellas, para superponer al `Cielo`. */
  fondo?: boolean;
}

/**
 * Cielo estrellado de fondo (decorativo). 10–15 % de las estrellas titilan (3–7 s);
 * se pausan cuando la pestaña no está visible y no titilan con reduced motion.
 */
export function StarrySky({
  className,
  count = 60,
  candle = false,
  seed = 'cielo',
  intense = false,
  fondo = true,
}: StarrySkyProps) {
  const reduce = useReducedMotion();
  const stars = useMemo(() => makeStars(count, hashString(seed)), [count, seed]);
  const [hidden, setHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  );

  useEffect(() => {
    const onChange = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      {fondo && <div className="texture-sky absolute inset-0" />}
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        {stars.map((st, i) => {
          const twinkle = st.twinkle || (intense && i % 3 === 0);
          const dur = intense ? 1.6 + (st.dur - 3) / 2 : st.dur;
          return (
            <circle
              key={i}
              cx={`${st.x}%`}
              cy={`${st.y}%`}
              r={st.r}
              fill={fill[st.tone]}
              opacity={st.twinkle || (twinkle && !reduce) ? undefined : 0.55 + (st.r - 1) * 0.25}
              className={twinkle && !reduce ? 'animate-twinkle' : undefined}
              style={
                twinkle && !reduce
                  ? {
                      animationDuration: `${dur.toFixed(2)}s`,
                      animationDelay: `${st.delay.toFixed(2)}s`,
                      animationPlayState: hidden ? 'paused' : 'running',
                    }
                  : undefined
              }
            />
          );
        })}
      </svg>
      {candle && <div className="candle-halo absolute inset-0 motion-safe:animate-candle" />}
    </div>
  );
}
