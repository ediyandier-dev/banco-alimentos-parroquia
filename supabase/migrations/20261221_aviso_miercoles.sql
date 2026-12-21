-- El aviso automático pasa a ser uno por semana: los miércoles a las 12:00 de Madrid (antes, lunes a viernes a las 10:00).
create or replace function public.ig_sistema_avisos(p_secreto text) returns json
language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if p_secreto is null or p_secreto <> (select valor from ig_config where clave = 'cron_secreto') then
    raise exception 'No autorizado';
  end if;
  -- Solo los miércoles de 12:00 a 12:59 (hora de Madrid) y una vez al día
  if extract(isodow from now() at time zone 'Europe/Madrid') <> 3
     or extract(hour from now() at time zone 'Europe/Madrid') <> 12
     or exists (select 1 from ig_envios where modo = 'jueves'
                and (created_at at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date) then
    return json_build_object('subs', '[]'::json, 'fuera_de_hora', true);
  end if;
  return ig__destinos(false);
end $function$;

-- 10 y 11 UTC cubren las 12:00 de Madrid en verano y en invierno. El nombre del trabajo es histórico.
select cron.schedule('ig-aviso-jueves', '*/15 10,11 * * 3', 'select public.ig_lanzar_aviso_jueves()');
