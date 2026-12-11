import { describe, expect, it } from 'vitest';
import { DECKLE_PATHS, deckleFor, hashString, rotationFor } from './paper';

describe('paper utils', () => {
  it('hashString es estable', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });

  it('rotationFor queda dentro de ±0,6° y es determinista', () => {
    for (const id of ['a', 'b', 'cita-1', 'x'.repeat(40), '']) {
      const r = rotationFor(id);
      expect(Math.abs(r)).toBeLessThanOrEqual(0.6);
      expect(rotationFor(id)).toBe(r);
    }
  });

  it('deckleFor devuelve una de las variantes', () => {
    expect(DECKLE_PATHS).toHaveLength(4);
    expect(DECKLE_PATHS).toContain(deckleFor('cita-42'));
    expect(deckleFor('cita-42').startsWith('polygon(')).toBe(true);
  });
});
