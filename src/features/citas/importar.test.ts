import { describe, expect, it } from 'vitest';
import {
  buscarLibroPorTitulo,
  hashTexto,
  marcarDuplicados,
  normalizarTexto,
  parsearFirma,
  parsearImportacion,
  validarBloque,
} from './importar';

describe('parsearImportacion', () => {
  it('caso del doc: texto entre comillas y firma completa', () => {
    const [b] = parsearImportacion('"Texto de la cita."\n— Personaje, Libro (p. 123)');
    expect(b).toMatchObject({
      indice: 1,
      texto: 'Texto de la cita.',
      personaje: 'Personaje',
      libro: 'Libro',
      libroDeFirma: true,
      pagina: '123',
      duplicadoDe: null,
      errores: [],
    });
  });

  it('reconoce —, - y ~ como inicio de firma', () => {
    const entrada = [
      'Primera cita.\n— Feyre, ACOTAR',
      'Segunda cita.\n- Rhys, ACOMAF',
      'Tercera cita.\n~ Nesta, ACOSF',
    ].join('\n\n');
    const bloques = parsearImportacion(entrada);
    expect(bloques.map((b) => [b.personaje, b.libro])).toEqual([
      ['Feyre', 'ACOTAR'],
      ['Rhys', 'ACOMAF'],
      ['Nesta', 'ACOSF'],
    ]);
  });

  it('personaje y página son opcionales: una sola parte es el libro', () => {
    const [a, b] = parsearImportacion('Una.\n— El principito\n\nDos.\n— Rayuela (cap. 7)');
    expect(a).toMatchObject({ personaje: null, libro: 'El principito', pagina: null });
    expect(b).toMatchObject({ personaje: null, libro: 'Rayuela', pagina: 'cap. 7' });
  });

  it('bloques sin firma usan el libro por defecto', () => {
    const bloques = parsearImportacion('Sin firma.\n\nCon firma.\n— Ana, Otro libro', {
      libroPorDefecto: 'Libro base',
    });
    expect(bloques[0]).toMatchObject({ libro: 'Libro base', libroDeFirma: false, errores: [] });
    expect(bloques[1]).toMatchObject({ libro: 'Otro libro', libroDeFirma: true });
  });

  it('sin firma ni libro por defecto: error en el bloque', () => {
    const [b] = parsearImportacion('Una cita huérfana.');
    expect(b!.libro).toBeNull();
    expect(b!.errores).toEqual(['Falta el libro: agregá una firma o elegí un libro por defecto.']);
  });

  it('conserva los saltos de línea dentro de la cita', () => {
    const [b] = parsearImportacion('“Primera línea,\nsegunda línea.”\n— Narrador, Poemas');
    expect(b!.texto).toBe('Primera línea,\nsegunda línea.');
    // "Narrador" no es un personaje: firma Desde las Estrellas.
    expect(b!.personaje).toBeNull();
  });

  it('tolera CRLF, espacios en las líneas en blanco y bloques vacíos de más', () => {
    const entrada = '\r\n\r\n«Uno.»\r\n— A, L\r\n   \r\n\r\n\r\nDos.\r\n— B, L\r\n\r\n';
    const bloques = parsearImportacion(entrada);
    expect(bloques).toHaveLength(2);
    expect(bloques[0]!.texto).toBe('Uno.');
    expect(bloques[1]!.indice).toBe(2);
  });

  it('una raya de diálogo sola es texto, no firma', () => {
    const [b] = parsearImportacion('—No me digas —dijo ella.', { libroPorDefecto: 'L' });
    expect(b!.texto).toBe('—No me digas —dijo ella.');
    expect(b!.personaje).toBeNull();
    expect(b!.libro).toBe('L');
  });

  it('une una firma suelta (línea en blanco de más) a la cita anterior', () => {
    const bloques = parsearImportacion(
      '"La cita."\n\n— Feyre, ACOTAR (p. 12)\n\nOtra.\n— Rhys, ACOMAF',
    );
    expect(bloques).toHaveLength(2);
    expect(bloques[0]).toMatchObject({ texto: 'La cita.', personaje: 'Feyre', pagina: '12' });
  });

  it('marca duplicados dentro del mismo pegado (sin acentos, comillas ni espacios)', () => {
    const bloques = parsearImportacion(
      '"Corazón roto."\n— A, L\n\ncorazon   ROTO.\n— A, L\n\nOtra.\n— A, L',
    );
    expect(bloques.map((b) => b.duplicadoDe)).toEqual([null, 1, null]);
  });

  it('valida largo del texto y de la página', () => {
    const [corta] = parsearImportacion('Ay\n— A, L');
    expect(corta!.errores[0]).toMatch(/muy corta/);
    const [larga] = parsearImportacion(`${'x'.repeat(2001)}\n— A, L`);
    expect(larga!.errores[0]).toMatch(/2000/);
    const [pagina] = parsearImportacion('Texto bien.\n— A, L (página 123456789012345678901)');
    expect(pagina!.errores[0]).toMatch(/página/);
  });

  it('50 citas pegadas → 50 bloques', () => {
    const entrada = Array.from({ length: 50 }, (_, i) => `Cita número ${i}.\n— P, Libro`).join(
      '\n\n',
    );
    expect(parsearImportacion(entrada)).toHaveLength(50);
  });

  it('texto vacío → sin bloques', () => {
    expect(parsearImportacion('   \n\n  ')).toEqual([]);
  });
});

