-- Fase 1 · Búsqueda de citas (docs/03_Funcionalidades.md §2.5).
-- Busca sin distinguir tildes ni mayúsculas en el texto y la nota de la cita, y en el título y autor
-- del libro, la saga y el personaje. Filtros como chips; paginada; respeta RLS (security invoker).

-- ───────────────────────────── normalización inmutable ─────────────────────────────
-- unaccent() es STABLE (depende del search_path y del diccionario), así que no sirve para columnas
-- generadas ni índices. Este wrapper fija el diccionario y se declara IMMUTABLE (patrón habitual).
create or replace function public.normalizar_busqueda(p_texto text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, p_texto));
$$;
comment on function public.normalizar_busqueda(text) is
  'Minúsculas y sin tildes (unaccent con diccionario fijo). IMMUTABLE para columnas generadas e índices.';

-- ───────────────────────────── columna busqueda ─────────────────────────────
-- Antes: to_tsvector('simple', texto). Ahora sin tildes y con la nota personal.
drop index if exists public.citas_busqueda;
alter table public.citas drop column busqueda;
alter table public.citas add column busqueda tsvector generated always as (
  to_tsvector('simple'::regconfig,
    public.normalizar_busqueda(texto || ' ' || coalesce(nota_personal, '')))
) stored;
create index citas_busqueda on public.citas using gin (busqueda);

-- Mismo criterio para los metadatos (pocas filas; índices GIN por si crecen).
create index libros_busqueda on public.libros using gin (
  to_tsvector('simple'::regconfig, public.normalizar_busqueda(titulo || ' ' || coalesce(autor, '')))
);
create index personajes_busqueda on public.personajes using gin (
  to_tsvector('simple'::regconfig, public.normalizar_busqueda(nombre))
);
create index sagas_busqueda on public.sagas using gin (
  to_tsvector('simple'::regconfig, public.normalizar_busqueda(nombre || ' ' || coalesce(autor, '')))
);

-- ───────────────────────────── consulta → tsquery ─────────────────────────────
-- "Corazón  roto!" → 'corazon':* & 'roto':*  (prefijos, todas las palabras). null si no queda nada.
create or replace function public.tsquery_busqueda(p_q text)
returns tsquery
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case when count(*) = 0 then null
    else to_tsquery('simple'::regconfig, string_agg(quote_literal(w) || ':*', ' & '))
  end
  from regexp_split_to_table(
    btrim(regexp_replace(public.normalizar_busqueda(coalesce(p_q, '')), '[^a-z0-9]+', ' ', 'g')),
    ' '
  ) as w
  where w <> '';
$$;

