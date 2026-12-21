// Banco de alimentos · Avisos push a las familias
//  - Automática (pg_cron, lunes a viernes 10:00 Madrid): body { secreto }  -> «¿Vienes este viernes?» + Palabra de Dios
//  - Manual desde el panel: Authorization: Bearer <sesión del voluntario>, body { todas?, familia? }
//  - Aviso libre del equipo (cambios de horario, etc.): body { anuncio: id } -> a todas las familias con avisos
// Si el equipo ha movido el reparto de la semana, la pregunta lleva el día y la hora nuevos.
// El turno de recogida NO se envía a las familias (solo lo ven voluntarios).
import webpush from "npm:web-push@3.6.7";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_ANON_KEY") || "sb_publishable_vRDS7VFn_SgGcrERgLNYvQ_nz9pbkPD";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

async function rpc(fn: string, args: unknown, jwt?: string) {
  const h: Record<string, string> = { apikey: KEY, "Content-Type": "application/json" };
  if (jwt) h.Authorization = "Bearer " + jwt;
  else if (KEY.startsWith("eyJ")) h.Authorization = "Bearer " + KEY;
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: h, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(fn + " " + r.status + " " + (await r.text()));
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

type Dest = { endpoint: string; sub: webpush.PushSubscription; domicilio: boolean; nombre: string };
type Reparto = { dia: string; hora: string | null; cambiado: boolean };
const corto = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).replace(/[\s,;:]+\S*$/, "") + "…" : t);
const fmt = (f: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", ...o }).format(new Date(f + "T12:00:00Z"));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return out({ error: "método" }, 405);
  let body: { secreto?: string; todas?: boolean; familia?: number; anuncio?: number } = {};
  try { body = await req.json(); } catch { /* vacío */ }
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const manual = !body.secreto;
  const familia = Number(body.familia) > 0 ? Number(body.familia) : null;
  const anuncio = Number(body.anuncio) > 0 ? Number(body.anuncio) : null;
  let d: { pub?: string; priv?: string; subs: Dest[]; fuera_de_hora?: boolean; reparto?: Reparto; versiculo?: { cita: string; texto: string } | null; anuncio?: { titulo: string; texto: string } };
  let por = "automático";
  try {
    if (manual) {
      if (!jwt || jwt === KEY) return out({ error: "No autorizado" }, 401);
      d = anuncio ? await rpc("ig_avisos_anuncio", { p_id: anuncio }, jwt)
        : familia ? await rpc("ig_avisos_familia", { p_familia: familia }, jwt)
        : await rpc("ig_avisos_voluntario", { p_todas: !!body.todas }, jwt);
      try { const u = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); por = u.email || "voluntario"; } catch { por = "voluntario"; }
    } else {
      d = await rpc("ig_sistema_avisos", { p_secreto: String(body.secreto) });
    }
  } catch (e) { console.error(String(e)); return out({ error: "No autorizado" }, 403); }
  if (d.fuera_de_hora) return out({ enviados: 0, motivo: "fuera_de_hora" });
  if (!d.pub || !d.priv) return out({ error: "Faltan claves de envío" }, 500);
  webpush.setVapidDetails("mailto:avisos@banco-alimentos.invalid", d.pub, d.priv);
  const v = d.versiculo;
  const palabra = v ? `\n\n📖 «${corto(v.texto, 140)}» (${v.cita})` : "";
  const c = d.reparto?.cambiado ? d.reparto : null;
  const cuando = c ? `el ${fmt(c.dia, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}${c.hora ? ` a las ${c.hora}` : ""}` : "este viernes";
  const diaSemana = c ? fmt(c.dia, { weekday: "long" }) : "viernes";
  let enviados = 0; const caducados: string[] = []; const fallos: number[] = [];
  await Promise.all((d.subs || []).map(async (s) => {
    let payload;
    if (d.anuncio) {
      payload = { t: `📢 ${d.anuncio.titulo}`, b: corto(d.anuncio.texto, 230), url: "./familia.html", tag: "ig-anuncio-" + anuncio };
    } else {
      const pregunta = s.domicilio
        ? `Hola ${s.nombre}, ¿necesitas que te llevemos la bolsa ${cuando}?`
        : `Hola ${s.nombre}, ¿vienes a recoger tu bolsa ${cuando}?`;
      payload = { t: `Reparto de comida del ${diaSemana} 🛍️`, b: `${pregunta} Toca para responder.${palabra}`, url: "./familia.html", tag: "ig-viernes" };
    }
    try { await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 20 * 3600, urgency: "high" }); enviados++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode || 0; if (c === 404 || c === 410) caducados.push(s.endpoint); else fallos.push(c); }
  }));
  try {
    await rpc("ig_registrar_envio", { p_secreto: body.secreto || "", p_modo: manual ? (anuncio ? "anuncio" : familia ? "familia" : "manual") : "jueves", p_enviados: enviados, p_caducados: caducados, p_por: por }, manual ? jwt : undefined);
  } catch (e) { console.error(String(e)); }
  return out({ enviados, destinatarios: (d.subs || []).length, caducados: caducados.length, fallos });
});
