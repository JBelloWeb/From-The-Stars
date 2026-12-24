import { beforeEach, describe, expect, it } from 'vitest';
import { args, fakeSupabase, metodo, type Llamada } from '@/test/fakeSupabase';
import {
  MENSAJE_DUPLICADA,
  _reiniciarReintento,
  agruparCategorias,
  asignarCategorias,
  buscarCitas,
  guardarCita,
  importarCitas,
  paramsDeFiltros,
  reintentarPendientes,
  type Cliente,
} from './api';
import { FILTROS_VACIOS, type CitaInput } from './tipos';

const input = (cambios: Partial<CitaInput> = {}): CitaInput => ({
  texto: '  Una cita con saltos\nde línea.  ',
  libroId: 'libro-1',
  personajeId: null,
  pagina: '',
  idioma: 'es',
  nota: '',
  categorias: [],
  favorita: false,
  excluirDeCartas: false,
  ...cambios,
});

/** Inserta la cita con id "cita-1"; el resto responde OK. */
const resolverOk = (l: Llamada) =>
  l.tabla === 'citas' && metodo(l) === 'insert'
    ? { data: { id: 'cita-1' }, error: null }
    : { data: null, error: null };

const asCliente = (c: unknown) => c as Cliente;

describe('guardarCita: regla de categorías silenciosas', () => {
  it('alta sin categorías → pendiente_etiquetado y llama a asignar-categorias en segundo plano', async () => {
    const fake = fakeSupabase(resolverOk);
    const r = await guardarCita(input(), { client: asCliente(fake.client) });

    expect(r.id).toBe('cita-1');
    const insert = fake.llamadas.find((l) => l.tabla === 'citas' && metodo(l) === 'insert')!;
    expect(args(insert, 'insert')![0]).toMatchObject({
      texto: 'Una cita con saltos\nde línea.',
      pendiente_etiquetado: true,
      personaje_id: null,
      pagina: null,
    });
    expect(fake.llamadas.some((l) => l.tabla === 'cita_categorias')).toBe(false);
    expect(r.asignacion).not.toBeNull();
    await expect(r.asignacion).resolves.toBe(true);
    expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', {
      body: { cita_ids: ['cita-1'] },
    });
  });

  it('alta con categorías → las guarda como "usuario" y NO llama a la IA', async () => {
    const fake = fakeSupabase(resolverOk);
    const r = await guardarCita(input({ categorias: ['cat-a', 'cat-b'] }), {
      client: asCliente(fake.client),
    });

    const insert = fake.llamadas.find((l) => l.tabla === 'citas' && metodo(l) === 'insert')!;
    expect(args(insert, 'insert')![0]).toMatchObject({ pendiente_etiquetado: false });
    const cc = fake.llamadas.find((l) => l.tabla === 'cita_categorias')!;
    expect(args(cc, 'upsert')![0]).toEqual([
      { cita_id: 'cita-1', categoria_id: 'cat-a', origen: 'usuario' },
      { cita_id: 'cita-1', categoria_id: 'cat-b', origen: 'usuario' },
    ]);
    expect(r.asignacion).toBeNull();
    expect(fake.invoke).not.toHaveBeenCalled();
  });

  it('edición que deja 0 categorías → quita las previas e invoca a la IA', async () => {
    const fake = fakeSupabase(resolverOk);
    const r = await guardarCita(input(), {
      id: 'cita-9',
      categoriasPrevias: ['cat-a'],
      client: asCliente(fake.client),
    });
    await r.asignacion;

    const update = fake.llamadas.find((l) => l.tabla === 'citas')!;
    expect(metodo(update)).toBe('update');
    expect(args(update, 'update')![0]).toMatchObject({ pendiente_etiquetado: true });
    const borrado = fake.llamadas.find((l) => l.tabla === 'cita_categorias')!;
    expect(metodo(borrado)).toBe('delete');
    expect(args(borrado, 'in')).toEqual(['categoria_id', ['cat-a']]);
    expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', {
      body: { cita_ids: ['cita-9'] },
    });
  });

  it('edición con categorías → quita las que sobran, asegura las elegidas y no invoca', async () => {
    const fake = fakeSupabase(resolverOk);
    const r = await guardarCita(input({ categorias: ['cat-a', 'cat-c'] }), {
      id: 'cita-9',
      categoriasPrevias: ['cat-a', 'cat-b'],
      client: asCliente(fake.client),
    });
    const cc = fake.llamadas.filter((l) => l.tabla === 'cita_categorias');
    expect(cc.map(metodo)).toEqual(['delete', 'upsert']);
    expect(args(cc[0]!, 'in')).toEqual(['categoria_id', ['cat-b']]);
    expect(args(cc[1]!, 'upsert')![0]).toEqual([
      { cita_id: 'cita-9', categoria_id: 'cat-a', origen: 'usuario' },
      { cita_id: 'cita-9', categoria_id: 'cat-c', origen: 'usuario' },
    ]);
    expect(r.asignacion).toBeNull();
    expect(fake.invoke).not.toHaveBeenCalled();
  });

  it('duplicado (23505) → "Esta cita ya está en tu cajón" y sin IA', async () => {
    const fake = fakeSupabase(() => ({
      data: null,
      error: { code: '23505', message: 'duplicate key', details: '', hint: '' },
    }));
    await expect(guardarCita(input(), { client: asCliente(fake.client) })).rejects.toThrow(
      MENSAJE_DUPLICADA,
    );
    expect(fake.invoke).not.toHaveBeenCalled();
  });

  it('si falla la IA no lanza ni avisa: la asignación resuelve false', async () => {
    const fake = fakeSupabase(resolverOk);
    fake.invoke.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const r = await guardarCita(input(), { client: asCliente(fake.client) });
    await expect(r.asignacion).resolves.toBe(false);
  });
});

