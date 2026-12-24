import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { args, fakeSupabase, metodo, type Llamada, type Respuesta } from '@/test/fakeSupabase';
import type { Cliente } from './api';
import { _reiniciarCola, cargarCola, registrar, sincronizar, useCola, type Datos } from './cola';
import { aplicarAFila, aplicarALista, yaEsta } from './pendientes';
import { FILTROS_VACIOS, type CitaFila } from './tipos';

// IndexedDB en memoria: sobrevive a `_reiniciarCola` (como al cerrar y abrir la app).
const disco = vi.hoisted(() => ({
  filas: new Map<number, { id: number; datos: unknown; intentada: boolean }>(),
  n: 0,
  roto: false,
}));
vi.mock('@/lib/db-local', () => {
  const outbox = {
    orderBy: () => ({
      toArray: async () => {
        if (disco.roto) throw new Error('sin IndexedDB');
        return structuredClone([...disco.filas.values()]);
      },
    }),
    add: async (f: { datos: unknown; intentada: boolean }) => {
      const id = ++disco.n;
      disco.filas.set(id, structuredClone({ ...f, id }));
      return id;
    },
    update: async (id: number, c: object) => {
      const fila = disco.filas.get(id);
      if (fila) disco.filas.set(id, { ...fila, ...structuredClone(c) });
    },
    delete: async (id: number) => void disco.filas.delete(id),
    bulkDelete: async (ids: number[]) => ids.forEach((id) => disco.filas.delete(id)),
  };
  return {
    db: {
      outbox,
      transaction: async (_m: string, _t: unknown, fn: () => Promise<void>) => {
        if (disco.roto) throw new Error('sin IndexedDB');
        return fn();
      },
    },
  };
});

const ref = vi.hoisted(() => ({ current: null as null | { client: object } }));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy(
    {},
    { get: (_t, prop) => (ref.current!.client as Record<PropertyKey, unknown>)[prop] },
  ),
}));

const pgError = (code: string) => ({ code, message: code, details: '', hint: '' });
const sinRed = { data: null, error: { ...pgError(''), message: 'TypeError: Failed to fetch' } };

/** Servidor mínimo: eco de los altas, con la posibilidad de responder otra cosa. */
let responder: (l: Llamada) => Respuesta | undefined;
let fake: ReturnType<typeof fakeSupabase>;
const escrituras = () =>
  fake.llamadas
    .filter((l) => ['insert', 'update', 'delete', 'upsert'].includes(metodo(l)!))
    .map((l) => `${l.tabla}:${metodo(l)}`);
const primera = (tabla: string, m: string) =>
  args(
    fake.llamadas.find((l) => l.tabla === tabla && metodo(l) === m)!,
    m,
  )![0] as Record<string, unknown>;

let enLinea = true;
beforeEach(() => {
  _reiniciarCola();
  disco.filas.clear();
  disco.roto = false;
  enLinea = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => enLinea);
  responder = () => undefined;
  fake = fakeSupabase(
    (l) =>
      responder(l) ?? {
        data: metodo(l) === 'insert' ? args(l, 'insert')![0] : null,
        error: null,
        count: 1,
      },
  );
  ref.current = fake;
});
afterEach(() => vi.restoreAllMocks());

const vista = (id: string, c: Partial<CitaFila> = {}): CitaFila => ({
  id,
  texto: `Texto de ${id}`,
  pagina: null,
  idioma: 'es',
  origen: 'usuario',
  favorita: false,
  excluir_de_cartas: false,
  pendiente_etiquetado: true,
  nota_personal: null,
  created_at: '2026-12-24T00:00:00Z',
  libro_id: 'L',
  libro_titulo: 'Circe',
  libro_autor: 'Madeline Miller',
  saga_id: null,
  saga_nombre: null,
  personaje_id: null,
  personaje_nombre: null,
  categorias: [],
  total: 1,
  ...c,
});
const cita = (id: string, c: Partial<CitaFila> = {}, nueva = true): Datos => {
  const v = vista(id, c);
  return {
    tipo: 'cita',
    id,
    nueva,
    categoriasPrevias: [],
    vista: v,
    input: {
      texto: v.texto,
      libroId: v.libro_id!,
      personajeId: v.personaje_id,
      pagina: '',
      idioma: 'es',
      nota: '',
      categorias: [],
      favorita: v.favorita,
      excluirDeCartas: false,
    },
  };
};
const libro = {
  id: 'L',
  titulo: 'Circe',
  autor: 'M',
  saga_id: null,
  saga_nombre: null,
  origen: '',
};
const ops = () => useCola.getState().ops;
const pendientes = () => ops().filter((o) => !o.hecha);
const cliente = () => fake.client as unknown as Cliente;

