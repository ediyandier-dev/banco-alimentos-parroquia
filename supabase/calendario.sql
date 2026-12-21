-- Calendario del equipo (Google Calendar / iPhone) al que se suscribe cada voluntario con su enlace privado.
-- Migración: iglesia_calendario_equipo. Nunca incluye nombres ni datos de familias.

-- Hora y lugar habituales del reparto (una sola fila)
create table if not exists public.ig_calendario (
  id int primary key default 1 check (id = 1),
  hora time, hora_fin time, lugar text,
  check (hora_fin is null or (hora is not null and hora_fin > hora))
);
insert into public.ig_calendario (id) values (1) on conflict do nothing;
alter table public.ig_calendario enable row level security;
revoke all on public.ig_calendario from anon, authenticated;
grant select, update on public.ig_calendario to authenticated;
create policy ig_calendario_sel on public.ig_calendario for select to authenticated using (ig_es_voluntario());
create policy ig_calendario_upd on public.ig_calendario for update to authenticated using (ig_es_admin()) with check (ig_es_admin());

-- Enlace privado de cada voluntario. Si se le quita el acceso, su enlace deja de funcionar.
create table if not exists public.ig_calendario_enlaces (
  user_id uuid primary key references public.ig_voluntarios(user_id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.ig_calendario_enlaces enable row level security;
revoke all on public.ig_calendario_enlaces from anon, authenticated;

-- Un aviso puede cambiar el reparto de una semana: otro día, otra hora o sin reparto
alter table public.ig_anuncios
  add column if not exists cal_viernes date check (extract(isodow from cal_viernes) = 5),
  add column if not exists cal_dia date,
  add column if not exists cal_hora time,
  add column if not exists cal_suspendido boolean not null default false;

-- Repartos de las 4 últimas semanas y las 26 siguientes, con cambios y avisos aplicados (uso interno)
create or replace function public.ig_calendario_repartos() returns json
language sql stable security definer set search_path = public as $$
  with hoy as (select (now() at time zone 'Europe/Madrid')::date as d),
  semanas as (
    select (h.d + ((5 - extract(isodow from h.d)::int + 7) % 7) + 7 * n)::date as viernes
    from hoy h, generate_series(-4, 26) n
  ),
  avisos as (
    select a.*, coalesce(a.cal_viernes, x.d + ((5 - extract(isodow from x.d)::int + 7) % 7)) as semana
    from ig_anuncios a, lateral (select (a.created_at at time zone 'Europe/Madrid')::date as d) x
    where a.visible
  )
  select json_build_object('lugar', b.lugar, 'repartos', (
    select json_agg(json_build_object(
      'viernes', s.viernes,
      'dia', coalesce(c.cal_dia, s.viernes),
      'hora', to_char(coalesce(c.cal_hora, b.hora), 'HH24:MI'),
      'hora_fin', case when c.cal_hora is null then to_char(b.hora_fin, 'HH24:MI') end,
      'cambiado', c.id is not null,
      'suspendido', coalesce(c.cal_suspendido, false),
      'avisos', coalesce((select json_agg(json_build_object('titulo', v.titulo, 'texto', v.texto) order by v.created_at)
                          from avisos v where v.semana = s.viernes), '[]'::json)
    ) order by s.viernes)
    from semanas s
    left join lateral (select * from avisos v where v.cal_viernes = s.viernes order by v.created_at desc limit 1) c on true
  )) from ig_calendario b where b.id = 1;
$$;
revoke all on function public.ig_calendario_repartos() from public, anon, authenticated;

-- Lo que lee la Edge Function ig-calendario con el enlace del voluntario
create or replace function public.ig_calendario_feed(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select ig_calendario_repartos()
  where exists (select 1 from ig_calendario_enlaces e join ig_voluntarios v using (user_id) where e.token = p_token and v.aprobado);
$$;
revoke all on function public.ig_calendario_feed(uuid) from public;
grant execute on function public.ig_calendario_feed(uuid) to anon, authenticated;

-- Enlace del voluntario que ha entrado (lo crea la primera vez; p_nuevo anula el anterior)
create or replace function public.ig_mi_calendario(p_nuevo boolean default false) returns json
language plpgsql volatile security definer set search_path = public as $$
declare t uuid;
begin
  if not ig_es_voluntario() then raise exception 'No autorizado'; end if;
  insert into ig_calendario_enlaces (user_id) values (auth.uid())
  on conflict (user_id) do update set token = case when p_nuevo then gen_random_uuid() else ig_calendario_enlaces.token end
  returning token into t;
  return json_build_object('token', t, 'calendario', ig_calendario_repartos());
end $$;
revoke all on function public.ig_mi_calendario(boolean) from public, anon;
grant execute on function public.ig_mi_calendario(boolean) to authenticated;
