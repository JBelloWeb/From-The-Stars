-- Fase 2 · Cartas: contexto para elegir la cita (Edge Function `carta`, docs/03_Funcionalidades.md §1.6–1.8).
-- Una sola llamada trae lo que necesita la lógica pura (supabase/functions/_shared/seleccion.ts):
--   pool      → citas que pueden responder una carta (id, origen, claves de categoría). Sin textos:
--               solo se leen después las ≤ 40 candidatas.
--   historial → respuestas de las últimas 30 o de los últimos 14 días (lo que traiga más).
--   categorias→ taxonomía con afines (para la relajación y el enum de la IA).
--   total_propias → citas propias no borradas (regla 1.7).
-- security invoker: corre con la RLS del usuario (sus citas + la colección base; su historial).

create or replace function public.carta_contexto()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with visibles as (
    select c.id, c.origen, c.excluir_de_cartas
    from public.citas c
    join public.libros l on l.id = c.libro_id and l.deleted_at is null
    where c.deleted_at is null
      and (c.user_id = (select auth.uid()) or c.origen = 'base')
  ),
  -- §1.11: si no queda ninguna cita habilitada (p. ej. la base entera oculta), se usa la base igual.
  pool as (
    select v.id, v.origen from visibles v
    where not v.excluir_de_cartas
       or (v.origen = 'base' and not exists (select 1 from visibles x where not x.excluir_de_cartas))
  ),
  historial as (
    select r.cita_id, r.respondida_at,
           row_number() over (order by r.respondida_at desc, r.id) as n
    from public.respuestas_recientes r
    where r.user_id = (select auth.uid())
  )
  select jsonb_build_object(
    'pool', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id,
               'origen', p.origen,
               'categorias', coalesce((
                 select jsonb_agg(cat.clave)
                 from public.cita_categorias cc
                 join public.categorias cat on cat.id = cc.categoria_id and cat.deleted_at is null
                 where cc.cita_id = p.id and cc.deleted_at is null
               ), '[]'::jsonb)))
      from pool p
    ), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(jsonb_build_object('cita_id', h.cita_id, 'respondida_at', h.respondida_at)
                       order by h.respondida_at desc)
      from historial h
      where h.n <= 30 or h.respondida_at >= now() - interval '14 days'
    ), '[]'::jsonb),
    'categorias', coalesce((
      select jsonb_agg(jsonb_build_object(
               'clave', cat.clave, 'nombre', cat.nombre, 'descripcion', cat.descripcion,
               'afines', to_jsonb(cat.afines), 'es_sistema', cat.es_sistema, 'oculta', cat.oculta)
             order by cat.clave)
      from public.categorias cat
      where cat.deleted_at is null
    ), '[]'::jsonb),
    'total_propias', (
      select count(*) from public.citas c
      where c.user_id = (select auth.uid()) and c.origen = 'usuario' and c.deleted_at is null
    )
  );
$$;

comment on function public.carta_contexto() is
  'Pool de citas para cartas (sin textos), historial reciente, taxonomía con afines y total de propias. Respeta RLS.';

revoke execute on function public.carta_contexto() from public, anon;
grant execute on function public.carta_contexto() to authenticated;
