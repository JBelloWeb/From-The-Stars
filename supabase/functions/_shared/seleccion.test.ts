import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ampliarConAfines,
  type CitaPool,
  elegirPonderada,
  MAX_CANDIDATAS,
  type Mostrada,
  mezclar,
  priorizar,
  seleccionarCandidatas,
} from './seleccion.ts';

/** RNG determinístico (mulberry32). */
function rngFijo(semilla = 1): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AHORA = new Date('2026-12-11T12:00:00Z');
const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

function cita(id: string, categorias: string[] = ['tristeza'], origen: CitaPool['origen'] = 'usuario'): CitaPool {
  return { id, origen, categorias };
}
function muchas(n: number, prefijo = 'c', categorias = ['tristeza'], origen: CitaPool['origen'] = 'usuario'): CitaPool[] {
  return Array.from({ length: n }, (_, i) => cita(`${prefijo}${i + 1}`, categorias, origen));
}
/** Historial: ids[0] es la más reciente; separadas por `paso` ms. */
function historial(ids: string[], paso = HORA, desde = AHORA.getTime()): Mostrada[] {
  return ids.map((id, i) => ({ cita_id: id, respondida_at: new Date(desde - (i + 1) * paso).toISOString() }));
}
const ids = (r: { candidatas: CitaPool[] }) => r.candidatas.map((c) => c.id).sort();

describe('mezclar', () => {
  it('es una permutación y no modifica el original', () => {
    const orig = ['a', 'b', 'c', 'd', 'e'];
    const m = mezclar(orig, rngFijo(3));
    assert.deepEqual([...m].sort(), orig);
    assert.deepEqual(orig, ['a', 'b', 'c', 'd', 'e']);
  });
  it('tolera un RNG que devuelve 1', () => {
    assert.deepEqual(mezclar([1, 2, 3], () => 0.9999999999).sort(), [1, 2, 3]);
  });
});

describe('seleccionarCandidatas: anti-repetición', () => {
  it('pool vacío → vacío', () => {
    const r = seleccionarCandidatas([], { categorias: ['tristeza'], historial: [], totalPropias: 0, ahora: AHORA });
    assert.equal(r.etapa, 'vacio');
    assert.equal(r.candidatas.length, 0);
  });

  it('excluye las últimas 30 respuestas aunque sean viejas', () => {
    const pool = muchas(50);
    const hist = historial(pool.slice(0, 30).map((c) => c.id), 30 * DIA); // todas fuera de los 14 días
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    assert.equal(r.etapa, 'categorias');
    assert.deepEqual(ids(r), pool.slice(30).map((c) => c.id).sort());
  });

  it('excluye todo lo de los últimos 14 días aunque sean más de 30 respuestas', () => {
    const pool = muchas(60);
    const hist = historial(pool.slice(0, 40).map((c) => c.id), 6 * HORA); // 40 respuestas en 10 días
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    assert.deepEqual(ids(r), pool.slice(40).map((c) => c.id).sort());
  });

  it('una respuesta de hace más de 14 días y fuera de las últimas 30 vuelve a ser candidata', () => {
    const pool = muchas(40);
    const hist = historial(pool.slice(0, 35).map((c) => c.id), DIA); // la 31.ª ya tiene 31 días
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    // Excluidas: índices 0–29 (últimas 30) y las de < 14 días (0–13): quedan 30–39.
    assert.deepEqual(ids(r), pool.slice(30).map((c) => c.id).sort());
  });

  it('el historial se ordena por fecha aunque llegue desordenado', () => {
    const pool = muchas(3);
    const hist: Mostrada[] = [
      { cita_id: 'c2', respondida_at: new Date(AHORA.getTime() - 20 * DIA).toISOString() },
      { cita_id: 'c1', respondida_at: new Date(AHORA.getTime() - 60 * DIA).toISOString() },
    ];
    // Con 3 citas se llega al último recurso; la anterior (c2) nunca puede salir.
    for (let s = 1; s < 30; s++) {
      const r = seleccionarCandidatas(pool, { categorias: [], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo(s) });
      assert.ok(!ids(r).includes('c2'));
    }
  });
});

