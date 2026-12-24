/**
 * Cola de cambios del cajón (docs/01_Tecnologias.md §4). Todo lo que se guarda pasa por acá:
 * primero queda en el dispositivo y después se sube, en orden y de a uno.
 *
 * Los ids se generan en el cliente, así que repetir una subida que quedó a medias no duplica nada.
 * Si falta conexión, el cambio espera. Si el servidor lo rechaza, se avisa y no traba a los demás
 * (salvo a los que dependen de él).
 */

import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import {
  CajonError,
  actualizarMarcas,
  borrarCita,
  crearLibro,
  crearPersonaje,
  guardarCita,
  mensajeDeError,
  type Cliente,
  type ResultadoGuardado,
} from './api';
import type { CitaFila, CitaInput, Libro, Personaje } from './tipos';

export type Datos =
  | { tipo: 'libro'; libro: Libro; saga: string | null }
  | { tipo: 'personaje'; personaje: Personaje; libro: Pick<Libro, 'id' | 'saga_id'> }
  | {
      tipo: 'cita';
      id: string;
      nueva: boolean;
      input: CitaInput;
      categoriasPrevias: string[];
      /** Cómo se ve la cita mientras no llega al servidor. */
      vista: CitaFila;
    }
  | { tipo: 'marcas'; id: string; marcas: { favorita?: boolean; excluir_de_cartas?: boolean } }
  | { tipo: 'borrar'; id: string };

export interface Operacion {
  /** Clave en IndexedDB; negativa si no se pudo guardar en el dispositivo. */
  clave: number;
  datos: Datos;
  intentada: boolean;
  /** Motivo del rechazo del servidor. */
  error: string | null;
  /** Ya está en el servidor; se sigue mostrando hasta refrescar las consultas. */
  hecha: boolean;
}

export type Fin = { estado: 'guardada'; valor: unknown } | { estado: 'pendiente' };

export const ESPERA_MS = 8000;

export const useCola = create<{ ops: Operacion[] }>(() => ({ ops: [] }));

const leer = () => useCola.getState().ops;
const escribir = (ops: Operacion[]) => useCola.setState({ ops });

// Dexie se carga aparte para no sumar peso al inicio.
const base = async () => (await import('@/lib/db-local')).db;

/** Los cambios sobre la cola se hacen de a uno, para no pisarse entre sí. */
let turno: Promise<unknown> = Promise.resolve();
function enTurno<T>(fn: () => T | Promise<T>): Promise<T> {
  const r = turno.then(fn);
  turno = r.catch(() => {});
  return r;
}

let enVuelo: number | null = null;
let claveEnMemoria = -1;
const esperas = new Map<number, (fin: Fin | { estado: 'error'; error: unknown }) => void>();

/** Personajes que ya existían con otro id, y saga real de los libros creados sin conexión. */
const personajeReal = new Map<string, string>();
const sagaReal = new Map<string, string | null>();

function reapuntar(d: Datos): Datos {
  if (d.tipo === 'personaje' && sagaReal.has(d.libro.id)) {
    return { ...d, libro: { ...d.libro, saga_id: sagaReal.get(d.libro.id)! } };
  }
  const real = d.tipo === 'cita' && d.input.personajeId && personajeReal.get(d.input.personajeId);
  if (d.tipo === 'cita' && real) {
    return {
      ...d,
      input: { ...d.input, personajeId: real },
      vista: { ...d.vista, personaje_id: real },
    };
  }
  return d;
}

// ───────────────────────────── dependencias ─────────────────────────────

const idPropio = (d: Datos) =>
  d.tipo === 'libro' ? d.libro.id : d.tipo === 'personaje' ? d.personaje.id : d.id;

function necesita(d: Datos): (string | null)[] {
  if (d.tipo === 'personaje') return [d.libro.id];
  if (d.tipo === 'cita') return [d.id, d.input.libroId, d.input.personajeId];
  return [idPropio(d)];
}

/** Ids rechazados por el servidor, con su motivo, incluidos los que dependen de ellos. */
export function trabados(ops: Operacion[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const { datos, error, hecha } of ops) {
    if (hecha) continue;
    const previo = necesita(datos).find((id) => id && m.has(id));
    const motivo = error ?? (previo ? m.get(previo)! : null);
    if (motivo) m.set(idPropio(datos), motivo);
  }
  return m;
}

function siguiente(): Operacion | undefined {
  const ops = leer();
  const malos = trabados(ops);
  return ops.find(
    (o) => !o.hecha && !o.error && !necesita(o.datos).some((id) => id !== null && malos.has(id)),
  );
}

// ───────────────────────────── guardar en el dispositivo ─────────────────────────────

let primeraCarga: Promise<void> | null = null;

/** Trae lo que haya en el dispositivo (otra pestaña pudo haber subido o agregado cambios). */
function recargar(): Promise<void> {
  return enTurno(async () => {
    let filas;
    try {
      filas = await (await base()).outbox.orderBy('id').toArray();
    } catch {
      return; // Sin IndexedDB, la cola vive solo en memoria.
    }
    const antes = leer();
    escribir([
      ...antes.filter((o) => o.hecha),
      ...filas.map((f): Operacion => ({
        clave: f.id!,
        datos: f.datos as Datos,
        intentada: f.intentada,
        error: antes.find((o) => o.clave === f.id)?.error ?? null,
        hecha: false,
      })),
      ...antes.filter((o) => o.clave < 0 && !o.hecha),
    ]);
  });
}