-- ───────────────────────────── buscar_citas ─────────────────────────────
create or replace function public.buscar_citas(
  p_q               text    default null,
  p_categorias      uuid[]  default null,
  p_libro           uuid    default null,
  p_saga            uuid    default null,
  p_personaje       uuid    default null,
  p_origen          text    default 'usuario',
  p_solo_favoritas  boolean default false,
  p_pendientes      boolean default false,
  p_limite          integer default 30,
  p_offset          integer default 0
)
returns table (
  id                    uuid,
  texto                 text,
  pagina                text,
  idioma                text,
  origen                text,
  favorita              boolean,
  excluir_de_cartas     boolean,
  pendiente_etiquetado  boolean,
  nota_personal         text,
  created_at            timestamptz,
  libro_id              uuid,
  libro_titulo          text,
  libro_autor           text,
  saga_id               uuid,
  saga_nombre           text,
  personaje_id          uuid,
  personaje_nombre      text,
  categorias            jsonb,
  total                 bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_tsq     tsquery := public.tsquery_busqueda(p_q);
  v_limite  integer := least(greatest(coalesce(p_limite, 30), 1), 100);
  v_offset  integer := greatest(coalesce(p_offset, 0), 0);
  v_origen  text    := coalesce(p_origen, 'usuario');
begin
  if v_origen not in ('usuario', 'base', 'todas') then
    raise exception 'p_origen inválido: usar usuario, base o todas' using errcode = '22023';
  end if;

  return query
  with filtradas as (
    select
      c.id, c.texto, c.pagina, c.idioma, c.origen, c.favorita, c.excluir_de_cartas,
      c.pendiente_etiquetado, c.nota_personal, c.created_at, c.libro_id, c.personaje_id,
      l.titulo as libro_titulo, l.autor as libro_autor, l.saga_id,
      s.nombre as saga_nombre, p.nombre as personaje_nombre,
      case when v_tsq is null then 0::real
        else ts_rank(c.busqueda, v_tsq)
          -- Coincidir en libro/saga/personaje suma, pero menos que en el texto.
          + case when to_tsvector('simple'::regconfig,
                   public.normalizar_busqueda(l.titulo || ' ' || coalesce(l.autor, ''))) @@ v_tsq
                 then 0.05 else 0 end
          + case when to_tsvector('simple'::regconfig, public.normalizar_busqueda(p.nombre)) @@ v_tsq
                 then 0.05 else 0 end
      end as rango
    from public.citas c
    left join public.libros l on l.id = c.libro_id
    left join public.sagas s on s.id = l.saga_id and s.deleted_at is null
    left join public.personajes p on p.id = c.personaje_id and p.deleted_at is null
    where c.deleted_at is null
      and (v_origen = 'todas' or c.origen = v_origen)
      and (not coalesce(p_solo_favoritas, false) or c.favorita)
      and (not coalesce(p_pendientes, false) or c.pendiente_etiquetado)
      and (p_libro is null or c.libro_id = p_libro)
      and (p_saga is null or l.saga_id = p_saga)
      and (p_personaje is null or c.personaje_id = p_personaje)
      and (p_categorias is null or cardinality(p_categorias) = 0 or exists (
        select 1 from public.cita_categorias cc
        where cc.cita_id = c.id and cc.deleted_at is null and cc.categoria_id = any (p_categorias)
      ))
      -- Todas las palabras tienen que aparecer, sea en la cita o en sus metadatos.
      and (v_tsq is null or (
        c.busqueda
        || to_tsvector('simple'::regconfig, public.normalizar_busqueda(
             coalesce(l.titulo, '') || ' ' || coalesce(l.autor, '') || ' ' ||
             coalesce(s.nombre, '') || ' ' || coalesce(p.nombre, '')))
      ) @@ v_tsq)
  ),
  pag as (
    select f.*, count(*) over () as total
    from filtradas f
    order by f.rango desc, f.created_at desc, f.id
    limit v_limite offset v_offset
  )
  select
    pg.id, pg.texto, pg.pagina, pg.idioma, pg.origen, pg.favorita, pg.excluir_de_cartas,
    pg.pendiente_etiquetado, pg.nota_personal, pg.created_at,
    pg.libro_id, pg.libro_titulo, pg.libro_autor, pg.saga_id, pg.saga_nombre,
    pg.personaje_id, pg.personaje_nombre,
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', cat.id, 'clave', cat.clave, 'nombre', cat.nombre,
               'grupo', cat.grupo, 'origen', cc.origen)
             order by cat.grupo, cat.nombre)
      from public.cita_categorias cc
      join public.categorias cat on cat.id = cc.categoria_id and cat.deleted_at is null
      where cc.cita_id = pg.id and cc.deleted_at is null
    ), '[]'::jsonb) as categorias,
    pg.total
  from pag pg
  order by pg.rango desc, pg.created_at desc, pg.id;
end;
$$;

comment on function public.buscar_citas is
  'Búsqueda del cajón de citas: sin tildes/mayúsculas, filtros (categorías en OR), paginada. Respeta RLS.';

revoke execute on function public.buscar_citas(text, uuid[], uuid, uuid, uuid, text, boolean, boolean, integer, integer)
  from public, anon;
grant execute on function public.buscar_citas(text, uuid[], uuid, uuid, uuid, text, boolean, boolean, integer, integer)
  to authenticated, service_role;
revoke execute on function public.tsquery_busqueda(text) from public, anon;
grant execute on function public.tsquery_busqueda(text) to authenticated, service_role;