describe('parsearFirma', () => {
  it('normaliza variantes de página', () => {
    expect(parsearFirma('— A, L (pág. 45)').pagina).toBe('45');
    expect(parsearFirma('— A, L (p.45)').pagina).toBe('45');
    expect(parsearFirma('— A, L (45%)').pagina).toBe('45%');
  });

  it('quita énfasis del libro y separa en la primera coma', () => {
    expect(parsearFirma('— Feyre, *Una corte de rosas, y espinas*')).toEqual({
      personaje: 'Feyre',
      libro: 'Una corte de rosas, y espinas',
      pagina: null,
    });
  });
});

describe('normalizarTexto / hashTexto', () => {
  it('igual que normalizar_texto de la DB (valores medidos contra Postgres)', () => {
    expect(normalizarTexto('«Hola»')).toBe(normalizarTexto('"Hola"'));
    expect(normalizarTexto('  «Corazón»\n ROTO ’ ñandú')).toBe('corazon roto nandu');
    expect(normalizarTexto('"Él dijo: ‘no’." Über')).toBe('el dijo: no. uber');
    expect(normalizarTexto('Ça va — ¿qué?')).toBe('ca va - ?que?');
    expect(normalizarTexto('Æsir…  œuvre ß')).toBe('aesir... oeuvre ss');
  });

  it('hash estable e insensible a tildes y comillas', async () => {
    const a = await hashTexto('"Corazón roto"');
    const b = await hashTexto('corazon   roto');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('helpers', () => {
  it('validarBloque sin errores', () => {
    expect(
      validarBloque({ texto: 'Hola mundo', libro: 'L', pagina: null, personaje: null }),
    ).toEqual([]);
  });

  it('marcarDuplicados recalcula tras editar', () => {
    const r = marcarDuplicados([
      { indice: 1, texto: 'A b c' },
      { indice: 2, texto: 'x' },
    ]);
    expect(r.map((b) => b.duplicadoDe)).toEqual([null, null]);
  });

  it('buscarLibroPorTitulo ignora tildes y mayúsculas', () => {
    const libros = [{ id: '1', titulo: 'Canción de hielo' }];
    expect(buscarLibroPorTitulo('cancion DE hielo', libros)?.id).toBe('1');
    expect(buscarLibroPorTitulo('Otro', libros)).toBeNull();
  });
});
