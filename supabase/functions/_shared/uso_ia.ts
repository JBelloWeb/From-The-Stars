// Gasto de IA del mes (tabla uso_ia, solo service_role). Ver presupuesto.ts para precios y tope.
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { costo, mesActual, superaTope, topeUsd, type UsoTokens } from './presupuesto.ts';

/** Costo acumulado del mes en US$ (0 si todavía no hay fila). */
export async function gastoDelMes(admin: SupabaseClient, mes: string = mesActual()): Promise<number> {
  const { data, error } = await admin.rpc('gasto_ia_mes', { p_mes: mes });
  if (error) throw new Error('No se pudo leer uso_ia');
  return Number(data ?? 0);
}

/** true si se puede llamar a la IA: hay presupuesto y el gasto del mes no llegó al tope. */
export async function hayPresupuesto(admin: SupabaseClient): Promise<boolean> {
  return !superaTope(await gastoDelMes(admin), topeUsd());
}

/** Suma el `usage` de una llamada (upsert atómico con sumar_uso_ia). Devuelve el acumulado del mes. */
export async function registrarUso(admin: SupabaseClient, usage: UsoTokens): Promise<number> {
  const { data, error } = await admin.rpc('sumar_uso_ia', {
    p_mes: mesActual(),
    p_tokens_entrada: Math.max(0, usage.input_tokens ?? 0) +
      Math.max(0, usage.cache_read_input_tokens ?? 0) +
      Math.max(0, usage.cache_creation_input_tokens ?? 0),
    p_tokens_salida: Math.max(0, usage.output_tokens ?? 0),
    p_costo_usd: costo(usage),
  });
  if (error) throw new Error('No se pudo registrar el uso de IA');
  return Number(data ?? 0);
}
