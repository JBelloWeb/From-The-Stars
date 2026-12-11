-- Fase 0 · Base común: extensiones y funciones compartidas por todas las tablas.

create extension if not exists unaccent with schema extensions;

-- Mantiene updated_at con la hora del servidor (la sincronización hace pull por updated_at).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Normaliza un texto para detectar duplicados: minúsculas, sin tildes, sin comillas,
-- espacios colapsados. Se usa para citas.texto_hash.
create or replace function public.normalizar_texto(p_texto text)
returns text
language sql
stable
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      translate(lower(extensions.unaccent(coalesce(p_texto, ''))), '"''“”‘’«»„‹›', ''),
      '\s+', ' ', 'g'
    )
  );
$$;
