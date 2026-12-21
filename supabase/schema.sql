-- =========================================================
-- Reparto de alimentos · Iglesia
-- Esquema completo (ejecutar una vez en Supabase > SQL Editor)
-- =========================================================

-- ---------- Voluntarios (administradores) ----------
create table if not exists public.ig_voluntarios (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null,
  email      text,
  aprobado   boolean not null default false,
  es_admin   boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Familias ----------
create or replace function public.ig_nuevo_codigo() returns text
language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random()*32)::int, 1), '')
  from generate_series(1, 6);
$$;

create table if not exists public.ig_familias (
  id            bigint generated always as identity primary key,
  nombre        text not null,
  adultos       int  not null default 1 check (adultos >= 0),
  ninos         int  not null default 0 check (ninos >= 0),
  responsable   text,                      -- voluntario de contacto
  telefono      text,
  a_domicilio   boolean not null default false,
  direccion     text,
  activa        boolean not null default true,
  codigo        text not null unique default public.ig_nuevo_codigo(),
  notas         text,
  created_at    timestamptz not null default now()
);

-- ---------- Asistencia de cada viernes ----------
create table if not exists public.ig_asistencias (
  id           bigint generated always as identity primary key,
  familia_id   bigint not null references public.ig_familias(id) on delete cascade,
  fecha        date   not null,
  viene        boolean,                    -- null = sin confirmar
  recogido     boolean not null default false,
  recogido_at  timestamptz,
  marcado_por  text,
  confirmado_por_familia boolean not null default false,
  unique (familia_id, fecha)
);

-- ---------- Comida que llega cada viernes ----------
create table if not exists public.ig_productos (
  id          bigint generated always as identity primary key,
  fecha       date not null,
  nombre      text not null,
  cantidad    numeric not null check (cantidad >= 0),
  unidad      text not null default 'uds',
  para_ninos  boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- Seguridad ----------
create or replace function public.ig_es_voluntario() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ig_voluntarios where user_id = auth.uid() and aprobado);
$$;

create or replace function public.ig_es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ig_voluntarios where user_id = auth.uid() and aprobado and es_admin);
$$;

alter table public.ig_voluntarios enable row level security;
alter table public.ig_familias    enable row level security;
alter table public.ig_asistencias enable row level security;
alter table public.ig_productos   enable row level security;

drop policy if exists ig_vol_select on public.ig_voluntarios;
drop policy if exists ig_vol_insert on public.ig_voluntarios;
drop policy if exists ig_vol_update on public.ig_voluntarios;
drop policy if exists ig_vol_delete on public.ig_voluntarios;
create policy ig_vol_select on public.ig_voluntarios for select to authenticated
  using (user_id = auth.uid() or public.ig_es_voluntario());
create policy ig_vol_insert on public.ig_voluntarios for insert to authenticated
  with check (user_id = auth.uid() and aprobado = false and es_admin = false);
create policy ig_vol_update on public.ig_voluntarios for update to authenticated
  using (public.ig_es_admin()) with check (public.ig_es_admin());
create policy ig_vol_delete on public.ig_voluntarios for delete to authenticated
  using (public.ig_es_admin());

drop policy if exists ig_fam_all on public.ig_familias;
create policy ig_fam_all on public.ig_familias for all to authenticated
  using (public.ig_es_voluntario()) with check (public.ig_es_voluntario());

drop policy if exists ig_asi_all on public.ig_asistencias;
create policy ig_asi_all on public.ig_asistencias for all to authenticated
  using (public.ig_es_voluntario()) with check (public.ig_es_voluntario());

drop policy if exists ig_pro_all on public.ig_productos;
create policy ig_pro_all on public.ig_productos for all to authenticated
  using (public.ig_es_voluntario()) with check (public.ig_es_voluntario());

-- ---------- Portal de familias (sin cuenta, con código) ----------
create or replace function public.ig_proximo_viernes() returns date
language sql stable as $$
  select d + ((5 - extract(isodow from d)::int + 7) % 7)
  from (select (now() at time zone 'Europe/Madrid')::date as d) t;
$$;

