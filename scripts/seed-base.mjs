#!/usr/bin/env node
// Carga la colección base de citas (origen = 'base', user_id null) desde supabase/seed/citas_base.json.
// Formato: supabase/seed/README.md. Idempotente:
//   - sagas, libros y personajes base se reutilizan si ya existen (comparación sin mayúsculas);
//   - las citas duplicadas (mismo texto normalizado → mismo texto_hash) se saltean;
//   - las categorías del JSON se asignan tal cual; las citas sin categorías se etiquetan con la
//     Edge Function asignar-categorias (IA o palabras clave), llamada con la service role.
//
// Uso:
//   node scripts/seed-base.mjs [ruta.json]        # local: credenciales de `supabase status -o env`
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-base.mjs
// En local, asignar-categorias necesita `supabase functions serve` corriendo; si no responde, las citas
// quedan con pendiente_etiquetado = true y se pueden etiquetar después volviendo a correr el script.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { RAIZ, credencialesLocales, llamar } from './lib/supabase.mjs';

const RUTA = resolve(process.argv[2] ?? join(RAIZ, 'supabase', 'seed', 'citas_base.json'));
const IDIOMA = /^[a-z]{2}(-[A-Z]{2})?$/;
const LOTE_ETIQUETADO = 50;

function credenciales() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceRoleKey) return { url: url.replace(/\/+$/, ''), serviceRoleKey };
  if (url || serviceRoleKey) throw new Error('Definí SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY juntas.');
  return credencialesLocales();
}

const opcional = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const clave = (...partes) => partes.map((p) => (p ?? '').trim().toLowerCase()).join('\u0000');

/** Valida y normaliza una entrada del JSON. Devuelve { cita } o { error }. */
function validar(e, i) {
  const donde = `entrada ${i + 1}`;
  if (!e || typeof e !== 'object' || Array.isArray(e)) return { error: `${donde}: no es un objeto` };
  const texto = typeof e.texto === 'string' ? e.texto.trim() : '';
  if (texto.length < 3 || texto.length > 2000) return { error: `${donde}: texto de 3 a 2000 caracteres` };
  const libro = opcional(e.libro);
  if (!libro || libro.length > 300) return { error: `${donde}: falta libro (o supera 300 caracteres)` };
  const idioma = opcional(e.idioma) ?? 'es';
  if (!IDIOMA.test(idioma)) return { error: `${donde}: idioma inválido (${idioma})` };
  const pagina = e.pagina == null ? null : String(e.pagina).trim() || null;
  if (pagina && pagina.length > 20) return { error: `${donde}: página de hasta 20 caracteres` };
  if (e.categorias != null && (!Array.isArray(e.categorias) || !e.categorias.every((c) => typeof c === 'string'))) {
    return { error: `${donde}: categorias debe ser un array de claves` };
  }
  const orden = e.orden_en_saga == null ? null : Number(e.orden_en_saga);
  if (orden != null && !(orden > 0)) return { error: `${donde}: orden_en_saga debe ser > 0` };
  return {
    cita: {
      texto,
      libro,
      autor: opcional(e.autor),
      saga: opcional(e.saga),
      orden_en_saga: orden,
      personaje: opcional(e.personaje), // null = narrador
      pagina,
      idioma,
      categorias: [...new Set((e.categorias ?? []).map((c) => c.trim()).filter(Boolean))],
    },
  };
}

