-- Seed local (lo ejecuta `supabase db reset`; `supabase db push` NO lo aplica en la nube).
--
-- La taxonomía de categorías del sistema es una migración (20261211130000_taxonomia.sql).
-- Acá queda solo lo exclusivo del stack local: el PIN de DESARROLLO 123456. En la nube se define con
-- `node scripts/set-pin.mjs` usando SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del proyecto.
-- La colección base de citas vive en supabase/seed/citas_base.json y la carga scripts/seed-base.mjs.

-- PIN de DESARROLLO (solo local): 123456. Hash PBKDF2-SHA256, 210000 iteraciones.
insert into public.credencial_pin (id, hash)
values (true, 'pbkdf2$210000$OARy5a3LuEGzUKaZmJvshA==$RxZcE253CDC9+W6ZfhuJIc82YOhbE9vU3K849abFU7U=')
on conflict (id) do update set hash = excluded.hash;
