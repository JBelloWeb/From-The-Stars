-- Fase 3 · Reordenar una saga en una sola transacción.
-- Con el índice único (saga_id, orden_en_saga), mover libros uno por uno chocaría en el medio
-- (2 ↔ 3). Primero se liberan los números y después se asignan los nuevos.

create or replace function public.reordenar_saga(p_saga uuid, p_libros uuid[], p_ordenes numeric[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(array_length(p_libros, 1), 0) <> coalesce(array_length(p_ordenes, 1), 0) then
    raise exception 'reordenar_saga: libros y órdenes de distinto largo' using errcode = '22023';
  end if;

  update public.libros
    set orden_en_saga = null
    where saga_id = p_saga and id = any (p_libros);

  update public.libros b
    set orden_en_saga = n.orden
    from unnest(p_libros, p_ordenes) as n (id, orden)
    where b.id = n.id and b.saga_id = p_saga;
end;
$$;
comment on function public.reordenar_saga(uuid, uuid[], numeric[]) is
  'Asigna el orden de los libros de una saga de una vez. Respeta RLS (security invoker).';

revoke execute on function public.reordenar_saga(uuid, uuid[], numeric[]) from public, anon;
grant execute on function public.reordenar_saga(uuid, uuid[], numeric[]) to authenticated, service_role;