describe('cola sin conexión', () => {
  it('libro, personaje y cita: esperan en el dispositivo y suben en orden al volver', async () => {
    enLinea = false;
    await registrar({ tipo: 'libro', libro, saga: 'Mitos' });
    await registrar({
      tipo: 'personaje',
      personaje: { id: 'P', nombre: 'Circe', libro_id: 'L', saga_id: null },
      libro: { id: 'L', saga_id: null },
    });
    const fin = await registrar(cita('C', { personaje_id: 'P' }));
    expect(fin.estado).toBe('pendiente');
    expect(fake.llamadas).toHaveLength(0);

    // Se cierra y se vuelve a abrir la app: sigue todo.
    _reiniciarCola();
    await cargarCola();
    expect(pendientes()).toHaveLength(3);

    // La saga ya tenía ese personaje, con otro id.
    responder = (l) => {
      if (l.tabla === 'sagas') return { data: [{ id: 'S', nombre: 'Mitos' }], error: null };
      if (l.tabla === 'personajes' && metodo(l) === 'insert')
        return { data: null, error: pgError('23505') };
      if (l.tabla === 'personajes')
        return { data: [{ id: 'P-real', nombre: 'circe', saga_id: 'S' }], error: null };
      return undefined;
    };
    enLinea = true;
    await sincronizar(cliente());

    expect(escrituras()).toEqual(['libros:insert', 'personajes:insert', 'citas:insert']);
    expect(primera('libros', 'insert')).toMatchObject({ id: 'L', saga_id: 'S' });
    expect(primera('personajes', 'insert')).toMatchObject({ id: 'P', saga_id: 'S' });
    expect(primera('citas', 'insert')).toMatchObject({ id: 'C', personaje_id: 'P-real' });
    expect(fake.invoke).toHaveBeenCalledWith('asignar-categorias', { body: { cita_ids: ['C'] } });
    expect(pendientes()).toHaveLength(0);
    expect(disco.filas.size).toBe(0);
  });

  it('si se perdió la respuesta, reintentar no duplica: actualiza la que ya llegó', async () => {
    responder = (l) => (l.tabla === 'citas' ? sinRed : undefined);
    expect((await registrar(cita('C'))).estado).toBe('pendiente');

    responder = (l) => {
      if (l.tabla !== 'citas') return undefined;
      if (metodo(l) === 'insert') return { data: null, error: pgError('23505') };
      if (metodo(l) === 'select') return { data: { id: 'C' }, error: null };
      return undefined;
    };
    await sincronizar(cliente());
    expect(escrituras().slice(-2)).toEqual(['citas:insert', 'citas:update']);
    expect(pendientes()).toHaveLength(0);
  });

  it('un corte a mitad deja el resto en espera, sin perder el orden', async () => {
    enLinea = false;
    await registrar(cita('A'));
    await registrar(cita('B'));
    enLinea = true;
    responder = () => sinRed;
    await sincronizar(cliente());
    expect(escrituras()).toEqual(['citas:insert']);
    expect(pendientes().map((o) => o.error)).toEqual([null, null]);
  });

  it('sin sesión no sube nada ni lo marca como rechazado', async () => {
    enLinea = false;
    await registrar(cita('A'));
    enLinea = true;
    fake.client.auth.getSession = async () => ({ data: { session: null as never } });
    await sincronizar(cliente());
    expect(fake.llamadas).toHaveLength(0);
    expect(pendientes()[0]!.error).toBeNull();
  });
});