describe('asignarCategorias', () => {
  it('manda lotes de 20', async () => {
    const fake = fakeSupabase();
    const ids = Array.from({ length: 45 }, (_, i) => `c${i}`);
    await expect(asignarCategorias(ids, asCliente(fake.client))).resolves.toBe(true);
    expect(fake.invoke).toHaveBeenCalledTimes(3);
    expect(
      fake.invoke.mock.calls.map(
        (c) => (c[1] as { body: { cita_ids: string[] } }).body.cita_ids.length,
      ),
    ).toEqual([20, 20, 5]);
  });

  it('error HTTP de la función → false, sin lanzar', async () => {
    const fake = fakeSupabase();
    fake.invoke.mockResolvedValueOnce({ data: null as never, error: new Error('500') });
    await expect(asignarCategorias(['a'], asCliente(fake.client))).resolves.toBe(false);
  });
});

describe('reintentarPendientes', () => {
  beforeEach(() => _reiniciarReintento());

  it('reintenta las pendientes una sola vez por sesión', async () => {
    const fake = fakeSupabase(() => ({ data: [{ id: 'p1' }, { id: 'p2' }], error: null }));
    await expect(reintentarPendientes(asCliente(fake.client))).resolves.toBe(true);
    await expect(reintentarPendientes(asCliente(fake.client))).resolves.toBe(false);
    expect(fake.invoke).toHaveBeenCalledTimes(1);
    expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', {
      body: { cita_ids: ['p1', 'p2'] },
    });
    const consulta = fake.llamadas[0]!;
    expect(args(consulta, 'eq')).toEqual(['origen', 'usuario']);
  });

  it('sin pendientes no llama a la IA', async () => {
    const fake = fakeSupabase(() => ({ data: [], error: null }));
    await reintentarPendientes(asCliente(fake.client));
    expect(fake.invoke).not.toHaveBeenCalled();
  });
});

