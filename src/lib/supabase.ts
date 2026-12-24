import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/db';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // No se corta la app: la pantalla de entrada mostrará el error de conexión.
  console.warn('Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (ver .env.example).');
}

/** Clave de localStorage donde supabase-js guarda la sesión. */
export const CLAVE_SESION = 'fts-auth';

export const supabase = createClient<Database>(
  url || 'http://127.0.0.1:44321',
  anonKey || 'missing-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: CLAVE_SESION,
    },
  },
);

export type SupabaseClientLike = Pick<typeof supabase, 'auth' | 'functions'>;