async function main() {
  let crudo;
  try {
    crudo = JSON.parse(readFileSync(RUTA, 'utf8'));
  } catch (e) {
    throw new Error(`No se pudo leer ${RUTA}: ${e.message}`);
  }
  if (!Array.isArray(crudo)) throw new Error(`${RUTA} debe ser un array.`);

  const entradas = [];
  const errores = [];
  crudo.forEach((e, i) => {
    const r = validar(e, i);
    if (r.error) errores.push(r.error);
    else entradas.push(r.cita);
  });
  for (const err of errores) console.warn(`⚠ ${err}`);
  if (entradas.length === 0) {
    console.log(`Nada para cargar (${crudo.length} entradas en ${RUTA}).`);
    return;
  }

  const { url, serviceRoleKey } = credenciales();
  const api = (ruta, opciones) => llamar(url, serviceRoleKey, ruta, opciones);
  console.log(`Cargando ${entradas.length} citas base en ${url}…`);

  // Catálogos existentes (la colección base es chica: se trae entera).
  const categorias = await api('/rest/v1/categorias?select=id,clave&es_sistema=is.true&deleted_at=is.null');
  const idCategoria = new Map(categorias.map((c) => [c.clave, c.id]));
  const sagas = new Map(
    (await api('/rest/v1/sagas?select=id,nombre&origen=eq.base&deleted_at=is.null')).map((s) => [clave(s.nombre), s.id]),
  );
  const libros = new Map(
    (await api('/rest/v1/libros?select=id,titulo,autor&origen=eq.base&deleted_at=is.null')).map((l) => [
      clave(l.titulo, l.autor),
      l.id,
    ]),
  );
  const personajes = new Map(
    (await api('/rest/v1/personajes?select=id,nombre,libro_id,saga_id&origen=eq.base&deleted_at=is.null')).map((p) => [
      clave(p.nombre, p.saga_id ?? '', p.libro_id ?? ''),
      p.id,
    ]),
  );

  const insertar = async (tabla, fila) => {
    const [r] = await api(`/rest/v1/${tabla}`, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ ...fila, origen: 'base', user_id: null }),
    });
    return r.id;
  };

  const res = { insertadas: 0, duplicadas: 0, conCategorias: 0, sinCategorias: [], clavesDesconocidas: new Set() };

  for (const c of entradas) {
    // Saga
    let sagaId = null;
    if (c.saga) {
      sagaId = sagas.get(clave(c.saga));
      if (!sagaId) {
        sagaId = await insertar('sagas', { nombre: c.saga, autor: c.autor });
        sagas.set(clave(c.saga), sagaId);
      }
    }
    // Libro
    let libroId = libros.get(clave(c.libro, c.autor));
    if (!libroId) {
      libroId = await insertar('libros', {
        titulo: c.libro,
        autor: c.autor,
        saga_id: sagaId,
        orden_en_saga: c.orden_en_saga,
        idioma: c.idioma,
      });
      libros.set(clave(c.libro, c.autor), libroId);
    }
    // Personaje: de la saga si hay saga (se reutiliza en todos sus libros), si no del libro.
    let personajeId = null;
    if (c.personaje) {
      const k = sagaId ? clave(c.personaje, sagaId, '') : clave(c.personaje, '', libroId);
      personajeId = personajes.get(k);
      if (!personajeId) {
        personajeId = await insertar('personajes', {
          nombre: c.personaje,
          saga_id: sagaId,
          libro_id: sagaId ? null : libroId,
        });
        personajes.set(k, personajeId);
      }
    }

    // Cita: duplicado por (origen, texto_hash) → no se inserta.
    const claves = c.categorias.filter((k) => {
      if (idCategoria.has(k)) return true;
      res.clavesDesconocidas.add(k);
      return false;
    });
    const filas = await api('/rest/v1/citas?on_conflict=origen,texto_hash', {
      method: 'POST',
      headers: { Prefer: 'return=representation,resolution=ignore-duplicates' },
      body: JSON.stringify({
        texto: c.texto,
        libro_id: libroId,
        personaje_id: personajeId,
        pagina: c.pagina,
        idioma: c.idioma,
        origen: 'base',
        user_id: null,
        pendiente_etiquetado: claves.length === 0,
      }),
    });
    if (!filas?.length) {
      res.duplicadas++;
      continue;
    }
    const citaId = filas[0].id;
    res.insertadas++;

    if (claves.length > 0) {
      await api('/rest/v1/cita_categorias', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(
          claves.map((k) => ({ cita_id: citaId, categoria_id: idCategoria.get(k), user_id: null, origen: 'usuario' })),
        ),
      });
      res.conCategorias++;
    } else {
      res.sinCategorias.push(citaId);
    }
  }

  // Citas base que siguen pendientes (de esta corrida o de una anterior sin funciones corriendo).
  const pendientes = await api('/rest/v1/citas?select=id&origen=eq.base&pendiente_etiquetado=is.true&deleted_at=is.null');
  const aEtiquetar = [...new Set([...res.sinCategorias, ...pendientes.map((p) => p.id)])];
  let etiquetadas = 0;
  const metodos = new Set();
  for (let i = 0; i < aEtiquetar.length; i += LOTE_ETIQUETADO) {
    const lote = aEtiquetar.slice(i, i + LOTE_ETIQUETADO);
    try {
      const r = await api('/functions/v1/asignar-categorias', {
        method: 'POST',
        body: JSON.stringify({ cita_ids: lote }),
      });
      etiquetadas += r.procesadas;
      metodos.add(r.metodo);
    } catch (e) {
      console.warn(`⚠ asignar-categorias no respondió (${e.message}). Quedan pendientes; volvé a correr el script.`);
      break;
    }
  }

  console.log(
    `Listo: ${res.insertadas} insertadas · ${res.duplicadas} duplicadas (salteadas) · ` +
      `${res.conCategorias} con categorías del JSON · ${etiquetadas} etiquetadas por asignar-categorias` +
      (metodos.size ? ` (${[...metodos].join(', ')})` : '') +
      (errores.length ? ` · ${errores.length} con error` : ''),
  );
  if (res.clavesDesconocidas.size) {
    console.warn(`⚠ Claves de categoría desconocidas (ignoradas): ${[...res.clavesDesconocidas].join(', ')}`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
