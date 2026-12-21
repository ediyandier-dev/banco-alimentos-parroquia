// Banco de alimentos · Calendario del equipo en formato iCalendar (Google Calendar, iPhone, Outlook)
//  GET /functions/v1/ig-calendario/<enlace del voluntario>.ics
// Google no puede iniciar sesión, así que la llave es el enlace privado. No lleva datos de familias.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_ANON_KEY") || "sb_publishable_vRDS7VFn_SgGcrERgLNYvQ_nz9pbkPD";
const PANEL = "https://ediyandier-dev.github.io/banco-alimentos-parroquia/";

type Reparto = {
  viernes: string; dia: string; hora: string | null; hora_fin: string | null;
  cambiado: boolean; suspendido: boolean; avisos: { titulo: string; texto: string }[];
};

const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n|\r/g, "\\n");
const dia = (f: string) => f.replace(/-/g, "");
const sumar = (f: string, n: number) => { const d = new Date(f + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// El formato limita cada línea a 75 bytes; las siguientes empiezan por un espacio
function plegar(linea: string) {
  const enc = new TextEncoder();
  let out = "", n = 0;
  for (const c of linea) {
    const b = enc.encode(c).length;
    if (n + b > 75) { out += "\r\n "; n = 1; }
    out += c; n += b;
  }
  return out;
}

function evento(r: Reparto, lugar: string | null, sello: string) {
  const conHora = !!r.hora && !r.suspendido;
  const titulo = r.suspendido ? "❌ No hay reparto de comida"
    : r.cambiado ? "🛍️ Reparto de comida (cambio de horario)" : "🛍️ Reparto de comida";
  const desc = [...r.avisos.map((a) => `📢 ${a.titulo}\n${a.texto}`), `Panel de voluntarios: ${PANEL}`].join("\n\n");
  const f = r.suspendido ? r.viernes : r.dia;
  // El UID no se cambia aunque cambie el nombre de la app: los calendarios duplicarían los repartos
  const l = ["BEGIN:VEVENT", `UID:reparto-${r.viernes}@banco-alimentos-talmid`, `DTSTAMP:${sello}`];
  if (conHora) {
    const hm = (h: string) => h.replace(":", "") + "00";
    l.push(`DTSTART;TZID=Europe/Madrid:${dia(f)}T${hm(r.hora!)}`);
    l.push(r.hora_fin ? `DTEND;TZID=Europe/Madrid:${dia(f)}T${hm(r.hora_fin)}` : "DURATION:PT1H");
  } else {
    l.push(`DTSTART;VALUE=DATE:${dia(f)}`, `DTEND;VALUE=DATE:${dia(sumar(f, 1))}`);
  }
  l.push(`SUMMARY:${esc(titulo)}`, `DESCRIPTION:${esc(desc)}`);
  if (lugar && !r.suspendido) l.push(`LOCATION:${esc(lugar)}`);
  l.push("TRANSP:TRANSPARENT");
  if (!r.suspendido) l.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reparto de comida", `TRIGGER:${conHora ? "-P1D" : "-PT12H"}`, "END:VALARM");
  l.push("END:VEVENT");
  return l;
}

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Método no permitido", { status: 405 });
  const token = new URL(req.url).pathname.match(/\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.ics$/i)?.[1];
  if (!token) return new Response("Enlace no válido", { status: 404 });
  const h: Record<string, string> = { apikey: KEY, "Content-Type": "application/json" };
  if (KEY.startsWith("eyJ")) h.Authorization = "Bearer " + KEY;
  const r = await fetch(`${URL_}/rest/v1/rpc/ig_calendario_feed`, { method: "POST", headers: h, body: JSON.stringify({ p_token: token }) });
  // Con un 503 el calendario conserva lo que ya tenía y lo reintenta más tarde
  if (!r.ok) { console.error(r.status, await r.text()); return new Response("Inténtalo más tarde", { status: 503 }); }
  const d: { lugar: string | null; repartos: Reparto[] } | null = await r.json();
  if (!d) return new Response("Enlace no válido", { status: 404 });
  const sello = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lineas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Centro Cristiano Finestrat Banco de Alimentos//Calendario del equipo//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    'X-WR-CALNAME:Centro Cristiano Finestrat "Banco de Alimentos"', "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    "BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
    "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
    "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
    "END:VTIMEZONE",
    ...d.repartos.flatMap((x) => evento(x, d.lugar, sello)),
    "END:VCALENDAR",
  ];
  return new Response(req.method === "HEAD" ? null : lineas.map(plegar).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="reparto.ics"', "Cache-Control": "private, max-age=300" },
  });
});
