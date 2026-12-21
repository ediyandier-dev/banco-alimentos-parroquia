-- Fecha y hora en que se responde Sí/No para cada viernes, y quién lo hizo.
-- respondido_por = null cuando responde la propia familia (confirmado_por_familia = true).
-- Las respuestas anteriores a este cambio se quedan sin hora: no se guardaba.
alter table public.ig_asistencias
  add column if not exists respondido_at  timestamptz,
  add column if not exists respondido_por text;

create or replace function public.ig_sella_respuesta() returns trigger
language plpgsql set search_path = public as $$
declare
  es_familia boolean := coalesce(current_setting('ig.portal', true), '') = '1';
  cambia boolean;
begin
  if new.viene is null then
    new.respondido_at := null;
    new.respondido_por := null;
    new.confirmado_por_familia := false;
    return new;
  end if;

  if tg_op = 'INSERT' then
    cambia := true;
  else
    -- Repetir la misma respuesta no mueve la hora; que la familia confirme
    -- lo que había marcado un voluntario, sí.
    cambia := new.viene is distinct from old.viene
              or (es_familia and not old.confirmado_por_familia);
  end if;

  if cambia then
    new.respondido_at := now();
    new.respondido_por := case when es_familia then null else new.marcado_por end;
    new.confirmado_por_familia := es_familia;
  else
    new.respondido_at := old.respondido_at;
    new.respondido_por := old.respondido_por;
    new.confirmado_por_familia := old.confirmado_por_familia;
  end if;
  return new;
end $$;

create or replace trigger ig_asistencias_sella_respuesta
  before insert or update on public.ig_asistencias
  for each row execute function public.ig_sella_respuesta();

create or replace function public.ig_portal_confirmar(p_codigo text, p_viene boolean) returns json
language plpgsql volatile security definer set search_path = public as $$
declare f ig_familias; v date := ig_proximo_viernes();
begin
  select * into f from ig_familias where codigo = upper(trim(p_codigo)) and activa;
  if not found then raise exception 'Código no válido'; end if;
  perform set_config('ig.portal', '1', true);
  insert into ig_asistencias (familia_id, fecha, viene, confirmado_por_familia)
  values (f.id, v, p_viene, true)
  on conflict (familia_id, fecha)
  do update set viene = excluded.viene, confirmado_por_familia = true
  where ig_asistencias.recogido = false;
  perform set_config('ig.portal', '', true);
  return public.ig_portal_familia(p_codigo);
end $$;
