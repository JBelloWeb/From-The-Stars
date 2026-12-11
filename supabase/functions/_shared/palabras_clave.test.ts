import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { categoriasPorPalabrasClave, normalizar, PALABRAS_CLAVE, puntajes } from './palabras_clave.ts';

// Las 37 claves de la taxonomía (supabase/migrations/20261211130000_taxonomia.sql).
const TAXONOMIA = [
  'tristeza', 'soledad', 'miedo', 'ansiedad', 'enojo', 'culpa', 'verguenza', 'duelo_perdida', 'cansancio',
  'alegria', 'gratitud', 'ternura', 'calma', 'asombro', 'euforia',
  'amor_romantico', 'amistad', 'familia', 'pertenencia', 'desamor', 'nostalgia',
  'esperanza', 'coraje', 'resiliencia', 'cambio_comienzos', 'libertad', 'proposito',
  'identidad', 'autoestima', 'dudas', 'sabiduria', 'tiempo', 'memoria',
  'humor', 'ironia', 'consuelo', 'poesia_belleza',
];

describe('diccionario', () => {
  it('cubre exactamente las claves de la taxonomía, todas con palabras', () => {
    assert.deepEqual(Object.keys(PALABRAS_CLAVE).sort(), [...TAXONOMIA].sort());
    for (const [clave, palabras] of Object.entries(PALABRAS_CLAVE)) {
      assert.ok(palabras.length >= 8, `${clave} tiene pocas palabras`);
    }
  });

  it('las entradas ya están normalizadas (sin tildes ni mayúsculas)', () => {
    for (const palabras of Object.values(PALABRAS_CLAVE)) {
      for (const p of palabras) assert.equal(normalizar(p.replace(/\$$/, '')), p.replace(/\$$/, ''), p);
    }
  });
});

describe('normalizar', () => {
  it('saca tildes, mayúsculas y puntuación', () => {
    assert.equal(normalizar('¡Corazón  ROTO!, ¿sí?'), 'corazon roto si');
    assert.equal(normalizar('Niño — “añoranza”'), 'nino anoranza');
    assert.equal(normalizar('   '), '');
  });
});

describe('categoriasPorPalabrasClave', () => {
  it('detecta categorías en español sin importar tildes', () => {
    const r = categoriasPorPalabrasClave('Lloré toda la noche: la tristeza no se iba y me sentía triste.');
    assert.equal(r[0], 'tristeza');
  });

  it('detecta categorías en inglés', () => {
    const r = categoriasPorPalabrasClave('I was so afraid, terrified of the dark.');
    assert.equal(r[0], 'miedo');
  });

  it('ordena por cantidad de coincidencias y respeta el máximo', () => {
    const texto = 'Mi madre y mi hermano, la familia; el miedo y el amor.';
    const r = categoriasPorPalabrasClave(texto);
    assert.equal(r[0], 'familia');
    assert.ok(r.length <= 3);
    assert.equal(categoriasPorPalabrasClave(texto, 1).length, 1);
    assert.deepEqual(categoriasPorPalabrasClave(texto, 0), []);
  });

  it('reconoce frases completas', () => {
    assert.ok(puntajes('Sentía que ya no puedo mas con esto').has('cansancio'));
    assert.ok(categoriasPorPalabrasClave('No estás solo: todo va a estar bien.').includes('consuelo'));
  });

  it('las palabras exactas no matchean como raíz', () => {
    // 'paz$' es exacta: "pazguato" no cuenta como calma.
    assert.ok(!puntajes('un pazguato').has('calma'));
    assert.ok(puntajes('quiero paz').has('calma'));
  });

  it('devuelve vacío si no hay coincidencias', () => {
    assert.deepEqual(categoriasPorPalabrasClave('xyz qwerty 123'), []);
    assert.deepEqual(categoriasPorPalabrasClave(''), []);
  });

  it('filtra por claves permitidas', () => {
    const r = categoriasPorPalabrasClave('triste y con miedo', 3, new Set(['miedo']));
    assert.deepEqual(r, ['miedo']);
  });
});