export function cargarCola(): Promise<void> {
  return (primeraCarga ??= recargar());
}

/** Agrega un cambio. Si reemplaza a otros de la misma cita que no salieron, los une. */
function agregar(nuevos: Datos): Promise<Operacion | null> {
  return enTurno(async () => {
    let datos: Datos | null = reapuntar(nuevos);
    let reemplaza: Operacion[] = [];

    if (datos.tipo === 'cita' || datos.tipo === 'borrar') {
      const { id } = datos;
      reemplaza = leer().filter(
        (o) =>
          !o.hecha &&
          o.clave !== enVuelo &&
          o.datos.tipo !== 'libro' &&
          o.datos.tipo !== 'personaje' &&
          o.datos.id === id,
      );
      const alta = reemplaza.find((o) => o.datos.tipo === 'cita' && o.datos.nueva);
      if (datos.tipo === 'borrar') {
        // Nunca salió del dispositivo: alcanza con olvidarla.
        if (alta && !alta.intentada) datos = null;
      } else {
        const previas = reemplaza.flatMap((o) =>
          o.datos.tipo === 'cita'
            ? [...o.datos.categoriasPrevias, ...o.datos.input.categorias]
            : [],
        );
        datos = {
          ...datos,
          nueva: datos.nueva || Boolean(alta),
          categoriasPrevias: [...new Set([...datos.categoriasPrevias, ...previas])],
        };
      }
    }

    // Lo que reemplaza a un alta ya intentada hereda la marca: el servidor puede tenerla.
    const intentada = reemplaza.some((o) => o.intentada);
    const viejas = reemplaza.map((o) => o.clave);
    let clave = claveEnMemoria;
    try {
      const d = await base();
      await d.transaction('rw', d.outbox, async () => {
        if (datos) clave = (await d.outbox.add({ datos, intentada }))!;
        await d.outbox.bulkDelete(viejas.filter((c) => c > 0));
      });
    } catch {
      clave = claveEnMemoria--;
    }
    const op: Operacion | null = datos && { clave, datos, intentada, error: null, hecha: false };
    escribir([...leer().filter((o) => !viejas.includes(o.clave)), ...(op ? [op] : [])]);
    return op;
  });
}

function quitar(clave: number): Promise<void> {
  return enTurno(async () => {
    escribir(leer().filter((o) => o.clave !== clave));
    if (clave > 0) await (await base()).outbox.delete(clave).catch(() => {});
  });
}

/** Saca de la vista los cambios ya subidos, una vez refrescadas las consultas. */
export function descartarHechas(claves: number[]) {
  escribir(leer().filter((o) => !(o.hecha && claves.includes(o.clave))));
}

// ───────────────────────────── subir ─────────────────────────────

/** Falta de conexión, sesión vencida o servidor caído: se reintenta más tarde. */
function esPasajero(e: unknown): boolean {
  const code = e instanceof CajonError ? e.code : null;
  return !code || /^(PGRST[03]|08|40|53|55|57|XX)/.test(code);
}

async function ejecutar(d: Datos, client: Cliente): Promise<unknown> {
  switch (d.tipo) {
    case 'libro': {
      const { id, titulo, autor } = d.libro;
      const libro = await crearLibro({ id, titulo, autor: autor ?? '', saga: d.saga }, client);
      sagaReal.set(id, libro.saga_id);
      return libro;
    }
    case 'personaje': {
      const p = await crearPersonaje(d.personaje.nombre, d.libro, client, d.personaje.id);
      if (p.id !== d.personaje.id) personajeReal.set(d.personaje.id, p.id);
      return p;
    }
    case 'cita':
      return guardarCita(d.input, {
        id: d.id,
        nueva: d.nueva,
        categoriasPrevias: d.categoriasPrevias,
        client,
      });
    case 'marcas':
      return actualizarMarcas(d.id, d.marcas, client);
    case 'borrar':
      return borrarCita(d.id, client).catch((e: unknown) => {
        // Ya no estaba: el resultado es el buscado.
        if (!(e instanceof CajonError && e.code === 'no_encontrada')) throw e;
      });
  }
}

/** Marca la próxima operación como en curso (y como intentada, también en el dispositivo). */
function tomar(): Promise<Operacion | undefined> {
  return enTurno(async () => {
    const op = siguiente();
    if (!op) return undefined;
    enVuelo = op.clave;
    if (!op.intentada) {
      escribir(leer().map((o) => (o.clave === op.clave ? { ...o, intentada: true } : o)));
      if (op.clave > 0) {
        await (await base()).outbox.update(op.clave, { intentada: true }).catch(() => {});
      }
    }
    return op;
  });
}

