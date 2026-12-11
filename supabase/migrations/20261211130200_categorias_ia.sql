-- Fase 1 · Etiquetado silencioso (Edge Function asignar-categorias).
-- Aplica de forma atómica las categorías elegidas por la IA o por el diccionario de palabras clave.
-- Solo service_role. Nunca toca una cita que ya tenga categorías (las del usuario mandan).

-- p_asignaciones: [{ "cita_id": uuid, "claves": ["tristeza", ...] }, ...]
-- Por cada cita (bloqueada FOR UPDATE para no pisarse con una edición del usuario):
--   - borrada o con alguna categoría vigente → se saltea;
--   - inserta las claves válidas (categorías del sistema, no borradas ni ocultas; máx. 3), origen 'ia',
--     user_id = el de la cita (null en la colección base, para que la RLS la muestre a todos);
--   - pendiente_etiquetado = (no se pudo asignar ninguna).
-- Devuelve cuántas citas recibieron al menos una categoría.
create or replace function public.aplicar_categorias_ia(p_asignaciones jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_item     jsonb;
  v_cita     public.citas;
  v_claves   text[];
  v_puestas  integer;
  v_total    integer := 0;
begin
  if jsonb_typeof(p_asignaciones) is distinct from 'array' then
    raise exception 'p_asignaciones debe ser un array' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_asignaciones) loop
    select * into v_cita from public.citas c
    where c.id = (v_item ->> 'cita_id')::uuid
    for update;

    continue when not found or v_cita.deleted_at is not null;
    continue when exists (
      select 1 from public.cita_categorias cc
      where cc.cita_id = v_cita.id and cc.deleted_at is null
    );

    -- Claves sin repetir, en el orden recibido (la primera es la más relevante).
    select coalesce(array_agg(d.x order by d.n), '{}') into v_claves
    from (
      select t.x, min(t.n) as n
      from jsonb_array_elements_text(coalesce(v_item -> 'claves', '[]'::jsonb)) with ordinality as t(x, n)
      group by t.x
    ) d;

    with elegidas as (
      select cat.id
      from public.categorias cat
      where cat.clave = any (v_claves) and cat.es_sistema and not cat.oculta and cat.deleted_at is null
      order by array_position(v_claves, cat.clave)
      limit 3
    ), puestas as (
      insert into public.cita_categorias as cc (cita_id, categoria_id, user_id, origen)
      select v_cita.id, e.id, v_cita.user_id, 'ia' from elegidas e
      on conflict (cita_id, categoria_id) do update
        set deleted_at = null, origen = 'ia', user_id = excluded.user_id
      returning 1
    )
    select count(*) into v_puestas from puestas;

    update public.citas set pendiente_etiquetado = (v_puestas = 0)
    where id = v_cita.id and pendiente_etiquetado is distinct from (v_puestas = 0);

    if v_puestas > 0 then
      v_total := v_total + 1;
    end if;
  end loop;

  return v_total;
end;
$$;

comment on function public.aplicar_categorias_ia(jsonb) is
  'Etiquetado silencioso (IA o palabras clave). Solo service_role; no toca citas con categorías.';

revoke execute on function public.aplicar_categorias_ia(jsonb) from public, anon, authenticated;
grant execute on function public.aplicar_categorias_ia(jsonb) to service_role;

-- Gasto de IA del mes (para el tope). Solo service_role, como el resto de uso_ia.
create or replace function public.gasto_ia_mes(p_mes text)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce((select u.costo_usd from public.uso_ia u where u.mes = p_mes), 0);
$$;

revoke execute on function public.gasto_ia_mes(text) from public, anon, authenticated;
grant execute on function public.gasto_ia_mes(text) to service_role;
