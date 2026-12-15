-- Fase 3 · Bitácora (docs/03_Funcionalidades.md §3).
-- 1. Sin estado "abandonado": un libro está por leer, leyendo o terminado (decisión del usuario).
-- 2. Sagas con reflexión y puntuación propias; orden único dentro de la saga.
-- 3. El estado del libro se recalcula en el servidor cuando cambian sus lecturas
--    (se puede corregir a mano: la corrección dura hasta el próximo cambio de lecturas).
-- 4. Las lecturas solo se cargan sobre libros propios.
-- 5. listar_bitacora(): la estantería con datos derivados (veces leído, última lectura, citas).
-- 6. Bucket privado `portadas` (una carpeta por usuario).

-- ───────────────────────────── 1. sin "abandonado" ─────────────────────────────
-- Datos previos (solo podían existir en desarrollo): una lectura abandonada cuenta como terminada.
-- El estado de los libros se recalcula más abajo.
update public.lecturas set estado = 'terminada' where estado = 'abandonada';

alter table public.libros drop constraint libros_estado_check;
alter table public.libros add constraint libros_estado_check
  check (estado in ('por_leer', 'leyendo', 'terminado'));

alter table public.lecturas drop constraint lecturas_estado_check;
alter table public.lecturas add constraint lecturas_estado_check
  check (estado in ('en_curso', 'terminada'));

-- ───────────────────────────── 2. sagas ─────────────────────────────
alter table public.sagas rename column notas to reflexion;
alter table public.sagas add column puntuacion numeric(2,1)
  check (puntuacion between 1 and 5 and (puntuacion * 2) = trunc(puntuacion * 2));
comment on column public.sagas.puntuacion is 'Puntuación de la saga completa (1–5, pasos de 0,5).';

-- Un número de orden por saga (2.5 sirve para novelas cortas entre el 2 y el 3).
create unique index libros_orden_en_saga_unico on public.libros (saga_id, orden_en_saga)
  where saga_id is not null and orden_en_saga is not null and deleted_at is null;

-- ───────────────────────────── 3. estado derivado ─────────────────────────────
create or replace function public.estado_libro_derivado(p_libro_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when bool_or(l.estado = 'en_curso') then 'leyendo'
    when bool_or(l.estado = 'terminada') then 'terminado'
    else 'por_leer'
  end
  from public.lecturas l
  where l.libro_id = p_libro_id and l.deleted_at is null;
$$;

create or replace function public.lecturas_recalcular_estado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' then
    update public.libros b
      set estado = public.estado_libro_derivado(b.id)
      where b.id = old.libro_id;
  end if;
  -- En un update que mueve la lectura a otro libro, se recalculan los dos.
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.libro_id <> old.libro_id) then
    update public.libros b
      set estado = public.estado_libro_derivado(b.id)
      where b.id = new.libro_id;
  end if;
  return null;
end;
$$;

create trigger lecturas_recalcular_estado
  after insert or update of estado, libro_id, deleted_at or delete on public.lecturas
  for each row execute function public.lecturas_recalcular_estado();

update public.libros b set estado = public.estado_libro_derivado(b.id)
  where exists (select 1 from public.lecturas l where l.libro_id = b.id);

-- ───────────────────────────── 4. lecturas solo sobre libros propios ─────────────────────────────
drop policy lecturas_insert on public.lecturas;
drop policy lecturas_update on public.lecturas;

create policy lecturas_insert on public.lecturas for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.libros b
                where b.id = libro_id and b.user_id = (select auth.uid()))
  );
create policy lecturas_update on public.lecturas for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.libros b
                where b.id = libro_id and b.user_id = (select auth.uid()))
  );

-- ───────────────────────────── 5. estantería ─────────────────────────────
create or replace function public.listar_bitacora()
returns table (
  id                uuid,
  titulo            text,
  autor             text,
  saga_id           uuid,
  saga_nombre       text,
  orden_en_saga     numeric,
  portada_url       text,
  estado            text,
  puntuacion        numeric,
  formato           text,
  created_at        timestamptz,
  updated_at        timestamptz,
  veces_leido       integer,
  ultima_lectura    date,
  inicio_en_curso   date,
  primera_lectura   date,
  citas             integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    b.id, b.titulo, b.autor, b.saga_id, s.nombre, b.orden_en_saga, b.portada_url, b.estado,
    b.puntuacion, b.formato, b.created_at, b.updated_at,
    coalesce(lec.veces, 0)::integer,
    lec.ultima,
    lec.en_curso,
    lec.primera,
    coalesce(cit.total, 0)::integer
  from public.libros b
  left join public.sagas s on s.id = b.saga_id and s.deleted_at is null
  left join lateral (
    select
      count(*) filter (where l.estado = 'terminada') as veces,
      max(coalesce(l.fecha_fin, l.fecha_inicio)) as ultima,
      max(l.fecha_inicio) filter (where l.estado = 'en_curso') as en_curso,
      min(coalesce(l.fecha_inicio, l.fecha_fin)) as primera
    from public.lecturas l
    where l.libro_id = b.id and l.deleted_at is null
  ) lec on true
  left join lateral (
    select count(*) as total from public.citas c where c.libro_id = b.id
  ) cit on true
  where b.origen = 'usuario' and b.deleted_at is null;
$$;
comment on function public.listar_bitacora() is
  'Libros propios con datos derivados para la estantería. Respeta RLS (security invoker).';

revoke execute on function public.listar_bitacora() from public, anon;
grant execute on function public.listar_bitacora() to authenticated, service_role;
revoke execute on function public.estado_libro_derivado(uuid) from public, anon;
grant execute on function public.estado_libro_derivado(uuid) to authenticated, service_role;

-- ───────────────────────────── 6. portadas ─────────────────────────────
-- Privado: se muestran con URLs firmadas. Cada archivo vive en `<user_id>/<libro_id>.webp`.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', false, 204800, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy portadas_select on storage.objects for select to authenticated
  using (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy portadas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy portadas_update on storage.objects for update to authenticated
  using (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy portadas_delete on storage.objects for delete to authenticated
  using (bucket_id = 'portadas' and (storage.foldername(name))[1] = (select auth.uid())::text);
