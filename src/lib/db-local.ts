import Dexie, { type EntityTable } from 'dexie';

/**
 * Base local (IndexedDB) para el modo offline de citas y bitácora (docs/01_Tecnologias.md §4).
 * Estructura mínima de Fase 0: se completa en Fase 1 junto con el esquema de Supabase.
 * Nunca se guarda acá el texto de una carta.
 */

export interface SyncMeta {
  key: string;
  value: string;
}

export interface OutboxEntry {
  id?: number;
  table: string;
  rowId: string;
  op: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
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
  }
}

export const db = new LocalDB();