describe('rechazos del servidor', () => {
  const rechazarA = (l: Llamada): Respuesta | undefined => {
    if (l.tabla !== 'citas') return undefined;
    const fila = args(l, 'insert')?.[0] as { texto: string } | undefined;
    return fila?.texto === 'Texto de A' ? { data: null, error: pgError('23505') } : undefined;
  };

  it('con la pantalla esperando, avisa ahí y no queda en la cola', async () => {
    responder = rechazarA;
    await expect(registrar(cita('A'))).rejects.toThrow('Esta cita ya está en tu cajón.');
    expect(ops()).toHaveLength(0);
    expect(disco.filas.size).toBe(0);
  });

  it('en segundo plano: traba solo a esa cita, y corregirla la destraba', async () => {
    enLinea = false;
    await registrar(cita('A'));
    await registrar({ tipo: 'marcas', id: 'A', marcas: { favorita: true } });
    await registrar(cita('B'));
    enLinea = true;
    responder = rechazarA;
    await sincronizar(cliente());

    expect(pendientes().map((o) => o.datos.tipo)).toEqual(['cita', 'marcas']);
    expect(aplicarAFila(undefined, 'A', ops())?.pendiente?.error).toMatch(/ya está en tu cajón/);

    const fin = await registrar(cita('A', { texto: 'Corregida' }, false));
    expect(fin.estado).toBe('guardada');
    expect(pendientes()).toHaveLength(0);
    expect(escrituras()).not.toContain('citas:update');
  });
});

describe('cambios sobre una cita pendiente', () => {
  it('editar une los cambios en una sola alta', async () => {
    enLinea = false;
    await registrar(cita('A'));
    await registrar({ tipo: 'marcas', id: 'A', marcas: { favorita: true } });
    await registrar(cita('A', { texto: 'Mejor así' }, false));
    expect(pendientes()).toHaveLength(1);
    expect(pendientes()[0]!.datos).toMatchObject({ nueva: true, input: { texto: 'Mejor así' } });
    expect(disco.filas.size).toBe(1);
  });

  it('quemar una que nunca salió la olvida; si pudo haber llegado, la borra', async () => {
    enLinea = false;
    await registrar(cita('A'));
    await registrar({ tipo: 'borrar', id: 'A' });
    expect(ops()).toHaveLength(0);

    enLinea = true;
    responder = () => sinRed;
    await registrar(cita('B'));
    enLinea = false;
    await registrar({ tipo: 'borrar', id: 'B' });
    expect(pendientes().map((o) => o.datos)).toEqual([{ tipo: 'borrar', id: 'B' }]);

    enLinea = true;
    responder = () => ({ data: null, error: null, count: 0 });
    await sincronizar(cliente());
    expect(pendientes()).toHaveLength(0);
  });

  it('sin IndexedDB ni conexión, avisa en vez de prometer que se guardó', async () => {
    disco.roto = true;
    enLinea = false;
    await expect(registrar(cita('A'))).rejects.toThrow('No llegamos al cajón');
    expect(ops()).toHaveLength(0);
  });
});

describe('vista de lo pendiente', () => {
  it('suma altas, aplica cambios, saca las quemadas y respeta los filtros', async () => {
    enLinea = false;
    await registrar(cita('N', { texto: 'El corazón manda' }));
    await registrar({ tipo: 'marcas', id: '1', marcas: { favorita: true } });
    await registrar({ tipo: 'borrar', id: '2' });
    const servidor = [vista('1'), vista('2'), vista('3')];
    const r = aplicarALista(servidor, 3, ops(), FILTROS_VACIOS);
    expect(r.filas.map((f) => [f.id, f.favorita, Boolean(f.pendiente)])).toEqual([
      ['N', false, true],
      ['1', true, true],
      ['3', false, false],
    ]);
    expect(r.total).toBe(3);
    const busca = (q: string) =>
      aplicarALista([], 0, ops(), { ...FILTROS_VACIOS, q }).filas.map((f) => f.id);
    expect(busca('corazon circe')).toEqual(['N']);
    expect(busca('otra')).toEqual([]);
  });

  it('reconoce sin conexión una cita que ya está guardada', async () => {
    enLinea = false;
    const qc = new QueryClient();
    qc.setQueryData(['citas', 'detalle', '1'], vista('1', { texto: 'El corazón manda.' }));
    expect(yaEsta('«el corazon  manda.»', 'X', qc, ops())).toBe(true);
    expect(yaEsta('El corazón manda.', '1', qc, ops())).toBe(false);
    await registrar({ tipo: 'borrar', id: '1' });
    expect(yaEsta('El corazón manda.', 'X', qc, ops())).toBe(false);
  });
});
