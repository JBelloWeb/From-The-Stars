import Dexie, { type EntityTable } from 'dexie';

/**
 * Base local (IndexedDB) para el modo sin conexión (docs/01_Tecnologias.md §4).
 * Nunca se guarda acá el texto de una carta.
 */

export interface SyncMeta {
  key: string;
  value: string;
}

/** Cambio hecho en el dispositivo que todavía no llegó al servidor (ver features/citas/cola.ts). */
export interface OutboxEntry {
  id?: number;
  datos: unknown;
  /** Ya se intentó subir: el servidor puede haberlo recibido aunque no llegara la respuesta. */
  intentada: boolean;
}

export class LocalDB extends Dexie {
  meta!: EntityTable<SyncMeta, 'key'>;
  outbox!: EntityTable<OutboxEntry, 'id'>;

  constructor() {
    super('from-the-stars');
    this.version(1).stores({
      meta: '&key',
      outbox: '++id, table, createdAt',
    });
    // La cola se recorre siempre en orden: no hacen falta más índices.
    this.version(2).stores({ outbox: '++id' });
  }
}

export const db = new LocalDB();
