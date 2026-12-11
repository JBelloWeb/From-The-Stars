-- Fase 0 · Citas: categorías (taxonomía), citas, cita_categorias y respuestas_recientes.

-- ───────────────────────────── categorias ─────────────────────────────
create table public.categorias (
  id           uuid primary key default gen_random_uuid(),
  -- null en las categorías del sistema (taxonomía inicial); auth.uid() en las creadas por el usuario.
  user_id      uuid default auth.uid() references auth.users (id) on delete cascade,
  clave        text not null check (clave ~ '^[a-z0-9_]{2,60}$'),
  nombre       text not null check (char_length(btrim(nombre)) between 1 and 60),
  grupo        text not null check (grupo in (
                 'emociones_dificiles', 'emociones_luminosas', 'vinculos',
                 'movimiento', 'mirada_interior', 'tono', 'propias')),
  descripcion  text check (char_length(descripcion) <= 500),
  color        text check (color ~ '^#[0-9a-fA-F]{6}$'),
  es_sistema   boolean not null default false,
  -- Las del sistema no se borran, pero se pueden ocultar.
  oculta       boolean not null default false,
  -- Categorías vecinas para la relajación de la anti-repetición (claves).
  afines       text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  constraint categorias_sistema_sin_usuario check (
    (es_sistema and user_id is null) or (not es_sistema and user_id is not null)
  )
);
comment on column public.categorias.clave is 'Identificador estable (snake_case, sin tildes) usado por la IA y el diccionario de palabras clave.';

create unique index categorias_clave_unica on public.categorias (clave);
create unique index categorias_nombre_unico on public.categorias (lower(nombre)) where deleted_at is null;
create index categorias_user_updated on public.categorias (user_id, updated_at);

