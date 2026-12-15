import { describe, expect, it } from 'vitest';
import {
  aFechaDb,
  accionPrincipal,
  buscarDuplicado,
  desdeFechaDb,
  esPuntuacionValida,
  estadoDerivado,
  estadoSaga,
  estrellas,
  filtrarEstante,
  formatearFecha,
  formatearOrden,
  formatearPeriodo,
  formatearPuntuacion,
  parsearOrden,
  pasoPuntuacion,
  periodoCorto,
  progresoSaga,
  puedePuntuar,
  reasignarOrden,
  tonoLomo,
  TONOS_LOMO,
  validarLectura,
  valorDesdeToque,
  vecesLeido,
} from './reglas';
import type { LibroEstante } from './tipos';

const en = (estado: 'en_curso' | 'terminada') => ({ estado });

describe('estado del libro', () => {
  it('sin lecturas queda por leer', () => {
    expect(estadoDerivado([])).toBe('por_leer');
  });
  it('una lectura en curso lo pone en leyendo, aunque haya otra terminada (relectura)', () => {
    expect(estadoDerivado([en('en_curso')])).toBe('leyendo');
    expect(estadoDerivado([en('terminada'), en('en_curso')])).toBe('leyendo');
  });
  it('con lecturas terminadas queda terminado', () => {
    expect(estadoDerivado([en('terminada')])).toBe('terminado');
  });
  it('veces leído cuenta solo las terminadas', () => {
    expect(vecesLeido([en('terminada'), en('terminada'), en('en_curso')])).toBe(2);
  });
});

describe('acción principal', () => {
  it('por leer → Empezar a leer', () => {
    expect(accionPrincipal('por_leer', []).tipo).toBe('empezar');
  });
  it('leyendo → Lo terminé', () => {
    expect(accionPrincipal('leyendo', [en('en_curso')]).etiqueta).toBe('Lo terminé');
  });
  it('terminado → Releer', () => {
    expect(accionPrincipal('terminado', [en('terminada')]).etiqueta).toBe('Releer');
  });
  it('terminado a mano, sin lecturas → Releer', () => {
    expect(accionPrincipal('terminado', []).tipo).toBe('releer');
  });
});

describe('puntuación', () => {
  it('acepta 1 a 5 en pasos de 0,5', () => {
    expect(esPuntuacionValida(3.5)).toBe(true);
    expect(esPuntuacionValida(1)).toBe(true);
    expect(esPuntuacionValida(5)).toBe(true);
  });
  it('rechaza 0, 3,3 y fuera de rango', () => {
    expect(esPuntuacionValida(0)).toBe(false);
    expect(esPuntuacionValida(3.3)).toBe(false);
    expect(esPuntuacionValida(5.5)).toBe(false);
    expect(esPuntuacionValida(Number.NaN)).toBe(false);
  });
  it('solo se puntúa lo leído', () => {
    expect(puedePuntuar('por_leer', 0)).toBe(false);
    expect(puedePuntuar('leyendo', 0)).toBe(false);
    expect(puedePuntuar('leyendo', 1)).toBe(true);
    expect(puedePuntuar('terminado', 0)).toBe(true);
  });
  it('tocar la mitad izquierda da media estrella', () => {
    expect(valorDesdeToque(4, true)).toBe(3.5);
    expect(valorDesdeToque(4, false)).toBe(4);
  });
  it('con teclado sube y baja de a 0,5 y nunca llega a 0', () => {
    expect(pasoPuntuacion(null, 0.5)).toBe(1);
    expect(pasoPuntuacion(3, 0.5)).toBe(3.5);
    expect(pasoPuntuacion(5, 0.5)).toBe(5);
    expect(pasoPuntuacion(1, -0.5)).toBeNull();
    expect(pasoPuntuacion(null, -0.5)).toBeNull();
  });
  it('dibuja medias estrellas', () => {
    expect(estrellas(3.5)).toEqual(['llena', 'llena', 'llena', 'media', 'vacia']);
    expect(estrellas(null)).toEqual(Array(5).fill('vacia'));
  });
  it('formatea con coma decimal', () => {
    expect(formatearPuntuacion(3.5)).toBe('3,5');
    expect(formatearPuntuacion(4)).toBe('4');
  });
});