describe('buscarCitas', () => {
  it('arma los parámetros de la RPC', () => {
    expect(paramsDeFiltros({ ...FILTROS_VACIOS, q: '  corazon ', categorias: ['x'] }, 40)).toEqual({
      p_q: 'corazon',
      p_categorias: ['x'],
      p_libro: null,
      p_saga: null,
      p_personaje: null,
      p_origen: 'usuario',
      p_solo_favoritas: false,
      p_pendientes: false,
      p_limite: 20,
      p_offset: 40,
    });
  });

  it('devuelve filas y total', async () => {
    const fake = fakeSupabase();
    fake.rpc.mockResolvedValueOnce({
      data: [{ id: 'a', total: 7, categorias: null }],
      error: null,
    });
    const r = await buscarCitas(FILTROS_VACIOS, 0, asCliente(fake.client));
    expect(fake.rpc).toHaveBeenCalledWith('buscar_citas', expect.objectContaining({ p_q: null }));
    expect(r.total).toBe(7);
    expect(r.filas[0]!.categorias).toEqual([]);
  });
});

describe('importarCitas', () => {
  it('crea libros confirmados, inserta en un solo lote ignorando duplicados y etiqueta en silencio', async () => {
    const fake = fakeSupabase((l) => {
      if (l.tabla === 'libros') {
        return {
          data: {
            id: 'libro-nuevo',
            titulo: 'Nuevo',
            autor: 'Autora',
            saga_id: null,
            origen: 'usuario',
            sagas: null,
          },
          error: null,
        };
      }
      if (l.tabla === 'personajes' && metodo(l) === 'select') {
        return {
          data: [{ id: 'per-1', nombre: 'Feyre', libro_id: 'libro-1', saga_id: null }],
          error: null,
        };
      }
      if (l.tabla === 'citas') return { data: [{ id: 'n1' }], error: null };
      return { data: null, error: null };
    });

    const r = await importarCitas(
      {
        librosNuevos: [{ titulo: 'Nuevo', autor: 'Autora' }],
        filas: [
          {
            texto: 'Uno',
            libroId: 'libro-1',
            libroSagaId: null,
            libroTitulo: 'Viejo',
            personaje: 'feyre',
            pagina: '3',
          },
          {
            texto: 'Dos',
            libroId: null,
            libroSagaId: null,
            libroTitulo: 'nuevo',
            personaje: null,
            pagina: null,
          },
        ],
      },
      asCliente(fake.client),
    );

    const upsert = fake.llamadas.find((l) => l.tabla === 'citas')!;
    const [filas, opciones] = args(upsert, 'upsert') as [Record<string, unknown>[], unknown];
    expect(opciones).toMatchObject({ onConflict: 'origen,texto_hash', ignoreDuplicates: true });
    expect(filas).toEqual([
      expect.objectContaining({
        texto: 'Uno',
        libro_id: 'libro-1',
        personaje_id: 'per-1',
        pagina: '3',
        pendiente_etiquetado: true,
      }),
      expect.objectContaining({ texto: 'Dos', libro_id: 'libro-nuevo', personaje_id: null }),
    ]);
    expect(r).toMatchObject({ archivadas: 1, duplicadas: 1, ids: ['n1'] });
    await r.asignacion;
    expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', { body: { cita_ids: ['n1'] } });
  });
});

describe('agruparCategorias', () => {
  it('ordena por la taxonomía y etiqueta los grupos', () => {
    const grupos = agruparCategorias([
      { id: '1', clave: 'humor', nombre: 'humor', grupo: 'tono' },
      { id: '2', clave: 'tristeza', nombre: 'tristeza', grupo: 'emociones_dificiles' },
      { id: '3', clave: 'mia', nombre: 'mía', grupo: 'propias' },
    ]);
    expect(grupos.map((g) => g.etiqueta)).toEqual(['Emociones difíciles', 'Tono', 'Propias']);
  });
});
