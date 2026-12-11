/**
 * Ritual de envío (doc 02 §6.2): "se dobla, se sella y se vuelve estrellas" en ≈ 2,4 s.
 * Web Animations API + un canvas efímero para el polvo de estrellas: sin Motion, sin layout
 * (solo transform / opacity). La duración la controla `useCarta`; esto es solo lo que se ve.
 */

// Easings de 02_Diseno §6.1 (los mismos valores que `--ease-*` en tokens.css).
export const EASE = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  enter: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
  exit: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  paper: 'cubic-bezier(0.45, 0.05, 0.25, 1)',
} as const;

export interface PiezasRitual {
  /** Contenedor que asciende y se disuelve (papel + lacre). */
  sobre: HTMLElement;
  /** El papel que se pliega. */
  papel: HTMLElement;
  /** Texto y renglones: se ocultan al pasar los 90°. */
  contenido: HTMLElement;
  /** Sombra de los pliegues. */
  pliegue: HTMLElement | null;
  /** Lacre pequeño que sella el sobre. */
  lacre: HTMLElement;
  /** Botón del sello (presión). */
  sello: HTMLElement | null;
}

const puedeAnimar = (el: Element | null): el is HTMLElement =>
  !!el && typeof (el as HTMLElement).animate === 'function';

/** Lanza el ritual. Devuelve una función que lo cancela y deja todo como estaba. */
export function animarEnvio(p: PiezasRitual, reduce: boolean): () => void {
  if (!puedeAnimar(p.sobre)) return () => {};
  const anims: Animation[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  let quitarPolvo: () => void = () => {};
  const a = (el: HTMLElement | null, k: Keyframe[], o: KeyframeAnimationOptions) => {
    if (puedeAnimar(el)) anims.push(el.animate(k, { fill: 'both', ...o }));
  };

  if (reduce) {
    // 6.5: sin pliegue ni partículas, fundido de 200 ms.
    a(p.sobre, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'linear' });
    a(p.sello, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'linear' });
  } else {
    if (typeof navigator !== 'undefined') navigator.vibrate?.(10);

    // 1. Presión del sello (0–240 ms) y el botón se retira.
    a(
      p.sello,
      [
        { transform: 'scale(1)', opacity: 1 },
        { transform: 'scale(0.92)', opacity: 1, offset: 0.25 },
        { transform: 'scale(1)', opacity: 1, offset: 0.5 },
        { transform: 'scale(1)', opacity: 0 },
      ],
      { duration: 480, easing: EASE.standard },
    );

    // 2. Pliegue (240–900 ms): en dos y en cuatro, con perspectiva; el texto se oculta.
    a(
      p.papel,
      [
        { transform: 'perspective(800px) rotateX(0deg) scale(1, 1)' },
        { transform: 'perspective(800px) rotateX(14deg) scale(1, 0.5)', offset: 0.5 },
        { transform: 'perspective(800px) rotateX(-8deg) scale(0.88, 0.22)' },
      ],
      { delay: 240, duration: 660, easing: EASE.paper },
    );
    a(p.contenido, [{ opacity: 1 }, { opacity: 0 }], {
      delay: 240,
      duration: 260,
      easing: EASE.standard,
    });
    a(p.pliegue, [{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0.35 }], {
      delay: 240,
      duration: 660,
      easing: EASE.paper,
    });

    // 3. Lacre (900–1200 ms).
    a(
      p.lacre,
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(1.3)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
      ],
      { delay: 900, duration: 300, easing: EASE.enter },
    );

    // 4. Ascenso y disolución (1200–2400 ms).
    a(
      p.sobre,
      [
        { transform: 'translateY(0) scale(1)', opacity: 1 },
        { opacity: 1, offset: 0.5 },
        { transform: 'translateY(-40vh) scale(0.4)', opacity: 0 },
      ],
      { delay: 1200, duration: 1200, easing: EASE.exit },
    );

    const inicial = p.sobre.getBoundingClientRect();
    const destino = {
      x: inicial.left + inicial.width / 2,
      y: Math.max(24, inicial.top + inicial.height / 2 - window.innerHeight * 0.4),
    };
    timers.push(
      setTimeout(() => {
        quitarPolvo = polvoDeEstrellas(p.sobre, destino);
      }, 1800),
    );
  }

  return () => {
    timers.forEach(clearTimeout);
    anims.forEach((x) => x.cancel());
    quitarPolvo();
  };
}

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  vida: number;
}

/** Color de un token leído del CSS (sin hex en el código). */
function colorDeToken(clase: string): string {
  const probe = document.createElement('span');
  probe.className = clase;
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

/**
 * 24–40 partículas de 2–3 px (latón y estelar) que suben y se apagan en 800 ms, y una estrella
 * que brilla en `destino`, donde desaparece el sobre (scale 1 → 1,8 → 1, 600 ms). Canvas fijo, se quita solo.
 */
export function polvoDeEstrellas(
  origen: HTMLElement,
  destino: { x: number; y: number },
): () => void {
  const rect = origen.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return () => {};

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: `${w}px`,
    height: `${h}px`,
    pointerEvents: 'none',
    zIndex: '40',
  });
  document.body.appendChild(canvas);
  ctx.scale(dpr, dpr);

  const colores = [colorDeToken('text-laton-300'), colorDeToken('text-estelar-300')];
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const particulas: Particula[] = Array.from({ length: 32 }, (_, i) => ({
    x: cx + (Math.random() - 0.5) * Math.max(40, rect.width * 0.5),
    y: cy + (Math.random() - 0.5) * Math.max(16, rect.height * 0.5),
    vx: (Math.random() - 0.5) * 50,
    vy: -(60 + Math.random() * 110),
    r: 1 + Math.random() * 0.5,
    color: colores[i % 2]!,
    vida: 600 + Math.random() * 200,
  }));

  const inicio = performance.now();
  let raf = 0;
  const DURACION = 1300;

  const cuadro = (ahora: number) => {
    const t = ahora - inicio;
    ctx.clearRect(0, 0, w, h);
    for (const p of particulas) {
      if (t > p.vida) continue;
      const s = t / 1000;
      ctx.globalAlpha = 1 - t / p.vida;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + p.vx * s, p.y + p.vy * s, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Una estrella del cielo brilla donde se fue la carta (de 500 a 1100 ms).
    const tb = t - 500;
    if (tb > 0 && tb < 600) {
      const k = tb / 600;
      const escala = 1 + 0.8 * Math.sin(k * Math.PI);
      ctx.globalAlpha = Math.sin(k * Math.PI);
      ctx.fillStyle = colores[1]!;
      ctx.beginPath();
      ctx.arc(destino.x, destino.y, 1.5 * escala, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha *= 0.25;
      ctx.beginPath();
      ctx.arc(destino.x, destino.y, 5 * escala, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (t < DURACION) raf = requestAnimationFrame(cuadro);
    else canvas.remove();
  };
  raf = requestAnimationFrame(cuadro);

  return () => {
    cancelAnimationFrame(raf);
    canvas.remove();
  };
}

/** Escalonado por palabra (45–60 ms) comprimido para que la escritura no supere 4 s (§6.3). */
export const PALABRA_MS = 280;
export const TOPE_ESCRITURA_MS = 4000;
export function escalonado(palabras: number): number {
  if (palabras <= 1) return 0;
  return Math.min(52, (TOPE_ESCRITURA_MS - PALABRA_MS) / (palabras - 1));
}
export function duracionEscritura(palabras: number): number {
  if (palabras === 0) return 0;
  return (palabras - 1) * escalonado(palabras) + PALABRA_MS;
}