describe('fechas', () => {
  it('convierte según la precisión', () => {
    expect(aFechaDb('2026-04-12', 'dia')).toBe('2026-04-12');
    expect(aFechaDb('2026-04', 'mes')).toBe('2026-04-01');
    expect(aFechaDb('2019', 'anio')).toBe('2019-01-01');
    expect(aFechaDb('', 'dia')).toBeNull();
  });
  it('rechaza fechas imposibles o mal formadas', () => {
    expect(aFechaDb('2026-02-30', 'dia')).toBeUndefined();
    expect(aFechaDb('2026-13', 'mes')).toBeUndefined();
    expect(aFechaDb('19', 'anio')).toBeUndefined();
    expect(aFechaDb('2026-04', 'dia')).toBeUndefined();
  });
  it('vuelve al formato del campo', () => {
    expect(desdeFechaDb('2019-01-01', 'anio')).toBe('2019');
    expect(desdeFechaDb('2026-04-01', 'mes')).toBe('2026-04');
    expect(desdeFechaDb(null, 'dia')).toBe('');
  });
  it('formatea en castellano', () => {
    expect(formatearFecha('2026-04-12', 'dia')).toBe('12 abr 2026');
    expect(formatearFecha('2026-04-01', 'mes')).toBe('abr 2026');
    expect(formatearFecha('2019-01-01', 'anio')).toBe('2019');
  });
  it('arma el período de una lectura', () => {
    const base = { precision_fecha: 'dia' as const, estado: 'terminada' as const };
    expect(formatearPeriodo({ ...base, fecha_inicio: '2026-03-03', fecha_fin: '2026-04-12' })).toBe(
      '3 mar – 12 abr 2026',
    );
    expect(formatearPeriodo({ ...base, fecha_inicio: '2025-12-20', fecha_fin: '2026-01-05' })).toBe(
      '20 dic 2025 – 5 ene 2026',
    );
    expect(
      formatearPeriodo({
        ...base,
        estado: 'en_curso',
        fecha_inicio: '2026-10-01',
        fecha_fin: null,
      }),
    ).toBe('1 oct 2026 – en curso');
    expect(
      formatearPeriodo({
        precision_fecha: 'anio',
        estado: 'terminada',
        fecha_inicio: null,
        fecha_fin: '2015-01-01',
      }),
    ).toBe('Terminado en 2015');
    expect(formatearPeriodo({ ...base, fecha_inicio: null, fecha_fin: null })).toBe('Sin fechas');
  });
  it('período corto para la estantería', () => {
    expect(periodoCorto('2026-03-03', '2026-04-12')).toBe('mar–abr 2026');
    expect(periodoCorto('2026-04-01', '2026-04-20')).toBe('abr 2026');
    expect(periodoCorto(null, null)).toBeNull();
  });
});

describe('validar lectura', () => {
  const hoy = '2026-12-15';
  const f = (o: Partial<Parameters<typeof validarLectura>[0]>) =>
    validarLectura(
      { precision: 'dia', inicio: '', fin: '', estado: 'terminada', reflexion: '', ...o },
      hoy,
    );

  it('se permite una lectura terminada sin fechas', () => {
    expect(f({}).errores).toEqual({});
  });
  it('se permite solo el año', () => {
    const r = f({ precision: 'anio', fin: '2012' });
    expect(r.errores).toEqual({});
    expect(r.fechaFin).toBe('2012-01-01');
  });
  it('fin anterior al inicio es un error en línea', () => {
    expect(f({ inicio: '2026-04-12', fin: '2026-03-01' }).errores.fin).toMatch(/antes de empezar/);
  });
  it('fin futura no se permite', () => {
    expect(f({ fin: '2027-01-01' }).errores.fin).toMatch(/futura/);
  });
  it('inicio futuro se permite con aviso', () => {
    const r = f({ estado: 'en_curso', inicio: '2027-01-10' });
    expect(r.errores).toEqual({});
    expect(r.avisos.inicio).toMatch(/planificada/);
  });
  it('una lectura en curso no lleva fecha de fin', () => {
    expect(f({ estado: 'en_curso', fin: '2026-12-01' }).errores.fin).toMatch(/en curso/);
  });
  it('mismo mes con precisión de mes es válido', () => {
    expect(f({ precision: 'mes', inicio: '2026-03', fin: '2026-03' }).errores).toEqual({});
  });
});

describe('sagas', () => {
  it('estado derivado', () => {
    expect(estadoSaga({ libros: 3, terminados: 0, leyendo: 0, total_libros: 5 })).toBe(
      'sin_empezar',
    );
    expect(estadoSaga({ libros: 3, terminados: 1, leyendo: 0, total_libros: 5 })).toBe('en_curso');
    expect(estadoSaga({ libros: 5, terminados: 5, leyendo: 0, total_libros: 5 })).toBe('completa');
    expect(estadoSaga({ libros: 2, terminados: 2, leyendo: 0, total_libros: null })).toBe(
      'completa',
    );
  });
  it('progreso X de Y', () => {
    expect(progresoSaga({ libros: 3, terminados: 3, total_libros: 5 })).toEqual({
      texto: '3 de 5 leídos',
      fraccion: 0.6,
    });
    expect(progresoSaga({ libros: 0, terminados: 0, total_libros: null }).texto).toBe(
      'Sin libros todavía',
    );
  });
  it('orden con medio número', () => {
    expect(parsearOrden('2,5')).toBe(2.5);
    expect(parsearOrden('3')).toBe(3);
    expect(parsearOrden('')).toBeNull();
    expect(parsearOrden('0')).toBeUndefined();
    expect(parsearOrden('2.55')).toBeUndefined();
    expect(formatearOrden(2.5)).toBe('#2,5');
    expect(formatearOrden(2)).toBe('#2');
  });
  it('reordenar conserva los números (incluido el 2,5) y numera a los que no tenían', () => {
    expect(
      reasignarOrden([
        { id: 'c', orden_en_saga: 3 },
        { id: 'a', orden_en_saga: 1 },
        { id: 'n', orden_en_saga: 2.5 },
        { id: 'x', orden_en_saga: null },
      ]),
    ).toEqual([
      { id: 'c', orden: 1 },
      { id: 'a', orden: 2.5 },
      { id: 'n', orden: 3 },
      { id: 'x', orden: 4 },
    ]);
  });
});