-- ───────────────────────────── citas ─────────────────────────────
create table public.citas (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid default auth.uid() references auth.users (id) on delete cascade,
  texto                 text not null check (char_length(btrim(texto)) between 3 and 2000),
  libro_id              uuid not null references public.libros (id) on delete restrict,
  -- null = narrador (firma "— Desde las Estrellas").
  personaje_id          uuid references public.personajes (id) on delete set null,
  pagina                text check (char_length(pagina) <= 20),
  nota_personal         text check (char_length(nota_personal) <= 2000),
  origen                text not null default 'usuario' check (origen in ('base', 'usuario')),
  favorita              boolean not null default false,
  excluir_de_cartas     boolean not null default false,
  -- Idioma de la carga; nunca se traduce.
  idioma                text not null default 'es' check (idioma ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  pendiente_etiquetado  boolean not null default false,
  -- sha256 hex del texto normalizado; lo calcula el trigger citas_texto_hash.
  texto_hash            text not null default '' ,
  busqueda              tsvector generated always as (to_tsvector('simple'::regconfig, texto)) stored,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  deleted_at            timestamptz,
  constraint citas_origen_usuario check (
    (origen = 'base' and user_id is null) or (origen = 'usuario' and user_id is not null)
  )
);
comment on column public.citas.personaje_id is 'null = reflexión del narrador.';
comment on column public.citas.nota_personal is 'Por qué me gusta. Nunca se usa en las cartas.';

-- Una cita adoptada (copia propia de una base) puede repetir el texto de la base: el único es por origen.
create unique index citas_texto_hash_unico on public.citas (origen, texto_hash);
create index citas_libro on public.citas (libro_id);
create index citas_personaje on public.citas (personaje_id);
create index citas_user_updated on public.citas (user_id, updated_at);
create index citas_busqueda on public.citas using gin (busqueda);
create index citas_candidatas on public.citas (origen) where not excluir_de_cartas and deleted_at is null;

create or replace function public.citas_texto_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.texto_hash := encode(sha256(convert_to(public.normalizar_texto(new.texto), 'UTF8')), 'hex');
  return new;
end;
$$;

create trigger citas_texto_hash before insert or update of texto on public.citas
  for each row execute function public.citas_texto_hash();

-- La colección base es de solo lectura para el usuario: solo puede marcarla favorita u ocultarla.
create or replace function public.citas_base_solo_marcas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.origen = 'base' and current_user in ('authenticated', 'anon') then
    if (new.texto, new.libro_id, new.personaje_id, new.pagina, new.nota_personal, new.origen,
        new.idioma, new.pendiente_etiquetado, new.user_id, new.deleted_at)
       is distinct from
       (old.texto, old.libro_id, old.personaje_id, old.pagina, old.nota_personal, old.origen,
        old.idioma, old.pendiente_etiquetado, old.user_id, old.deleted_at) then
      raise exception 'Las citas de la colección base solo admiten favorita y excluir_de_cartas'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger citas_base_solo_marcas before update on public.citas
  for each row execute function public.citas_base_solo_marcas();

-- Lo mismo para las categorías del sistema: solo se pueden ocultar o cambiar de color.
create or replace function public.categorias_sistema_solo_marcas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.es_sistema and current_user in ('authenticated', 'anon') then
    if (new.clave, new.nombre, new.grupo, new.descripcion, new.es_sistema, new.afines,
        new.user_id, new.deleted_at)
       is distinct from
       (old.clave, old.nombre, old.grupo, old.descripcion, old.es_sistema, old.afines,
        old.user_id, old.deleted_at) then
      raise exception 'Las categorías del sistema solo admiten oculta y color'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger categorias_sistema_solo_marcas before update on public.categorias
  for each row execute function public.categorias_sistema_solo_marcas();

-- ───────────────────────────── cita_categorias ─────────────────────────────
create table public.cita_categorias (
  cita_id       uuid not null references public.citas (id) on delete cascade,
  categoria_id  uuid not null references public.categorias (id) on delete cascade,
  user_id       uuid default auth.uid() references auth.users (id) on delete cascade,
  -- usuario = elegida a mano; ia = asignada en silencio (IA o diccionario de palabras clave).
  origen        text not null default 'usuario' check (origen in ('usuario', 'ia')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  primary key (cita_id, categoria_id)
);
comment on table public.cita_categorias is 'N:M citas ↔ categorías. user_id null = etiquetas de la colección base.';

create index cita_categorias_categoria on public.cita_categorias (categoria_id);
create index cita_categorias_user_updated on public.cita_categorias (user_id, updated_at);

-- ───────────────────────────── respuestas_recientes ─────────────────────────────
-- Solo qué cita salió y cuándo. Nunca el texto de la carta ni las categorías detectadas.
create table public.respuestas_recientes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cita_id        uuid not null references public.citas (id) on delete cascade,
  respondida_at  timestamptz not null default now(),
  origen         text not null check (origen in ('ia', 'respaldo', 'palabras_clave')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index respuestas_recientes_user_fecha on public.respuestas_recientes (user_id, respondida_at desc);
create index respuestas_recientes_cita on public.respuestas_recientes (cita_id);

-- ───────────────────────────── triggers updated_at ─────────────────────────────
create trigger categorias_updated_at before update on public.categorias
  for each row execute function public.set_updated_at();
create trigger citas_updated_at before update on public.citas
  for each row execute function public.set_updated_at();
create trigger cita_categorias_updated_at before update on public.cita_categorias
  for each row execute function public.set_updated_at();
create trigger respuestas_recientes_updated_at before update on public.respuestas_recientes
  for each row execute function public.set_updated_at();

-- ───────────────────────────── RLS ─────────────────────────────
alter table public.categorias enable row level security;
alter table public.citas enable row level security;
alter table public.cita_categorias enable row level security;
alter table public.respuestas_recientes enable row level security;

create policy categorias_select on public.categorias for select to authenticated
  using (user_id = (select auth.uid()) or es_sistema);
create policy categorias_insert on public.categorias for insert to authenticated
  with check (user_id = (select auth.uid()) and not es_sistema);
create policy categorias_update on public.categorias for update to authenticated
  using (user_id = (select auth.uid()) or es_sistema)
  with check (user_id = (select auth.uid()) or es_sistema);
create policy categorias_delete on public.categorias for delete to authenticated
  using (user_id = (select auth.uid()) and not es_sistema);

create policy citas_select on public.citas for select to authenticated
  using (user_id = (select auth.uid()) or origen = 'base');
create policy citas_insert on public.citas for insert to authenticated
  with check (user_id = (select auth.uid()) and origen = 'usuario');
-- Las base se pueden actualizar solo en favorita/excluir_de_cartas (trigger citas_base_solo_marcas).
create policy citas_update on public.citas for update to authenticated
  using (user_id = (select auth.uid()) or origen = 'base')
  with check (user_id = (select auth.uid()) or origen = 'base');
create policy citas_delete on public.citas for delete to authenticated
  using (user_id = (select auth.uid()));

create policy cita_categorias_select on public.cita_categorias for select to authenticated
  using (user_id = (select auth.uid()) or user_id is null);
create policy cita_categorias_insert on public.cita_categorias for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.citas c where c.id = cita_id and c.user_id = (select auth.uid()))
  );
create policy cita_categorias_update on public.cita_categorias for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy cita_categorias_delete on public.cita_categorias for delete to authenticated
  using (user_id = (select auth.uid()));

create policy respuestas_recientes_select on public.respuestas_recientes for select to authenticated
  using (user_id = (select auth.uid()));
create policy respuestas_recientes_insert on public.respuestas_recientes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy respuestas_recientes_delete on public.respuestas_recientes for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.categorias, public.citas, public.cita_categorias, public.respuestas_recientes from anon;
