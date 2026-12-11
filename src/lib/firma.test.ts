import { describe, expect, it } from 'vitest';
import { FIRMA_ESTRELLAS, firma, firmaPartes } from './firma';

describe('firma', () => {
  it('arma "— Personaje, Libro"', () => {
    expect(firma({ personaje: 'Rhysand', libro: 'Una corte de niebla y furia' })).toBe(
      '— Rhysand, Una corte de niebla y furia',
    );
  });

  it('sin personaje firma desde las estrellas', () => {
    expect(firma({ personaje: null, libro: 'Orgullo y prejuicio' })).toBe(FIRMA_ESTRELLAS);
    expect(firma({ libro: 'Orgullo y prejuicio' })).toBe('— Desde las Estrellas');
  });

  it('trata personaje en blanco como narrador', () => {
    expect(firma({ personaje: '   ', libro: 'X' })).toBe(FIRMA_ESTRELLAS);
  });

  it('normaliza espacios', () => {
    expect(firma({ personaje: '  Elizabeth   Bennet ', libro: ' Orgullo  y prejuicio ' })).toBe(
      '— Elizabeth Bennet, Orgullo y prejuicio',
    );
  });

  it('con personaje y sin libro omite la coma', () => {
    expect(firma({ personaje: 'Feyre', libro: '' })).toBe('— Feyre');
  });

  it('firmaPartes separa personaje y libro', () => {
    expect(firmaPartes({ personaje: 'Feyre', libro: 'ACOTAR' })).toEqual({
      personaje: 'Feyre',
      libro: 'ACOTAR',
    });
    expect(firmaPartes({ personaje: null, libro: 'ACOTAR' })).toEqual({
      personaje: null,
      libro: null,
    });
  });
});
