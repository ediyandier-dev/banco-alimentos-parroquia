-- El cambio de día u hora de una semana (cal_* en ig_anuncios) se ve también en el portal y en la notificación diaria.
-- La semana se sigue guardando por su viernes: las respuestas ya dadas no se tocan.
create or replace function public.ig_reparto_semana(p_viernes date) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('dia', coalesce(c.cal_dia, p_viernes), 'hora', to_char(c.cal_hora, 'HH24:MI'),
    'cambiado', c.id is not null, 'suspendido', coalesce(c.cal_suspendido, false),
    'pasado', coalesce(c.cal_dia, p_viernes) < (now() at time zone 'Europe/Madrid')::date)
  from (select 1) u left join lateral (
    select * from ig_anuncios where visible and cal_viernes = p_viernes order by created_at desc limit 1) c on true;
$$;
revoke all on function public.ig_reparto_semana(date) from public, anon, authenticated;

create or replace function public.ig__destinos(p_todas boolean) returns json
language sql stable security definer set search_path = public as $$
  -- Las familias a domicilio no reciben este aviso: la bolsa se les lleva a casa.
  -- Si esa semana no hay reparto, o ya se hizo en otro día, no se pregunta a nadie.
  select json_build_object(
    'pub',  (select valor from ig_config where clave = 'vapid_pub'),
    'priv', (select valor from ig_config where clave = 'vapid_priv'),
    'viernes', ig_proximo_viernes(),
    'reparto', r.j,
    'versiculo', ig_versiculo_hoy(),
    'subs', coalesce((select json_agg(json_build_object('endpoint', p.endpoint, 'sub', p.sub, 'domicilio', f.a_domicilio, 'nombre', split_part(f.nombre, ' ', 1), 'turno', t.turno))
      from ig_push p join ig_familias f on f.id = p.familia_id
      left join ig_asistencias a on a.familia_id = f.id and a.fecha = ig_proximo_viernes()
      left join ig_turnos(ig_proximo_viernes()) t on t.familia_id = f.id
      where f.activa and f.a_domicilio is not true and (p_todas or a.viene is null)
        and not (r.j->>'suspendido')::boolean and not (r.j->>'pasado')::boolean), '[]'::json))
  from (select ig_reparto_semana(ig_proximo_viernes()) as j) r;
$$;

create or replace function public.ig_avisos_familia(p_familia bigint) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not ig_es_voluntario() then raise exception 'No autorizado'; end if;
  return json_build_object(
    'pub',  (select valor from ig_config where clave = 'vapid_pub'),
    'priv', (select valor from ig_config where clave = 'vapid_priv'),
    'viernes', ig_proximo_viernes(),
    'reparto', ig_reparto_semana(ig_proximo_viernes()),
    'versiculo', ig_versiculo_hoy(),
    'subs', coalesce((select json_agg(json_build_object('endpoint', p.endpoint, 'sub', p.sub, 'domicilio', f.a_domicilio, 'nombre', split_part(f.nombre, ' ', 1), 'turno', t.turno))
      from ig_push p join ig_familias f on f.id = p.familia_id
      left join ig_turnos(ig_proximo_viernes()) t on t.familia_id = f.id
      where f.activa and f.id = p_familia), '[]'::json));
end $$;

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
    'viernes', v, 'reparto', ig_reparto_semana(v), 'viene', a.viene, 'recogido', coalesce(a.recogido, false),
    'versiculo', ig_versiculo_hoy(),
    'anuncios', coalesce((select json_agg(json_build_object('titulo', x.titulo, 'texto', x.texto, 'fecha', x.created_at) order by x.created_at desc)
                       from (select * from ig_anuncios where visible and created_at > now() - interval '21 days' order by created_at desc limit 5) x), '[]'::json),
    'notas', coalesce((select json_agg(json_build_object('texto', n.texto, 'fecha', n.created_at, 'leida', n.leida) order by n.created_at desc)
                       from (select * from ig_notas where familia_id = f.id order by created_at desc limit 5) n), '[]'::json));
end $$;