describe('seleccionarCandidatas: relajación', () => {
  it('(a) con < 5, baja la ventana a 10 respuestas', () => {
    const pool = muchas(20);
    const hist = historial(pool.slice(0, 18).map((c) => c.id), 30 * DIA); // viejas: solo cuenta el n.º
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    assert.equal(r.etapa, 'ventana_10');
    assert.deepEqual(ids(r), pool.slice(10).map((c) => c.id).sort());
  });

  it('(b) amplía a categorías afines', () => {
    const pool = [...muchas(2, 't', ['tristeza']), ...muchas(6, 'd', ['duelo_perdida']), ...muchas(6, 'h', ['humor'])];
    const r = seleccionarCandidatas(pool, {
      categorias: ['tristeza'], historial: [], totalPropias: 0, ahora: AHORA, rng: rngFijo(),
      afines: { tristeza: ['duelo_perdida', 'soledad'] },
    });
    assert.equal(r.etapa, 'afines');
    assert.deepEqual(ids(r), [...pool.slice(0, 8)].map((c) => c.id).sort());
  });

  it('(c) toma cualquiera no mostrada en las últimas 10', () => {
    const pool = [...muchas(2, 't', ['tristeza']), ...muchas(12, 'h', ['humor'])];
    const hist = historial(['h1', 'h2', 'h3'], HORA);
    const r = seleccionarCandidatas(pool, {
      categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo(), afines: {},
    });
    assert.equal(r.etapa, 'cualquiera');
    assert.equal(r.total, 11);
    assert.ok(!ids(r).some((id) => ['h1', 'h2', 'h3'].includes(id)));
  });

  it('si no se llega a 5, usa la última etapa con alguna candidata', () => {
    const pool = muchas(12);
    const hist = historial(pool.slice(0, 9).map((c) => c.id), HORA);
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    assert.deepEqual(ids(r), ['c10', 'c11', 'c12']);
  });

  it('todas mostradas en las últimas 10 → cualquiera menos la anterior', () => {
    const pool = muchas(4);
    const hist = historial(['c3', 'c1', 'c4', 'c2'], HORA);
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    assert.equal(r.etapa, 'ultimo_recurso');
    assert.deepEqual(ids(r), ['c1', 'c2', 'c4']);
  });

  it('una sola cita, que fue la anterior: se repite antes que no responder', () => {
    const r = seleccionarCandidatas([cita('c1')], {
      categorias: [], historial: historial(['c1']), totalPropias: 1, ahora: AHORA,
    });
    assert.equal(r.etapa, 'sin_alternativa');
    assert.deepEqual(ids(r), ['c1']);
  });

  it('sin categorías: cualquier cita no mostrada recientemente', () => {
    const pool = [...muchas(5, 'a', ['humor']), ...muchas(5, 'b', ['calma'])];
    const r = seleccionarCandidatas(pool, { categorias: [], historial: historial(['a1']), totalPropias: 0, ahora: AHORA, rng: rngFijo() });
    assert.equal(r.etapa, 'cualquiera');
    assert.equal(r.candidatas.length, 9);
  });

  it('nunca devuelve la anterior mientras haya otra (simulación de 200 cartas)', () => {
    const pool = [...muchas(4, 't', ['tristeza']), ...muchas(3, 'h', ['humor'])];
    const rng = rngFijo(7);
    const hist: Mostrada[] = [];
    for (let i = 0; i < 200; i++) {
      const ahora = new Date(AHORA.getTime() + i * HORA);
      const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 7, ahora, rng });
      const elegida = r.candidatas[0];
      if (hist[0]) assert.notEqual(elegida.id, hist[0].cita_id);
      hist.unshift({ cita_id: elegida.id, respondida_at: ahora.toISOString() });
    }
  });

  it('40+ compatibles: 30 cartas seguidas no repiten (criterio 1.12)', () => {
    const pool = muchas(45);
    const rng = rngFijo(11);
    const hist: Mostrada[] = [];
    for (let i = 0; i < 30; i++) {
      const ahora = new Date(AHORA.getTime() + i * 60_000);
      const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 45, ahora, rng });
      hist.unshift({ cita_id: r.candidatas[0].id, respondida_at: ahora.toISOString() });
    }
    assert.equal(new Set(hist.map((h) => h.cita_id)).size, 30);
  });
});

