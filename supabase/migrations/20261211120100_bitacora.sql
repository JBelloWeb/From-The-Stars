-- Fase 0 · Bitácora: sagas, libros, personajes y lecturas.
-- Convenciones: id uuid (lo puede generar el cliente para el modo offline), user_id = auth.uid(),
-- created_at / updated_at (trigger) y deleted_at (borrado lógico para la sincronización).
-- Las filas de la colección base tienen origen = 'base' y user_id null: legibles, no editables.

-- ───────────────────────────── sagas ─────────────────────────────
create table public.sagas (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid default auth.uid() references auth.users (id) on delete cascade,
  origen        text not null default 'usuario' check (origen in ('base', 'usuario')),
  nombre        text not null check (char_length(btrim(nombre)) between 1 and 300),
  autor         text check (char_length(autor) <= 200),
  total_libros  integer check (total_libros > 0),
  notas         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  constraint sagas_origen_usuario check (
    (origen = 'base' and user_id is null) or (origen = 'usuario' and user_id is not null)
  )
);
comment on table public.sagas is 'Sagas o series. El estado (sin_empezar/en_curso/completa) se deriva de sus libros.';

create unique index sagas_nombre_unico on public.sagas (user_id, lower(nombre)) where deleted_at is null;
create index sagas_user_updated on public.sagas (user_id, updated_at);