describe('lomo', () => {
  it('el tono es estable y está en rango', () => {
    const t = tonoLomo('El nombre del viento');
    expect(t).toBe(tonoLomo('el nombre del víento'));
    expect(t).toBeGreaterThanOrEqual(0);
    expect(t).toBeLessThan(TONOS_LOMO);
  });
});

describe('estantería', () => {
  const libro = (o: Partial<LibroEstante>): LibroEstante => ({
    id: o.titulo ?? 'x',
    titulo: 'x',
    autor: null,
    saga_id: null,
    saga_nombre: null,
    orden_en_saga: null,
    portada_url: null,
    portada_src: null,
    estado: 'por_leer',
    puntuacion: null,
    formato: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    veces_leido: 0,
    ultima_lectura: null,
    inicio_en_curso: null,
    primera_lectura: null,
    citas: 0,
    ...o,
  });
  const libros = [
    libro({
      titulo: 'Árbol',
      estado: 'terminado',
      veces_leido: 2,
      puntuacion: 4,
      ultima_lectura: '2025-01-01',
    }),
    libro({ titulo: 'Bruma', estado: 'leyendo', autor: 'Ana Pérez' }),
    libro({
      titulo: 'Cielo',
      estado: 'terminado',
      veces_leido: 1,
      puntuacion: 5,
      ultima_lectura: '2026-06-01',
      saga_nombre: 'Ciclo del Norte',
    }),
    libro({ titulo: 'Duna', estado: 'por_leer', created_at: '2026-12-10T00:00:00Z' }),
  ];
  const titulos = (ls: LibroEstante[]) => ls.map((l) => l.titulo);

  it('filtra por pestaña', () => {
    expect(titulos(filtrarEstante(libros, { pestana: 'leyendo', q: '', orden: 'titulo' }))).toEqual(
      ['Bruma'],
    );
    expect(
      titulos(filtrarEstante(libros, { pestana: 'terminados', q: '', orden: 'titulo' })),
    ).toEqual(['Árbol', 'Cielo']);
    expect(
      titulos(filtrarEstante(libros, { pestana: 'releidos', q: '', orden: 'titulo' })),
    ).toEqual(['Árbol']);
  });
  it('busca por título, autor o saga sin tildes', () => {
    expect(
      titulos(filtrarEstante(libros, { pestana: 'todos', q: 'arbol', orden: 'titulo' })),
    ).toEqual(['Árbol']);
    expect(
      titulos(filtrarEstante(libros, { pestana: 'todos', q: 'perez', orden: 'titulo' })),
    ).toEqual(['Bruma']);
    expect(
      titulos(filtrarEstante(libros, { pestana: 'todos', q: 'norte', orden: 'titulo' })),
    ).toEqual(['Cielo']);
  });
  it('ordena por última lectura (en curso primero), puntuación y alta', () => {
    expect(
      titulos(filtrarEstante(libros, { pestana: 'todos', q: '', orden: 'ultima_lectura' })).slice(
        0,
        3,
      ),
    ).toEqual(['Bruma', 'Cielo', 'Árbol']);
    expect(
      titulos(filtrarEstante(libros, { pestana: 'todos', q: '', orden: 'puntuacion' })).slice(0, 2),
    ).toEqual(['Cielo', 'Árbol']);
    expect(titulos(filtrarEstante(libros, { pestana: 'todos', q: '', orden: 'alta' }))[0]).toBe(
      'Duna',
    );
  });
  it('detecta duplicados por título y autor', () => {
    const ls = [{ id: '1', titulo: 'Bruma', autor: 'Ana Pérez' }];
    expect(buscarDuplicado(ls, 'bruma', 'ana perez')).not.toBeNull();
    expect(buscarDuplicado(ls, 'Bruma', 'Otra')).toBeNull();
    expect(buscarDuplicado(ls, 'Bruma', 'Ana Pérez', '1')).toBeNull();
  });
});
