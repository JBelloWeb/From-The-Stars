-- normalizar_texto quitaba las comillas después de unaccent, que convierte « » en << >>:
-- «Hola» y "Hola" no contaban como duplicadas. Ahora se quitan antes.
create or replace function public.normalizar_texto(p_texto text)
returns text
language sql
stable
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      lower(extensions.unaccent(translate(coalesce(p_texto, ''), '"''“”‘’«»„‹›', ''))),
      '\s+', ' ', 'g'
    )
  );
$$;

-- Recalcula los hashes existentes con la normalización nueva.
update public.citas
set texto_hash = encode(sha256(convert_to(public.normalizar_texto(texto), 'UTF8')), 'hex');
