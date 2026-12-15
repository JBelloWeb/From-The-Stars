/**
 * Ritual de envío (doc 02 §6.2): "se dobla, se sella y se vuelve niebla estrellada" en ≈ 2,4 s.
 * Web Animations API + un canvas efímero para la niebla y el polvo de estrellas: sin Motion, sin layout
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
  /** Texto de la carta: se oculta al pasar los 90°. */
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

    // 4. Niebla estrellada (1200–2400 ms, Correcciones §17): el sobre sube apenas, se desenfoca
    //    y se deshace en polvo de estrellas y bocanadas de niebla violeta que se esparcen.
    a(
      p.sobre,
      [
        { transform: 'translateY(0) scale(1)', opacity: 1, filter: 'blur(0px)' },
        {
          transform: 'translateY(-4vh) scale(0.96)',
          opacity: 0.9,
          filter: 'blur(1px)',
          offset: 0.3,
        },
        { transform: 'translateY(-10vh) scale(1.08)', opacity: 0, filter: 'blur(10px)' },
      ],
      { delay: 1200, duration: 1000, easing: EASE.exit },
    );

    timers.push(
      setTimeout(() => {
        quitarPolvo = nieblaEstrellada(p.sobre);
      }, 1350),
    );
  }

  return () => {
    timers.forEach(clearTimeout);
    anims.forEach((x) => x.cancel());
    quitarPolvo();
  };
}

interface Mota {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  vida: number;
  retraso: number;
  fase: number;
  /** Destello de cuatro puntas en vez de punto. */
  destello: boolean;
}

interface Bocanada {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r0: number;
  r1: number;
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

/** `rgb(r g b)` / `rgb(r, g, b)` → `rgba(r, g, b, a)`. */
function conAlfa(color: string, alfa: number): string {
  const n = color.match(/[\d.]+/g)?.slice(0, 3) ?? ['185', '196', '255'];
  return `rgba(${n.join(', ')}, ${alfa})`;
}

function destello(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/**
 * Niebla estrellada (Correcciones §17): donde estaba el sobre se abre una nube de ~200 motas de
 * polvo estelar (marfil, estelar, violeta y latón) que se esparcen hacia arriba y hacia los
 * costados, frenando y ondulando, con algunos destellos de cuatro puntas, y bocanadas de niebla
 * violeta que crecen y se disipan. Canvas fijo de ≈ 2,2 s que se quita solo.
 */
export function nieblaEstrellada(origen: HTMLElement): () => void {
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

  const marfil = colorDeToken('text-marfil-100');
  const estelar = colorDeToken('text-estelar-300');
  const violeta = colorDeToken('text-violeta-400');
  const laton = colorDeToken('text-laton-300');
  const tonos = [marfil, estelar, estelar, violeta, laton];

  const cx = rect.left + rect.width / 2;
  // El sobre ya subió un poco cuando empieza la niebla.
  const cy = rect.top + rect.height / 2 - h * 0.06;
  const ancho = Math.max(120, rect.width * 0.8);
  const alto = Math.max(40, rect.height * 0.35);
  const azar = (a: number, b: number) => a + Math.random() * (b - a);

  const motas: Mota[] = Array.from({ length: 210 }, (_, i) => {
    const ang = azar(-Math.PI, 0) + azar(-0.5, 0.5); // sobre todo hacia arriba
    const vel = azar(25, 140);
    return {
      x: cx + azar(-0.5, 0.5) * ancho,
      y: cy + azar(-0.5, 0.5) * alto,
      vx: Math.cos(ang) * vel,
      vy: Math.sin(ang) * vel - azar(10, 50),
      r: Math.random() < 0.85 ? azar(0.4, 1.3) : azar(1.4, 2.2),
      color: tonos[i % tonos.length]!,
      vida: azar(900, 2000),
      retraso: azar(0, 350),
      fase: azar(0, Math.PI * 2),
      destello: i % 23 === 0,
    };
  });

  const bocanadas: Bocanada[] = Array.from({ length: 9 }, (_, i) => ({
    x: cx + azar(-0.4, 0.4) * ancho,
    y: cy + azar(-0.4, 0.4) * alto,
    vx: azar(-30, 30),
    vy: azar(-45, -10),
    r0: azar(20, 50),
    r1: azar(110, 190),
    color: i % 3 === 0 ? estelar : violeta,
    vida: azar(1400, 2100),
  }));

  const inicio = performance.now();
  let raf = 0;
  const DURACION = 2300;

  const cuadro = (ahora: number) => {
    const t = ahora - inicio;
    ctx.clearRect(0, 0, w, h);

    // Niebla: gradientes radiales suaves que crecen y se apagan.
    ctx.globalCompositeOperation = 'screen';
    for (const b of bocanadas) {
      if (t > b.vida) continue;
      const k = t / b.vida;
      const s = t / 1000;
      const x = b.x + b.vx * s;
      const y = b.y + b.vy * s;
      const r = b.r0 + (b.r1 - b.r0) * (1 - (1 - k) ** 2);
      const alfa = 0.22 * Math.sin(Math.PI * Math.min(1, k * 1.4)) * (1 - k);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, conAlfa(b.color, alfa));
      g.addColorStop(1, conAlfa(b.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Polvo de estrellas: frena (arrastre) y ondula; titila mientras se apaga.
    for (const m of motas) {
      const tm = t - m.retraso;
      if (tm < 0 || tm > m.vida) continue;
      const s = tm / 1000;
      const freno = (1 - Math.exp(-1.6 * s)) / 1.6;
      const x = m.x + m.vx * freno + Math.sin(m.fase + s * 3) * 6 * s;
      const y = m.y + m.vy * freno - 8 * s * s;
      const k = tm / m.vida;
      const brillo = 0.65 + 0.35 * Math.sin(m.fase + s * 14);
      ctx.globalAlpha = Math.min(1, tm / 120) * (1 - k) * brillo;
      ctx.fillStyle = m.color;
      if (m.destello) {
        destello(ctx, x, y, m.r * 3.2);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (m.r > 1.3) {
        ctx.globalAlpha *= 0.25;
        ctx.beginPath();
        ctx.arc(x, y, m.r * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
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