function terminar(clave: number): Promise<void> {
  return enTurno(async () => {
    const cambiadas: Operacion[] = [];
    escribir(
      leer().map((o) => {
        if (o.clave === clave) return { ...o, hecha: true };
        if (o.hecha) return o;
        const datos = reapuntar(o.datos);
        if (datos === o.datos) return o;
        const nueva = { ...o, datos };
        cambiadas.push(nueva);
        return nueva;
      }),
    );
    try {
      const d = await base();
      await d.transaction('rw', d.outbox, async () => {
        if (clave > 0) await d.outbox.delete(clave);
        for (const o of cambiadas) {
          if (o.clave > 0) await d.outbox.update(o.clave, { datos: o.datos });
        }
      });
    } catch {
      // Si quedó guardada, se vuelve a subir: repetirla no duplica.
    }
  });
}

export interface Novedades {
  /** Citas subidas sin nadie esperando el resultado. */
  subidas: number;
  rechazadas: number;
}
const oyentes = new Set<(n: Novedades) => void>();

/** Avisa cuando se subió algo en segundo plano (o cuando la IA terminó de etiquetarlo). */
export function alSincronizar(fn: (n: Novedades) => void): () => void {
  oyentes.add(fn);
  return () => void oyentes.delete(fn);
}
const avisar = (n: Novedades) => oyentes.forEach((fn) => fn(n));

async function pasada(client: Cliente, novedades: Novedades & { hubo: boolean }) {
  await recargar();
  if (!siguiente()) return;
  // Sin sesión vigente el servidor rechazaría todo: se espera.
  const { data } = await client.auth.getSession();
  if (!data.session) return;

  for (let op = await tomar(); op; op = await tomar()) {
    const { clave, datos } = op;
    try {
      const valor = await ejecutar(datos, client);
      await terminar(clave);
      const espera = esperas.get(clave);
      if (espera) espera({ estado: 'guardada', valor });
      else {
        novedades.hubo = true;
        if (datos.tipo === 'cita') {
          novedades.subidas++;
          void (valor as ResultadoGuardado).asignacion?.then((ok) => {
            if (ok) avisar({ subidas: 0, rechazadas: 0 });
          });
        }
      }
    } catch (e) {
      if (esPasajero(e)) return;
      const espera = esperas.get(clave);
      if (espera) {
        // Hay una pantalla esperando: el aviso va ahí y el cambio no queda en la cola.
        await quitar(clave);
        espera({ estado: 'error', error: e });
      } else {
        const error = mensajeDeError(e, 'cita');
        novedades.hubo = true;
        novedades.rechazadas++;
        await enTurno(() => escribir(leer().map((o) => (o.clave === clave ? { ...o, error } : o))));
      }
    } finally {
      enVuelo = null;
    }
  }
}

/** Un solo dispositivo puede tener la app en varias pestañas: sube una por vez. */
const conCandado = (fn: () => Promise<void>): Promise<void> =>
  navigator.locks ? navigator.locks.request('fts-cola', fn) : fn();

let corriendo: Promise<void> | null = null;
let repetir = false;

/** Sube lo pendiente, en orden. Nunca lanza. */
export function sincronizar(client: Cliente = supabase): Promise<void> {
  if (corriendo) {
    repetir = true;
    return corriendo;
  }
  corriendo = (async () => {
    const novedades = { subidas: 0, rechazadas: 0, hubo: false };
    do {
      repetir = false;
      try {
        await conCandado(() => pasada(client, novedades));
      } catch {
        // Sin conexión: queda para la próxima.
      }
    } while (repetir);
    corriendo = null;
    for (const espera of [...esperas.values()]) espera({ estado: 'pendiente' });
    if (novedades.hubo) avisar(novedades);
  })();
  return corriendo;
}

/**
 * Guarda un cambio: queda en el dispositivo y, si hay conexión, espera un momento a que suba.
 * Lanza si el servidor lo rechaza, o si no se pudo ni subir ni guardar en el dispositivo.
 */
export async function registrar(datos: Datos, espera = ESPERA_MS): Promise<Fin> {
  await cargarCola();
  const op = await agregar(datos);
  if (!op) return { estado: 'guardada', valor: undefined };
  const { clave } = op;

  let fin: Fin | { estado: 'error'; error: unknown } = { estado: 'pendiente' };
  if (navigator.onLine) {
    fin = await new Promise((resolver) => {
      const listo = (f: typeof fin) => {
        clearTimeout(timer);
        esperas.delete(clave);
        resolver(f);
      };
      const timer = setTimeout(() => listo({ estado: 'pendiente' }), espera);
      esperas.set(clave, listo);
      void sincronizar();
    });
  }
  if (fin.estado === 'error') throw fin.error;
  if (fin.estado === 'pendiente' && clave < 0) {
    await quitar(clave);
    throw new CajonError('No llegamos al cajón: revisá la conexión.');
  }
  return fin;
}

/** Solo para tests. */
export function _reiniciarCola() {
  escribir([]);
  primeraCarga = null;
  corriendo = null;
  repetir = false;
  enVuelo = null;
  esperas.clear();
  personajeReal.clear();
  sagaReal.clear();
}