-- ───────────────────────────── libros ─────────────────────────────
create table public.libros (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid default auth.uid() references auth.users (id) on delete cascade,
  origen             text not null default 'usuario' check (origen in ('base', 'usuario')),
  titulo             text not null check (char_length(btrim(titulo)) between 1 and 300),
  autor              text check (char_length(autor) <= 200),
  saga_id            uuid references public.sagas (id) on delete set null,
  orden_en_saga      numeric(4,1) check (orden_en_saga > 0),
  anio               smallint check (anio between -3000 and 3000),
  portada_url        text check (char_length(portada_url) <= 2000),
  idioma             text not null default 'es' check (idioma ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  estado             text not null default 'por_leer'
                     check (estado in ('por_leer', 'leyendo', 'terminado', 'abandonado')),
  -- Una sola puntuación por libro: 1,0 a 5,0 en pasos de 0,5. Las lecturas no se puntúan.
  puntuacion         numeric(2,1) check (puntuacion between 1 and 5 and (puntuacion * 2) = trunc(puntuacion * 2)),
  reflexion_general  text,
  formato            text check (formato in ('papel', 'ebook', 'audio')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint libros_origen_usuario check (
    (origen = 'base' and user_id is null) or (origen = 'usuario' and user_id is not null)
  )
);
comment on column public.libros.puntuacion is 'Única puntuación del libro (1–5, pasos de 0,5).';
comment on column public.libros.estado is 'Derivado de las lecturas en el cliente, corregible a mano.';

create index libros_saga on public.libros (saga_id);
create index libros_user_updated on public.libros (user_id, updated_at);

-- ───────────────────────────── personajes ─────────────────────────────
create table public.personajes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid default auth.uid() references auth.users (id) on delete cascade,
  origen      text not null default 'usuario' check (origen in ('base', 'usuario')),
  nombre      text not null check (char_length(btrim(nombre)) between 1 and 200),
  -- Un personaje pertenece a un libro o cruza toda una saga (al menos uno de los dos).
  libro_id    uuid references public.libros (id) on delete cascade,
  saga_id     uuid references public.sagas (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  constraint personajes_libro_o_saga check (libro_id is not null or saga_id is not null),
  constraint personajes_origen_usuario check (
    (origen = 'base' and user_id is null) or (origen = 'usuario' and user_id is not null)
  )
);

create unique index personajes_nombre_unico on public.personajes
  (lower(nombre), coalesce(saga_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(libro_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where deleted_at is null;
create index personajes_libro on public.personajes (libro_id);
create index personajes_saga on public.personajes (saga_id);
create index personajes_user_updated on public.personajes (user_id, updated_at);

-- ───────────────────────────── lecturas ─────────────────────────────
create table public.lecturas (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  libro_id      uuid not null references public.libros (id) on delete cascade,
  numero        integer not null default 0 check (numero > 0), -- 0 = asignar automáticamente
  fecha_inicio  date,
  fecha_fin     date,
  -- Precisión de las fechas para lecturas viejas: día, mes o solo año.
  precision_fecha text not null default 'dia' check (precision_fecha in ('dia', 'mes', 'anio')),
  estado        text not null default 'en_curso' check (estado in ('en_curso', 'terminada', 'abandonada')),
  reflexion     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  constraint lecturas_fechas check (fecha_fin is null or fecha_inicio is null or fecha_fin >= fecha_inicio)
);
comment on table public.lecturas is 'Cada vez que se lee un libro. Sin puntuación: la puntuación es del libro.';

create unique index lecturas_numero_unico on public.lecturas (libro_id, numero);
-- Solo una lectura en curso por libro.
create unique index lecturas_una_en_curso on public.lecturas (libro_id)
  where estado = 'en_curso' and deleted_at is null;
create index lecturas_user_updated on public.lecturas (user_id, updated_at);

-- Número automático (1, 2, 3…) si el cliente no lo manda.
create or replace function public.lecturas_asignar_numero()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.numero is null or new.numero = 0 then
    select coalesce(max(l.numero), 0) + 1 into new.numero
    from public.lecturas l
    where l.libro_id = new.libro_id;
  end if;
  return new;
end;
$$;

create trigger lecturas_asignar_numero before insert on public.lecturas
  for each row execute function public.lecturas_asignar_numero();

-- ───────────────────────────── triggers updated_at ─────────────────────────────
create trigger sagas_updated_at before update on public.sagas
  for each row execute function public.set_updated_at();
create trigger libros_updated_at before update on public.libros
  for each row execute function public.set_updated_at();
create trigger personajes_updated_at before update on public.personajes
  for each row execute function public.set_updated_at();
create trigger lecturas_updated_at before update on public.lecturas
  for each row execute function public.set_updated_at();

-- ───────────────────────────── RLS ─────────────────────────────
alter table public.sagas enable row level security;
alter table public.libros enable row level security;
alter table public.personajes enable row level security;
alter table public.lecturas enable row level security;

-- sagas / libros / personajes: lectura de lo propio y de la base; escritura solo de lo propio.
create policy sagas_select on public.sagas for select to authenticated
  using (user_id = (select auth.uid()) or origen = 'base');
create policy sagas_insert on public.sagas for insert to authenticated
  with check (user_id = (select auth.uid()) and origen = 'usuario');
create policy sagas_update on public.sagas for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and origen = 'usuario');
create policy sagas_delete on public.sagas for delete to authenticated
  using (user_id = (select auth.uid()));

create policy libros_select on public.libros for select to authenticated
  using (user_id = (select auth.uid()) or origen = 'base');
create policy libros_insert on public.libros for insert to authenticated
  with check (user_id = (select auth.uid()) and origen = 'usuario');
create policy libros_update on public.libros for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and origen = 'usuario');
create policy libros_delete on public.libros for delete to authenticated
  using (user_id = (select auth.uid()));

create policy personajes_select on public.personajes for select to authenticated
  using (user_id = (select auth.uid()) or origen = 'base');
create policy personajes_insert on public.personajes for insert to authenticated
  with check (user_id = (select auth.uid()) and origen = 'usuario');
create policy personajes_update on public.personajes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and origen = 'usuario');
create policy personajes_delete on public.personajes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy lecturas_select on public.lecturas for select to authenticated
  using (user_id = (select auth.uid()));
create policy lecturas_insert on public.lecturas for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy lecturas_update on public.lecturas for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lecturas_delete on public.lecturas for delete to authenticated
  using (user_id = (select auth.uid()));

-- anon no tiene nada que hacer en estas tablas.
revoke all on public.sagas, public.libros, public.personajes, public.lecturas from anon;