describe('preferencia por citas no mostradas', () => {
  it('en una etapa relajada con ≥ 5 frescas, deja afuera las mostradas en la ventana completa', () => {
    const pool = [...muchas(2, 't', ['tristeza']), ...muchas(10, 'd', ['duelo_perdida'])];
    // d1–d4 se mostraron hace 11–14 respuestas: entran por la ventana de 10, pero sobran frescas.
    const hist = historial(['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'x10', 'd1', 'd2', 'd3', 'd4'], HORA);
    const r = seleccionarCandidatas(pool, {
      categorias: ['tristeza'], historial: hist, totalPropias: 0, ahora: AHORA, rng: rngFijo(),
      afines: { tristeza: ['duelo_perdida'] },
    });
    assert.equal(r.etapa, 'afines');
    assert.deepEqual(ids(r), ['d10', 'd5', 'd6', 'd7', 'd8', 'd9', 't1', 't2']);
  });

  it('13 citas y 13 cartas por azar: no se repite ninguna (12 + la que queda)', () => {
    const pool = [...muchas(4, 't', ['tristeza']), ...muchas(9, 'o', ['humor'])];
    for (let s = 1; s <= 20; s++) {
      const rng = rngFijo(s);
      const hist: Mostrada[] = [];
      for (let i = 0; i < 13; i++) {
        const ahora = new Date(AHORA.getTime() + i * 60_000);
        const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: hist, totalPropias: 13, ahora, rng });
        const elegida = elegirPonderada(r.candidatas, new Map([['tristeza', 2]]), rng, r.recientes)!;
        hist.unshift({ cita_id: elegida.id, respondida_at: ahora.toISOString() });
      }
      assert.equal(new Set(hist.map((h) => h.cita_id)).size, 13, `semilla ${s}`);
    }
  });

  it('elegirPonderada evita las recientes si hay otras, y si no hay otras elige igual', () => {
    const cands = [cita('a'), cita('b')];
    for (let i = 0; i < 20; i++) assert.equal(elegirPonderada(cands, new Map(), Math.random, new Set(['a']))!.id, 'b');
    assert.ok(elegirPonderada(cands, new Map(), Math.random, new Set(['a', 'b'])));
  });
});

describe('prioridad propias / base (§1.7)', () => {
  it('< 30 propias: mezcla sin preferencia', () => {
    const pool = [...muchas(5, 'p'), ...muchas(50, 'b', ['tristeza'], 'base')];
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: [], totalPropias: 5, ahora: AHORA, rng: rngFijo(2) });
    assert.equal(r.candidatas.length, MAX_CANDIDATAS);
    assert.ok(r.candidatas.some((c) => c.origen === 'base'));
    assert.equal(r.total, 55);
  });

  it('≥ 30 propias y ≥ 10 candidatas propias: solo propias', () => {
    const pool = [...muchas(12, 'p'), ...muchas(50, 'b', ['tristeza'], 'base')];
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: [], totalPropias: 30, ahora: AHORA, rng: rngFijo() });
    assert.equal(r.candidatas.length, 12);
    assert.ok(r.candidatas.every((c) => c.origen === 'usuario'));
  });

  it('≥ 30 propias y < 10 candidatas propias: la base completa hasta 40, propias incluidas', () => {
    const pool = [...muchas(4, 'p'), ...muchas(60, 'b', ['tristeza'], 'base')];
    const r = seleccionarCandidatas(pool, { categorias: ['tristeza'], historial: [], totalPropias: 80, ahora: AHORA, rng: rngFijo() });
    assert.equal(r.candidatas.length, MAX_CANDIDATAS);
    assert.equal(r.candidatas.filter((c) => c.origen === 'usuario').length, 4);
  });

  it('nunca más de 40 y en orden aleatorio', () => {
    const pool = muchas(100);
    const a = priorizar(pool, 100, rngFijo(1)).map((c) => c.id);
    const b = priorizar(pool, 100, rngFijo(2)).map((c) => c.id);
    assert.equal(a.length, 40);
    assert.notDeepEqual(a, b);
  });
});

describe('ampliarConAfines', () => {
  it('agrega afines sin repetir', () => {
    assert.deepEqual(
      ampliarConAfines(['tristeza', 'soledad'], { tristeza: ['soledad', 'consuelo'], soledad: ['amistad'] }),
      ['tristeza', 'soledad', 'consuelo', 'amistad'],
    );
  });
});

describe('elegirPonderada (respaldo)', () => {
  it('vacío → null', () => {
    assert.equal(elegirPonderada([], new Map()), null);
  });

  it('pondera por coincidencias de palabras clave', () => {
    const cands = [cita('a', ['humor']), cita('b', ['tristeza', 'soledad'])];
    const puntajes = new Map([['tristeza', 3], ['soledad', 1]]); // pesos: a = 1, b = 5
    const rng = rngFijo(5);
    const conteo = { a: 0, b: 0 };
    for (let i = 0; i < 6000; i++) conteo[elegirPonderada(cands, puntajes, rng)!.id as 'a' | 'b']++;
    const proporcion = conteo.b / 6000;
    assert.ok(proporcion > 0.79 && proporcion < 0.87, `b salió ${proporcion}`);
  });

  it('sin coincidencias es uniforme y respeta los extremos del RNG', () => {
    const cands = [cita('a'), cita('b'), cita('c')];
    assert.equal(elegirPonderada(cands, new Map(), () => 0)!.id, 'a');
    assert.equal(elegirPonderada(cands, new Map(), () => 0.9999999)!.id, 'c');
    assert.equal(elegirPonderada(cands, new Map(), () => 0.5)!.id, 'b');
  });
});
