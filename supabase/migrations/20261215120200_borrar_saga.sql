-- Fase 3 · Borrar una saga sin perder personajes (§3.6: "sus libros se conservan sin saga").
-- personajes.saga_id es ON DELETE CASCADE: borrar la saga a secas borraría los personajes que la
-- cruzan y las citas quedarían sin personaje. Antes de borrarla, cada personaje de la saga pasa a
-- un libro: el de su primera cita o, si no tiene citas, el primer libro de la saga. Si ese libro
-- ya tiene un personaje con el mismo nombre, se fusionan (las citas pasan al existente).

create or replace function public.borrar_saga(p_saga uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_personaje record;
  v_libro uuid;
  v_existente uuid;
begin
  -- Solo el dueño borra su saga. RLS deja leer las sagas y personajes de la colección base, así que
  -- sin este control se podrían reasignar citas propias contra personajes de una saga ajena.
  if not exists (
    select 1 from public.sagas s
    where s.id = p_saga and s.user_id = (select auth.uid()) and s.origen = 'usuario'
  ) then
    raise exception 'borrar_saga: la saga no existe o no es tuya' using errcode = '42501';
  end if;

  for v_personaje in
    select p.id, p.nombre from public.personajes p
    where p.saga_id = p_saga and p.libro_id is null and p.user_id = (select auth.uid())
  loop
    select c.libro_id into v_libro
      from public.citas c
      where c.personaje_id = v_personaje.id
      order by c.created_at
      limit 1;
    if v_libro is null then
      select b.id into v_libro
        from public.libros b
        where b.saga_id = p_saga and b.deleted_at is null
        order by b.orden_en_saga nulls last, b.created_at
        limit 1;
    end if;

    if v_libro is null then
      -- Sin citas ni libros: no hay nada que conservar.
      continue;
    end if;

    select p.id into v_existente
      from public.personajes p
      where p.libro_id = v_libro and p.saga_id is null and p.deleted_at is null
        and p.user_id = (select auth.uid())
        and lower(p.nombre) = lower(v_personaje.nombre)
      limit 1;

    if v_existente is not null then
      update public.citas set personaje_id = v_existente where personaje_id = v_personaje.id;
      delete from public.personajes where id = v_personaje.id;
    else
      update public.personajes set libro_id = v_libro, saga_id = null where id = v_personaje.id;
    end if;
  end loop;

  delete from public.sagas where id = p_saga;
end;
$$;
comment on function public.borrar_saga(uuid) is
  'Borra una saga: los libros quedan sin saga y los personajes de la saga pasan a un libro. RLS (security invoker).';

revoke execute on function public.borrar_saga(uuid) from public, anon;
grant execute on function public.borrar_saga(uuid) to authenticated, service_role;
