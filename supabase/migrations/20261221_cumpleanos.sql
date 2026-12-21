-- Próximos cumpleaños: los escribe el equipo en el panel y las familias los ven en «Mi bolsa».
-- Se guarda solo nombre, día y mes (sin año: no se sabe la edad), y se repite solo cada año.
create table if not exists public.ig_cumpleanos (
  id         bigint generated always as identity primary key,
  nombre     text not null check (char_length(btrim(nombre)) between 1 and 40),
  dia        smallint not null,
  mes        smallint not null check (mes between 1 and 12),
  por        text,
  created_at timestamptz not null default now(),
  constraint ig_cumpleanos_fecha check (
    dia between 1 and case when mes = 2 then 29 when mes in (4, 6, 9, 11) then 30 else 31 end)
);

alter table public.ig_cumpleanos enable row level security;
revoke all on public.ig_cumpleanos from public, anon, authenticated;
grant select, insert, update, delete on public.ig_cumpleanos to authenticated;
create policy ig_cumpleanos_vol on public.ig_cumpleanos for all to authenticated
  using (public.ig_es_voluntario()) with check (public.ig_es_voluntario());

-- Próxima vez que cae, contando hoy. El 29 de febrero se celebra el 28 los años no bisiestos.
-- El panel la pide como una columna más: select("*, ig_proximo_cumple").
create or replace function public.ig_proximo_cumple(c public.ig_cumpleanos) returns date
language sql stable set search_path = public as $$
  select min(d) from (select (now() at time zone 'Europe/Madrid')::date as hoy) h,
    generate_series(0, 1) n,
    lateral (select make_date(extract(year from hoy)::int + n, c.mes, 1) as uno) m,
    lateral (select least(uno + (c.dia - 1), (uno + interval '1 month')::date - 1) as d) x
  where d >= hoy;
$$;
revoke all on function public.ig_proximo_cumple(public.ig_cumpleanos) from public, anon;
grant execute on function public.ig_proximo_cumple(public.ig_cumpleanos) to authenticated;

-- El portal recibe los de los próximos 30 días. Igual que antes, solo con un código de familia válido.
create or replace function public.ig_portal_familia(p_codigo text) returns json
language plpgsql stable security definer set search_path = public as $$
declare f ig_familias; a ig_asistencias; v date := ig_proximo_viernes(); hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  select * into f from ig_familias where codigo = upper(trim(p_codigo)) and activa;
  if not found then return null; end if;
  select * into a from ig_asistencias where familia_id = f.id and fecha = v;
  return json_build_object(
    'nombre', f.nombre, 'adultos', f.adultos, 'ninos', f.ninos,
    'responsable', f.responsable, 'a_domicilio', f.a_domicilio,
    'viernes', v, 'reparto', ig_reparto_semana(v), 'viene', a.viene, 'recogido', coalesce(a.recogido, false),
    'versiculo', ig_versiculo_hoy(),
    'cumples', coalesce((select json_agg(json_build_object('nombre', c.nombre, 'fecha', c.prox, 'hoy', c.prox = hoy) order by c.prox, c.nombre, c.id)
                       from (select t.id, t.nombre, ig_proximo_cumple(t) as prox from ig_cumpleanos t) c where c.prox <= hoy + 30), '[]'::json),
    'anuncios', coalesce((select json_agg(json_build_object('titulo', x.titulo, 'texto', x.texto, 'fecha', x.created_at) order by x.created_at desc)
                       from (select * from ig_anuncios where visible and created_at > now() - interval '21 days' order by created_at desc limit 5) x), '[]'::json),
    'notas', coalesce((select json_agg(json_build_object('texto', n.texto, 'fecha', n.created_at, 'leida', n.leida) order by n.created_at desc)
                       from (select * from ig_notas where familia_id = f.id order by created_at desc limit 5) n), '[]'::json));
end $$;