create or replace function public.ig_portal_familia(p_codigo text) returns json
language plpgsql stable security definer set search_path = public as $$
declare f ig_familias; a ig_asistencias; v date := ig_proximo_viernes();
begin
  select * into f from ig_familias where codigo = upper(trim(p_codigo)) and activa;
  if not found then return null; end if;
  select * into a from ig_asistencias where familia_id = f.id and fecha = v;
  return json_build_object(
    'nombre', f.nombre, 'adultos', f.adultos, 'ninos', f.ninos,
    'responsable', f.responsable, 'a_domicilio', f.a_domicilio,
    'viernes', v, 'viene', a.viene, 'recogido', coalesce(a.recogido, false));
end $$;

create or replace function public.ig_portal_confirmar(p_codigo text, p_viene boolean) returns json
language plpgsql volatile security definer set search_path = public as $$
declare f ig_familias; v date := ig_proximo_viernes();
begin
  select * into f from ig_familias where codigo = upper(trim(p_codigo)) and activa;
  if not found then raise exception 'Código no válido'; end if;
  insert into ig_asistencias (familia_id, fecha, viene, confirmado_por_familia)
  values (f.id, v, p_viene, true)
  on conflict (familia_id, fecha)
  do update set viene = excluded.viene, confirmado_por_familia = true
  where ig_asistencias.recogido = false;
  return public.ig_portal_familia(p_codigo);
end $$;

revoke all on function public.ig_portal_familia(text)            from public;
revoke all on function public.ig_portal_confirmar(text, boolean) from public;
grant execute on function public.ig_portal_familia(text)            to anon, authenticated;
grant execute on function public.ig_portal_confirmar(text, boolean) to anon, authenticated;

grant select, insert, update, delete on public.ig_familias, public.ig_asistencias, public.ig_productos, public.ig_voluntarios to authenticated;

-- ---------- Alta de voluntario (el primero que se registra queda como admin) ----------
create or replace function public.ig_registrarme(p_nombre text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare primero boolean;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select not exists (select 1 from ig_voluntarios) into primero;
  insert into ig_voluntarios (user_id, nombre, email, aprobado, es_admin)
  values (auth.uid(), trim(p_nombre), auth.jwt()->>'email', primero, primero)
  on conflict (user_id) do update set nombre = excluded.nombre;
  return (select row_to_json(v) from ig_voluntarios v where user_id = auth.uid());
end $$;
revoke all on function public.ig_registrarme(text) from public, anon;
grant execute on function public.ig_registrarme(text) to authenticated;

-- ---------- Tiempo real (varios voluntarios marcando a la vez el viernes) ----------
do $$ begin
  alter publication supabase_realtime add table public.ig_asistencias;
exception when others then null; end $$;

revoke all on public.ig_familias, public.ig_asistencias, public.ig_productos, public.ig_voluntarios from anon;

-- ---------- Endurecimiento ----------
alter function public.ig_proximo_viernes() set search_path = public;
alter function public.ig_nuevo_codigo() set search_path = public;
revoke execute on function public.ig_es_voluntario() from public, anon;
revoke execute on function public.ig_es_admin() from public, anon;
grant execute on function public.ig_es_voluntario() to authenticated;
grant execute on function public.ig_es_admin() to authenticated;

-- ---------- Notas de las familias (portal) ----------
-- Ver migración iglesia_notas_familia: tabla ig_notas, función ig_portal_nota(codigo, texto)
-- (máx. 10 notas/día por familia) e ig_portal_familia devuelve sus 5 últimas notas.

-- ---------- Avisos push y códigos de invitación ----------
-- Migraciones: iglesia_avisos_push (ig_push, ig_envios, ig_config privada, ig_portal_push_alta/baja,
-- ig_sistema_avisos, ig_avisos_voluntario, ig_registrar_envio), iglesia_cron_jueves (pg_cron, ahora miércoles 12:00 Madrid
-- -> Edge Function ig-avisos) e iglesia_invitaciones_voluntarios (ig_invitaciones, ig_crear_invitacion,
-- ig_registrarme(nombre, codigo)). Las claves VAPID privadas y el secreto del cron viven solo en ig_config.
-- ig__destinos (aviso automático y «Enviar aviso ahora») excluye a las familias con a_domicilio = true.

-- ---------- Calendario del equipo ----------
-- Ver supabase/calendario.sql (migración iglesia_calendario_equipo) y supabase/functions/ig-calendario.
-- Cambio de día u hora en portal y notificaciones: supabase/migrations/20261221_cambio_de_reparto.sql y supabase/functions/ig-avisos.
