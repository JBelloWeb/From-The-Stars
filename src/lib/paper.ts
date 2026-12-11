/** Utilidades del papel: rotación fija por id y bordes deckle deterministas. */

/** Hash FNV-1a de 32 bits (estable entre sesiones). */
export function hashString(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** PRNG mulberry32. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rotación leve, fija por id, entre −max y +max grados (doc: ±0,6°). */
export function rotationFor(id: string, max = 0.6): number {
  const unit = hashString(id) / 0xffffffff; // 0..1
  return Math.round((unit * 2 - 1) * max * 100) / 100;
}

export const DECKLE_VARIANTS = 4;

function deckle(seed: number, amplitude = 1.6, steps = 28): string {
  const rand = prng(seed);
  const jitter = () => (rand() * amplitude).toFixed(2);
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) pts.push(`${((i / steps) * 100).toFixed(2)}% ${jitter()}px`);
  for (let i = 0; i < steps; i++)
    pts.push(`calc(100% - ${jitter()}px) ${((i / steps) * 100).toFixed(2)}%`);
  for (let i = 0; i < steps; i++)
    pts.push(`${(100 - (i / steps) * 100).toFixed(2)}% calc(100% - ${jitter()}px)`);
  for (let i = 0; i < steps; i++)
    pts.push(`${jitter()}px ${(100 - (i / steps) * 100).toFixed(2)}%`);
  return `polygon(${pts.join(', ')})`;
}

/** 4 variantes de borde deckle generadas una sola vez. */
export const DECKLE_PATHS: readonly string[] = Array.from({ length: DECKLE_VARIANTS }, (_, i) =>
  deckle(0x5eed + i * 7919),
);

export function deckleFor(id: string): string {
  return DECKLE_PATHS[hashString(id) % DECKLE_VARIANTS] ?? DECKLE_PATHS[0]!;
}
