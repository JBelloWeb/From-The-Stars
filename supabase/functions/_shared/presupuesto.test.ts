import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  costo, MODELO_IA, mesActual, PRECIO_ENTRADA_USD_MTOK, PRECIO_SALIDA_USD_MTOK, superaTope, topeUsd,
} from './presupuesto.ts';

describe('constantes', () => {
  it('usa Haiku 5.5 con sus precios', () => {
    assert.equal(MODELO_IA, 'claude-haiku-5-5');
    assert.equal(PRECIO_ENTRADA_USD_MTOK, 0.1);
    assert.equal(PRECIO_SALIDA_USD_MTOK, 0.5);
  });
});

describe('mesActual', () => {
  it('formatea AAAA-MM en UTC', () => {
    assert.equal(mesActual(new Date('2026-12-11T10:00:00Z')), '2026-12');
    assert.equal(mesActual(new Date('2027-01-01T00:00:00Z')), '2027-01');
    assert.equal(mesActual(new Date('2026-02-28T23:59:59Z')), '2026-02');
    assert.match(mesActual(), /^\d{4}-(0[1-9]|1[0-2])$/);
  });
});

describe('costo', () => {
  it('calcula entrada + salida por MTok', () => {
    assert.equal(costo({ input_tokens: 100_000, output_tokens: 0 }), 0.01);
    assert.equal(costo({ input_tokens: 0, output_tokens: 1_000_000 }), 0.5);
    assert.equal(costo({ input_tokens: 1500, output_tokens: 300 }), 0.0003);
  });

  it('ignora valores inválidos y suma caché', () => {
    assert.equal(costo({ input_tokens: -5, output_tokens: Number.NaN }), 0);
    assert.equal(costo({ input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 100_000 }), 0.001);
  });

  it('aplica la tarifa de prompt largo por encima de 100K tokens', () => {
    assert.equal(costo({ input_tokens: 200_000, output_tokens: 0 }), 0.1);
  });
});

describe('tope', () => {
  it('por defecto es US$5', () => {
    assert.equal(topeUsd(() => undefined), 5);
    assert.equal(topeUsd(() => 'basura'), 5);
    assert.equal(topeUsd(() => '-1'), 5);
  });

  it('se configura por FTS_TOPE_IA_USD', () => {
    assert.equal(topeUsd((n) => (n === 'FTS_TOPE_IA_USD' ? '2,5' : undefined)), 2.5);
    assert.equal(topeUsd(() => '0'), 0);
  });

  it('US$4,99 no supera; US$5,00 sí', () => {
    assert.equal(superaTope(4.99, 5), false);
    assert.equal(superaTope(5, 5), true);
    assert.equal(superaTope(7, 5), true);
  });
});
