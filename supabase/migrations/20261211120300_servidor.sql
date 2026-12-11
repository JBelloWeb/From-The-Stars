-- Fase 0 · Tablas solo de servidor: uso_ia, credencial_pin y login_intentos.
-- RLS habilitado SIN policies y sin grants para anon/authenticated: solo service_role
-- (Edge Functions) las lee o escribe.

-- ───────────────────────────── uso_ia ─────────────────────────────
create table public.uso_ia (
  mes             text primary key check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  tokens_entrada  bigint not null default 0 check (tokens_entrada >= 0),
  tokens_salida   bigint not null default 0 check (tokens_salida >= 0),
  costo_usd       numeric(12,6) not null default 0 check (costo_usd >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.uso_ia is 'Gasto de IA por mes (AAAA-MM). Tope de la app: US$5/mes.';

create trigger uso_ia_updated_at before update on public.uso_ia
  for each row execute function public.set_updated_at();

-- Suma atómica del usage de una llamada. Devuelve el costo acumulado del mes.
create or replace function public.sumar_uso_ia(
  p_mes text, p_tokens_entrada bigint, p_tokens_salida bigint, p_costo_usd numeric
) returns numeric
language sql
set search_path = ''
as $$
  insert into public.uso_ia as u (mes, tokens_entrada, tokens_salida, costo_usd)
  values (p_mes, p_tokens_entrada, p_tokens_salida, p_costo_usd)
  on conflict (mes) do update set
    tokens_entrada = u.tokens_entrada + excluded.tokens_entrada,
    tokens_salida  = u.tokens_salida + excluded.tokens_salida,
    costo_usd      = u.costo_usd + excluded.costo_usd
  returning u.costo_usd;
$$;

-- ───────────────────────────── credencial_pin ─────────────────────────────
-- Fila única con el hash del PIN: pbkdf2$<iteraciones>$<salt_b64>$<hash_b64> (PBKDF2-SHA256).
create table public.credencial_pin (
  id              boolean primary key default true check (id),
  hash            text not null check (hash ~ '^pbkdf2\$[0-9]+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$'),
  actualizado_at  timestamptz not null default now()
);
comment on table public.credencial_pin is 'Hash del PIN de acceso (fila única). Nunca sale del servidor.';

create or replace function public.credencial_pin_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_at := now();
  return new;
end;
$$;

create trigger credencial_pin_touch before update on public.credencial_pin
  for each row execute function public.credencial_pin_touch();

-- ───────────────────────────── login_intentos ─────────────────────────────
-- Fila única. 5 fallos → bloqueo 15 min; los siguientes 5 → 1 h; después → 24 h.
-- El nivel de bloqueo vuelve a 0 con un PIN correcto o tras 24 h sin fallos.
create table public.login_intentos (
  id               boolean primary key default true check (id),
  fallos           integer not null default 0 check (fallos >= 0),
  nivel_bloqueo    integer not null default 0 check (nivel_bloqueo >= 0),
  bloqueado_hasta  timestamptz,
  ultimo_fallo_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.login_intentos is 'Contador de fallos del PIN para el rate limit de la función entrar.';

create trigger login_intentos_updated_at before update on public.login_intentos
  for each row execute function public.set_updated_at();

insert into public.login_intentos (id) values (true);

-- Devuelve hasta cuándo está bloqueado el login (null si no lo está).
create or replace function public.login_bloqueado_hasta()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when bloqueado_hasta > now() then bloqueado_hasta end
  from public.login_intentos where id;
$$;

-- Registra un fallo de forma atómica. Si llega a 5, bloquea y reinicia el contador.
create or replace function public.login_registrar_fallo(
  out intentos_restantes integer,
  out bloqueado_hasta timestamptz
)
language plpgsql
set search_path = ''
as $$
declare
  max_fallos constant integer := 5;
  v public.login_intentos;
begin
  insert into public.login_intentos (id) values (true) on conflict (id) do nothing;
  select * into v from public.login_intentos where id for update;

  -- Si ya está bloqueado, no suma: solo informa.
  if v.bloqueado_hasta > now() then
    intentos_restantes := 0;
    bloqueado_hasta := v.bloqueado_hasta;
    return;
  end if;

  -- 24 h sin fallos: se olvida la escalada.
  if v.ultimo_fallo_at is null or v.ultimo_fallo_at < now() - interval '24 hours' then
    v.nivel_bloqueo := 0;
    v.fallos := 0;
  end if;

  v.fallos := v.fallos + 1;
  v.ultimo_fallo_at := now();

  if v.fallos >= max_fallos then
    v.bloqueado_hasta := now() + case v.nivel_bloqueo
      when 0 then interval '15 minutes'
      when 1 then interval '1 hour'
      else interval '24 hours'
    end;
    v.nivel_bloqueo := v.nivel_bloqueo + 1;
    v.fallos := 0;
    intentos_restantes := 0;
    bloqueado_hasta := v.bloqueado_hasta;
  else
    intentos_restantes := max_fallos - v.fallos;
    bloqueado_hasta := null;
  end if;

  update public.login_intentos set
    fallos = v.fallos,
    nivel_bloqueo = v.nivel_bloqueo,
    bloqueado_hasta = v.bloqueado_hasta,
    ultimo_fallo_at = v.ultimo_fallo_at
  where id;
end;
$$;

-- PIN correcto: reinicia contador y escalada.
create or replace function public.login_registrar_exito()
returns void
language sql
set search_path = ''
as $$
  update public.login_intentos
  set fallos = 0, nivel_bloqueo = 0, bloqueado_hasta = null, ultimo_fallo_at = null
  where id;
$$;

-- ───────────────────────────── RLS y permisos ─────────────────────────────
alter table public.uso_ia enable row level security;
alter table public.credencial_pin enable row level security;
alter table public.login_intentos enable row level security;

revoke all on public.uso_ia, public.credencial_pin, public.login_intentos from anon, authenticated;

revoke execute on function public.sumar_uso_ia(text, bigint, bigint, numeric) from public, anon, authenticated;
revoke execute on function public.login_bloqueado_hasta() from public, anon, authenticated;
revoke execute on function public.login_registrar_fallo() from public, anon, authenticated;
revoke execute on function public.login_registrar_exito() from public, anon, authenticated;
grant execute on function public.sumar_uso_ia(text, bigint, bigint, numeric) to service_role;
grant execute on function public.login_bloqueado_hasta() to service_role;
grant execute on function public.login_registrar_fallo() to service_role;
grant execute on function public.login_registrar_exito() to service_role;
