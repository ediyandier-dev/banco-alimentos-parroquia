/* Banco de alimentos · Panel de voluntarios */
const C = window.IG_CONFIG;
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const S = {
  yo: null, tab: "viernes", fecha: viernesBase(),
  familias: [], asis: {}, filtro: "todas", resp: "", q: "",
  incluirPendientes: false, notas: [], push: new Set(), ultimoEnvio: null,
};

/* ---------- Fechas ---------- */
function hoyMadrid() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new Date(p + "T12:00:00");
}
function iso(d) { return d.toISOString().slice(0, 10); }
function viernesBase() { const d = hoyMadrid(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7)); return iso(d); }
function sumarDias(f, n) { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); }
function aViernes(f) { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7)); return iso(d); }
function fechaLarga(f) { return new Date(f + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); }
function fechaCorta(f) { return new Date(f + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short" }); }
// Día real del reparto de la semana elegida. Las respuestas se guardan siempre por su viernes (S.fecha).
function diaReparto() { return S.cambio?.cal_dia || S.fecha; }
function etiquetaFecha(f) {
  const v = viernesBase();
  const c = S.cambio;
  if (c?.cal_suspendido) return "Sin reparto esta semana";
  if (c && diaReparto() !== f) return diaReparto() === iso(hoyMadrid()) ? "Hoy · cambio de día" : `Cambio de día (en vez del ${fechaCorta(f)})`;
  if (f === v) return iso(hoyMadrid()) === v ? "Hoy" : "Próximo viernes";
  return f < v ? "Viernes pasado" : "Viernes futuro";
}

/* ---------- Utilidades ---------- */
function toast(t) {
  const el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status");
  el.innerHTML = (/✓$/.test(t) ? ic("check") : "") + `<span>${esc(t.replace(/\s*✓$/, ""))}</span>`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
}
function falla(error) { if (error) { console.error(error); toast("Error: " + (error.message || error)); return true; } return false; }
function enlacePortal(codigo) { return new URL("familia.html?c=" + codigo, location.href).href; }
function telWa(t) { let n = String(t || "").replace(/\D/g, ""); if (n.length === 9) n = "34" + n; return n; }
function linkWa(f) {
  const txt = `Hola ${f.nombre.split(" ")[0]} 👋. Para el reparto de comida del viernes, confirma aquí si vienes a recoger tu bolsa: ${enlacePortal(f.codigo)}`;
  return `https://wa.me/${telWa(f.telefono)}?text=${encodeURIComponent(txt)}`;
}
// Pregunta de sí o no con el aspecto de la app. La primera línea es la pregunta; el resto, la explicación.
function confirmar(texto, { si = "Aceptar", peligro = false } = {}) {
  const [titulo, ...resto] = texto.split("\n\n"), d = document.createElement("dialog");
  d.className = "pregunta no-print";
  d.innerHTML = `<h2>${esc(titulo)}</h2>${resto.length ? `<p>${esc(resto.join("\n\n"))}</p>` : ""}
    <form method="dialog" class="acciones"><button class="btn sec" value="no">Cancelar</button><button class="btn ${peligro ? "rojo" : ""}" value="si">${esc(si)}</button></form>`;
  document.body.appendChild(d);
  d.onclick = (e) => { if (e.target === d) d.close("no"); };
  return new Promise((listo) => {
    d.onclose = () => { d.remove(); listo(d.returnValue === "si"); };
    d.showModal(); if (!peligro) $("[value=si]", d).focus();
  });
}
// Cabecera de tarjeta: icono, título y una línea de explicación
const cab = (icono, titulo, nota = "", color = "") => `<div class="cab"><span class="cab-ic ${color}">${ic(icono)}</span><div><b>${titulo}</b>${nota ? `<div class="nota">${nota}</div>` : ""}</div></div>`;
const iniciales = (n) => esc(n.replace(/^familia\s+/i, "").split(/[\s-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase());
// Cada nombre tiene siempre el mismo color
const TONOS = [["#dff0e6", "#1d6848"], ["#fdeeda", "#8a4b10"], ["#e2eef7", "#225f88"], ["#fbe6ec", "#a03457"], ["#ece8f7", "#5a4596"], ["#f1eed2", "#6a5c0c"]];
const tono = (n) => { const [c, t] = TONOS[[...n].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7) % TONOS.length]; return `--c:${c};--t:${t}`; };
function abrirModal(html) { $("#modalHoja").innerHTML = `<button type="button" class="hoja-x" data-cerrar aria-label="Cerrar">${ic("x")}</button>` + html; if ($("#modal").classList.contains("oculto")) $("#modalHoja").scrollTop = 0; $("#modal").classList.remove("oculto"); }
function cerrarModal() { $("#modal").classList.add("oculto"); }
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal" || e.target.closest("[data-cerrar]")) cerrarModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("dialog[open]")) cerrarModal(); });

/* ---------- Acceso ---------- */
let modoRegistro = false;
$("#btnModo").onclick = () => {
  modoRegistro = !modoRegistro;
  $("#campoNombre").classList.toggle("oculto", !modoRegistro);
  $("#campoCodigo").classList.toggle("oculto", !modoRegistro);
  $("#btnAcceso").textContent = modoRegistro ? "Crear cuenta" : "Entrar";
  $("#btnModo").textContent = modoRegistro ? "Ya tengo cuenta. Entrar" : "¿Primera vez? Crear cuenta";
  $("#accSub").textContent = modoRegistro ? "Alta de voluntario" : "Acceso para voluntarios";
  $("#accMsg").textContent = "";
};
$("#fAcceso").onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target), email = fd.get("email").trim(), password = fd.get("pass"), nombre = (fd.get("nombre") || "").trim();
  const codigo = (fd.get("codigo") || "").trim().toUpperCase();
  $("#accMsg").textContent = "Un momento…";
  if (modoRegistro) {
    if (!codigo) { $("#accMsg").textContent = "Pon el código de invitación."; return; }
    if (!nombre) { $("#accMsg").textContent = "Pon tu nombre."; return; }
    const usuario = email.toLowerCase();
    if (usuario.includes("@")) { $("#accMsg").textContent = "Pon un nombre de usuario, no un email (ej: roberto)."; return; }
    const r = await llamarCuenta({ accion: "alta", codigo, usuario, nombre, password });
    if (r.error) { $("#accMsg").textContent = r.error; return; }
    const { error } = await sb.auth.signInWithPassword({ email: emailDe(usuario), password });
    if (error) { $("#accMsg").textContent = traducir(error.message); return; }
  } else {
    const { error } = await sb.auth.signInWithPassword({ email: emailDe(email), password });
    if (error) { $("#accMsg").textContent = traducir(error.message); return; }
  }
  arrancar();
};
const DOMINIO_VOL = "vol.banco-alimentos.app";
function emailDe(u) { u = u.trim().toLowerCase(); return u.includes("@") ? u : `${u}@${DOMINIO_VOL}`; }
function usuarioDe(v) { return (v.email || "").includes("@") ? v.email : v.email ? v.email : ""; }
async function llamarCuenta(body) {
  const { data, error } = await sb.functions.invoke("ig-cuenta", { body });
  if (error) { try { const j = await error.context.json(); return { error: j.error || "Error" }; } catch { return { error: "No se ha podido conectar. Inténtalo otra vez." }; } }
  return data;
}
function traducir(m) {
  if (/Invalid login/i.test(m)) return "Usuario o contraseña incorrectos.";
  if (/not confirmed/i.test(m)) return "Confirma tu email antes de entrar (revisa tu correo).";
  if (/already registered/i.test(m)) return "Ese email ya tiene cuenta. Pulsa «Entrar».";
  if (/at least 6/i.test(m)) return "La contraseña necesita al menos 6 caracteres.";
  return m;
}
async function olvideClave() {
  $("#accMsg").textContent = "Pide a un administrador que te ponga una contraseña nueva desde la pestaña Equipo. Luego podrás cambiarla tú.";
}
function pedirNuevaClave() {
  abrirModal(`<h2>Pon tu contraseña nueva</h2>
    <form id="fClave" class="pila">
      <label class="campo">Contraseña nueva<input name="p1" type="password" minlength="6" required autocomplete="new-password"></label>
      <label class="campo">Repítela<input name="p2" type="password" minlength="6" required autocomplete="new-password"></label>
      <button class="btn bloque">Guardar contraseña</button>
      <p class="nota centro" id="claveMsg" role="status"></p>
    </form>`);
  $("#fClave").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.p1.value !== f.p2.value) { $("#claveMsg").textContent = "Las dos contraseñas no coinciden."; return; }
    const { error } = await sb.auth.updateUser({ password: f.p1.value });
    if (error) { $("#claveMsg").textContent = traducir(error.message); return; }
    cerrarModal(); toast("Contraseña cambiada ✓"); arrancar();
  };
}
$$("[data-salir]").forEach((b) => (b.onclick = async () => { await sb.auth.signOut(); location.reload(); }));

(() => {
  const inv = new URLSearchParams(location.search).get("inv");
  if (inv) { $("#btnModo").click(); $("#fAcceso").codigo.value = inv.toUpperCase(); }
})();
function mostrar(id) { ["vAcceso", "vPendiente", "vApp"].forEach((v) => $("#" + v).classList.toggle("oculto", v !== id)); }

async function arrancar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return mostrar("vAcceso");
  let { data: yo } = await sb.from("ig_voluntarios").select("*").eq("user_id", session.user.id).maybeSingle();
  const nombrePend = localStorage.getItem("ig_nombre_pendiente") || session.user.user_metadata?.nombre || yo?.nombre || "";
  if ((!yo || !yo.aprobado) && localStorage.getItem("ig_codigo_inv")) {
    const r = await sb.rpc("ig_registrarme", { p_nombre: nombrePend || session.user.email.split("@")[0], p_codigo: localStorage.getItem("ig_codigo_inv") });
    localStorage.removeItem("ig_codigo_inv");
    if (!r.error) { yo = r.data; localStorage.removeItem("ig_nombre_pendiente"); }
  }
  if (!yo || !yo.aprobado) {
    mostrar("vPendiente");
    const f = $("#fCodigo"); f.nombre.value = nombrePend;
    const inv = new URLSearchParams(location.search).get("inv"); if (inv) f.codigo.value = inv.toUpperCase();
    f.onsubmit = async (e) => {
      e.preventDefault();
      $("#codMsg").textContent = "Comprobando…";
      const r = await sb.rpc("ig_registrarme", { p_nombre: f.nombre.value.trim(), p_codigo: f.codigo.value.trim().toUpperCase() });
      if (r.error) { $("#codMsg").textContent = "Ese código no vale o ha caducado. Pide otro a un administrador."; return; }
      arrancar();
    };
    return;
  }
  S.yo = yo;
  mostrar("vApp");
  $("#tituloApp").textContent = C.NOMBRE;
  $("#quien").innerHTML = esc(yo.nombre) + (yo.es_admin ? "<span>admin</span>" : "");
  suscribir();
  await Promise.all([cargarFamilias(), cargarNotas(), cargarAvisos()]);
  volverDondeEstaba();
  pintar();
  felicitar();
}

/* ---------- Botón «Actualizar» (actualizar.js) ---------- */
// Al cargar una versión nueva, vuelve a la misma pestaña y semana
window.addEventListener("ig:antes-de-actualizar", () => sessionStorage.setItem("ig_volver", JSON.stringify({ tab: S.tab, fecha: S.fecha })));
function volverDondeEstaba() {
  const v = JSON.parse(sessionStorage.getItem("ig_volver") || "null"); if (!v) return;
  sessionStorage.removeItem("ig_volver");
  Object.assign(S, v);
  marcarTab();
}
// Cambios de otros voluntarios que esta pantalla aún no tiene (con el móvil dormido se pierde el tiempo real)
window.IG_DATOS = {
  hayCambios: async () => {
    if (!S.yo) return false;
    const fecha = S.fecha, conSemana = S.tab === "viernes" || S.tab === "reparto";
    const [f, a, c] = await Promise.all([
      sb.from("ig_familias").select("*").order("nombre"),
      sb.from("ig_asistencias").select("familia_id,viene,recogido").eq("fecha", fecha),
      sb.from("ig_anuncios").select("*").eq("cal_viernes", fecha).eq("visible", true).order("created_at", { ascending: false }).limit(1),
    ]);
    const error = f.error || a.error || c.error; if (error) throw error;
    if (fecha !== S.fecha) return false;
    const resumen = (l) => l.map((x) => [x.familia_id, x.viene, x.recogido].join()).sort().join("|");
    return JSON.stringify(f.data) !== JSON.stringify(S.familias)
      || (conSemana && (resumen(a.data) !== resumen(Object.values(S.asis)) || JSON.stringify(c.data[0] || null) !== JSON.stringify(S.cambio || null)));
  },
  recargar: async () => { await Promise.all([cargarFamilias(), cargarNotas(), cargarAvisos()]); await pintar(); },
};

/* ---------- Datos ---------- */
async function cargarFamilias() {
  const { data, error } = await sb.from("ig_familias").select("*").order("nombre");
  if (!falla(error)) S.familias = data;
}
async function cargarAvisos() {
  const [p, e] = await Promise.all([
    sb.from("ig_push").select("familia_id"),
    sb.from("ig_envios").select("*").neq("modo", "anuncio").order("created_at", { ascending: false }).limit(1),
  ]);
  if (!p.error) S.push = new Set(p.data.map((x) => x.familia_id));
  if (!e.error) S.ultimoEnvio = e.data[0] || null;
}
// No tiene sentido preguntar «¿vienes?» si no hay reparto o si ya se hizo otro día
const preguntar = () => !S.cambio?.cal_suspendido && diaReparto() >= iso(hoyMadrid());
function accionesPortada() {
  const n = activas().filter((f) => S.push.has(f.id)).length;
  return `<div class="redondas no-print">
      <button class="fuerte" id="btnAnuncio"><span>${ic("megaphone")}</span>Escribir aviso</button>
      <button id="btnAvisar" ${n && preguntar() ? "" : "disabled"}><span>${ic("bell")}</span>Preguntar quién viene</button>
      <button id="btnCumples"><span>${ic("cake")}</span>Cumple-<wbr>años</button>
      <button id="btnCalendario"><span>${ic("calendar-days")}</span>Calendario</button>
    </div>`;
}
function pieAvisos() {
  const n = activas().filter((f) => S.push.has(f.id)).length, tot = activas().length, u = S.ultimoEnvio;
  return `<div class="card pie">${cab("bell", `${n} de ${tot} familias reciben avisos`, `Aviso automático los miércoles a las 12:00 a quien no haya respondido (las de domicilio no lo reciben).${u ? ` Último: ${cuando(u.created_at)} (${u.enviados} enviado${u.enviados === 1 ? "" : "s"}).` : ""}`)}</div>`;
}
function enganchaAvisos() {
  const ba = $("#btnAnuncio"); if (ba) ba.onclick = abrirAnuncios;
  const bu = $("#btnCumples"); if (bu) bu.onclick = () => abrirCumples();
  const bc = $("#btnCalendario"); if (bc) bc.onclick = () => abrirCalendario();
  const b = $("#btnAvisar"); if (!b) return;
  b.onclick = async () => {
    if (!(await confirmar(`¿Mandar ahora el aviso «¿Vienes ${S.cambio ? "el " + fechaLarga(diaReparto()) : "este viernes"}?» a las familias que recogen y aún no han respondido?\n\nLas de domicilio no lo reciben.`, { si: "Enviar aviso" }))) return;
    b.disabled = true;
    const { data, error } = await sb.functions.invoke("ig-avisos", { body: {} });
    if (falla(error)) { b.disabled = false; return; }
    toast(data.destinatarios ? `Aviso enviado a ${data.enviados} móvil${data.enviados === 1 ? "" : "es"}` : "Todas las familias que recogen y tienen avisos ya han respondido");
    await cargarAvisos(); pintar(false);
  };
}
/* ---------- Avisos libres a las familias (cambios de horario, novedades…) ---------- */
function camposCambio(a = {}) {
  const semanas = [0, 7, 14, 21, 28, 35].map((n) => sumarDias(viernesBase(), n));
  if (a.cal_viernes && !semanas.includes(a.cal_viernes)) semanas.unshift(a.cal_viernes);
  return `<label class="campo">Semana del viernes<select name="viernes">${semanas.map((v) => `<option value="${v}" ${v === a.cal_viernes ? "selected" : ""}>${fechaLarga(v)}</option>`).join("")}</select></label>
        <label class="check"><input type="checkbox" name="suspendido" ${a.cal_suspendido ? "checked" : ""}> Esa semana no hay reparto</label>
        <div class="rejilla" data-nuevo-dia>
          <label class="campo">Nuevo día<input type="date" name="dia" value="${a.cal_dia || ""}"></label>
          <label class="campo">Hora<input type="time" name="hora" value="${(a.cal_hora || "").slice(0, 5)}"></label>
        </div>`;
}
function enganchaCambio(f, activo) {
  // El nuevo día tiene que caer en la semana que acaba ese viernes
  const limites = () => { f.dia.min = sumarDias(f.viernes.value, -6); f.dia.max = f.viernes.value; };
  const pinta = () => {
    const sin = f.suspendido.checked;
    $("[data-nuevo-dia]", f).classList.toggle("oculto", sin);
    f.dia.required = activo() && !sin;
    f.dia.disabled = f.hora.disabled = !activo() || sin;
    if (!f.dia.value) f.dia.value = f.viernes.value;
    limites();
  };
  f.suspendido.onchange = pinta;
  f.viernes.onchange = () => { limites(); f.dia.value = f.viernes.value; };
  pinta();
  return pinta;
}
function leerCambio(f) {
  const sin = f.suspendido.checked;
  return { cal_viernes: f.viernes.value, cal_suspendido: sin, cal_dia: sin ? null : f.dia.value, cal_hora: sin ? null : f.hora.value || null };
}
function abrirCambioAnuncio(a) {
  abrirModal(`<h2>Cambio de reparto</h2>
    <p><b>${esc(a.titulo)}</b><br><span class="nota">${esc(a.texto)}</span></p>
    <form id="fCambio" class="pila">
      ${camposCambio(a)}
      <p class="nota">Cambia el panel, el portal de las familias y el calendario del equipo. No se manda ninguna notificación ahora.</p>
      <button class="btn bloque">Guardar el cambio</button>
      ${a.cal_viernes && !a.nuevo ? `<button type="button" class="btn peligro bloque" id="btnSinCambio">Quitar el cambio</button>` : ""}
      <button type="button" class="btn sec bloque" id="btnVolverAvisos">Volver</button>
    </form>`);
  const f = $("#fCambio");
  enganchaCambio(f, () => true);
  const guardar = async (c) => { const { error } = await sb.from("ig_anuncios").update(c).eq("id", a.id); if (!falla(error)) { toast("Cambio guardado ✓"); cerrarModal(); pintar(); } };
  f.onsubmit = (e) => { e.preventDefault(); guardar(leerCambio(f)); };
  $("#btnVolverAvisos").onclick = abrirAnuncios;
  if (a.cal_viernes && !a.nuevo) $("#btnSinCambio").onclick = () => guardar({ cal_viernes: null, cal_suspendido: false, cal_dia: null, cal_hora: null });
}
// Usa el aviso de esa semana si ya existe, para no volver a notificar; si no, propone escribir uno.
async function cambiarDiaSemana() {
  if (S.cambio) return abrirCambioAnuncio(S.cambio);
  if (S.fecha === viernesBase()) {
    const { data, error } = await sb.from("ig_anuncios").select("*").eq("visible", true).is("cal_viernes", null).gte("created_at", sumarDias(S.fecha, -6)).order("created_at", { ascending: false }).limit(1);
    if (falla(error)) return;
    if (data.length) return abrirCambioAnuncio({ ...data[0], cal_viernes: S.fecha, nuevo: true });
  }
  await abrirAnuncios();
  const f = $("#fAnuncio"); f.cambia.checked = true; f.cambia.onchange();
  f.viernes.value = S.fecha; f.viernes.onchange();
}
async function abrirAnuncios() {
  const conAvisos = activas().filter((f) => S.push.has(f.id)).length;
  abrirModal(`<h2>Aviso a las familias</h2>
    <p class="nota sep">Para cambios de horario, avisos o cualquier novedad.</p>
    <form id="fAnuncio" class="pila">
      <label class="campo">Título<input name="titulo" maxlength="80" required placeholder="Ej: Cambio de horario este viernes"></label>
      <label class="campo">Mensaje<textarea name="texto" rows="4" maxlength="600" required placeholder="Ej: Este viernes el reparto será de 17:00 a 19:00."></textarea></label>
      <label class="check"><input type="checkbox" name="push" checked> Mandar también notificación al móvil (${conAvisos} familia${conAvisos === 1 ? "" : "s"} con avisos)</label>
      <label class="check"><input type="checkbox" name="cambia"> Este aviso cambia el día o la hora del reparto</label>
      <div id="cajaCambio" class="caja pila oculto">
        ${camposCambio()}
        <p class="nota">Cambia el día en el panel, en el portal y en el calendario del equipo. Escríbelo también en el mensaje.</p>
      </div>
      <p class="nota">Todas las familias lo verán en su portal durante 3 semanas, tengan o no los avisos activados.</p>
      <button class="btn bloque">Publicar aviso</button>
    </form>
    <h3 class="sub-sec">Avisos publicados</h3>
    <div id="listaAnuncios" class="pila"><p class="nota">Cargando…</p></div>
    <button class="btn sec bloque" data-cerrar style="margin-top:14px">Cerrar</button>`);
  const fa = $("#fAnuncio");
  const pintarCambio = enganchaCambio(fa, () => fa.cambia.checked);
  fa.cambia.onchange = () => { $("#cajaCambio").classList.toggle("oculto", !fa.cambia.checked); pintarCambio(); };
  fa.onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, titulo = f.titulo.value.trim(), texto = f.texto.value.trim();
    if (!titulo || !texto) return;
    const cambio = f.cambia.checked ? leerCambio(f) : {};
    if (f.push.checked && !(await confirmar(`¿Publicar el aviso y mandarlo al móvil de las familias?\n\n${titulo}\n${texto}`, { si: "Publicar" }))) return;
    const btn = f.querySelector("button"); btn.disabled = true; btn.textContent = "Publicando…";
    const { data, error } = await sb.from("ig_anuncios").insert({ titulo, texto, por: S.yo.nombre, ...cambio }).select().single();
    if (falla(error)) { btn.disabled = false; btn.textContent = "Publicar aviso"; return; }
    let msg = "Aviso publicado en el portal ✓";
    if (f.push.checked) {
      const r = await sb.functions.invoke("ig-avisos", { body: { anuncio: data.id } });
      if (!falla(r.error)) {
        await sb.from("ig_anuncios").update({ enviados: r.data.enviados || 0 }).eq("id", data.id);
        msg = `Aviso publicado y enviado a ${r.data.enviados} móvil${r.data.enviados === 1 ? "" : "es"} ✓`;
      }
    }
    toast(msg); f.reset(); fa.cambia.onchange(); btn.disabled = false; btn.textContent = "Publicar aviso"; listarAnuncios(); pintar();
  };
  listarAnuncios();
}
async function listarAnuncios() {
  const caja = $("#listaAnuncios"); if (!caja) return;
  const { data, error } = await sb.from("ig_anuncios").select("*").order("created_at", { ascending: false }).limit(15);
  if (falla(error)) return;
  if (!data.length) { caja.innerHTML = `<p class="nota">Todavía no habéis publicado ningún aviso.</p>`; return; }
  const viejo = (t) => Date.now() - new Date(t).getTime() > 21 * 864e5;
  caja.innerHTML = data.map((a) => `<div class="card ${a.visible && !viejo(a.created_at) ? "" : "apagada"}">
      <b>${esc(a.titulo)}</b><div style="white-space:pre-wrap;margin:4px 0">${esc(a.texto)}</div>
      <div class="nota">${cuando(a.created_at)} · ${esc(a.por || "")} · ${a.enviados ? `enviado a ${a.enviados} móvil${a.enviados === 1 ? "" : "es"}` : "sin notificación"} · ${!a.visible ? "quitado del portal" : viejo(a.created_at) ? "ya no sale en el portal" : "visible en el portal"}</div>
      ${a.cal_viernes && a.visible ? `<div class="nota">${ic("calendar-days")} ${a.cal_suspendido ? `Sin reparto la semana del ${fechaCorta(a.cal_viernes)}` : `Reparto: ${fechaLarga(a.cal_dia || a.cal_viernes)}${a.cal_hora ? ` a las ${a.cal_hora.slice(0, 5)}` : ""}`}</div>` : ""}
      ${a.visible && !viejo(a.created_at) ? `<button class="enlace" data-quitar-anuncio="${a.id}">Quitar del portal</button> <button class="enlace" data-cal-anuncio="${a.id}">${a.cal_viernes ? "Editar el cambio de reparto" : "Cambia el día o la hora"}</button>` : ""}
    </div>`).join("");
  $$("[data-cal-anuncio]").forEach((b) => (b.onclick = () => abrirCambioAnuncio(data.find((a) => a.id === +b.dataset.calAnuncio))));
  $$("[data-quitar-anuncio]").forEach((b) => (b.onclick = async () => {
    if (!(await confirmar("¿Quitar este aviso del portal de las familias? Si cambiaba el día o la hora del reparto, el calendario vuelve a lo habitual.", { si: "Quitar", peligro: true }))) return;
    const { error } = await sb.from("ig_anuncios").update({ visible: false }).eq("id", +b.dataset.quitarAnuncio);
    if (!falla(error)) { toast("Aviso quitado del portal"); listarAnuncios(); pintar(); }
  }));
}
/* ---------- Próximos cumpleaños (se ven en «Mi bolsa» desde 30 días antes) ---------- */
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const diasDe = (mes) => new Date(2024, mes, 0).getDate(); // 2024 es bisiesto: febrero llega al 29
async function abrirCumples(c = {}) {
  const opciones = (lista, elegido) => `<option value="">Elige</option>` + lista.map(([v, t]) => `<option value="${v}" ${v === elegido ? "selected" : ""}>${t}</option>`).join("");
  const dias = (mes, dia) => opciones(Array.from({ length: mes ? diasDe(mes) : 31 }, (_, i) => [i + 1, i + 1]), dia);
  abrirModal(`<h2>${c.id ? "Editar cumpleaños" : "Próximos cumpleaños"}</h2>
    <form id="fCumple" class="pila">
      <label class="campo">Nombre, sin apellidos<input name="nombre" maxlength="40" required autocomplete="off" placeholder="Ej: Lucía" value="${esc(c.nombre)}"></label>
      <div class="rejilla">
        <label class="campo">Día<select name="dia" required>${dias(c.mes, c.dia)}</select></label>
        <label class="campo">Mes<select name="mes" required>${opciones(MESES.map((m, i) => [i + 1, m]), c.mes)}</select></label>
      </div>
      <p class="nota">Lo verán todas las familias en «Mi bolsa» desde 30 días antes. Se repite solo cada año y no manda notificación.<br><b>Pon solo a quien te haya dicho que sí. Si es menor, pregunta a sus padres.</b></p>
      <button class="btn bloque">${c.id ? "Guardar cambios" : "Añadir cumpleaños"}</button>
      ${c.id ? `<button type="button" class="btn sec bloque" id="btnCumpleVolver">Cancelar</button>` : ""}
    </form>
    ${c.id ? "" : `<h3 class="sub-sec">Cumpleaños guardados</h3>
    <div id="listaCumples"><p class="nota">Cargando…</p></div>
    <button class="btn sec bloque" id="btnVerFiesta" style="margin-top:14px">${ic("party-popper")}Ver cómo queda el día del cumple</button>
    <button class="btn sec bloque" data-cerrar style="margin-top:10px">Cerrar</button>`}`);
  const f = $("#fCumple");
  f.mes.onchange = () => { const d = +f.dia.value; f.dia.innerHTML = dias(+f.mes.value, d); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const nombre = f.nombre.value.trim(), dia = +f.dia.value, mes = +f.mes.value;
    if (!nombre) { toast("Escribe el nombre."); return; }
    const btn = f.querySelector("button"); btn.disabled = true;
    const { error } = c.id
      ? await sb.from("ig_cumpleanos").update({ nombre, dia, mes }).eq("id", c.id)
      : await sb.from("ig_cumpleanos").insert({ nombre, dia, mes, por: S.yo.nombre });
    if (falla(error)) { btn.disabled = false; return; }
    toast(c.id ? "Cambios guardados ✓" : "Cumpleaños añadido ✓"); abrirCumples();
  };
  if (c.id) $("#btnCumpleVolver").onclick = () => abrirCumples(); else listarCumples();
  if (!c.id) $("#btnVerFiesta").onclick = () => verFiesta(f.nombre.value.trim() || "Lucía");
}
// Vista previa: lo mismo que verán las familias, sin esperar al día ni guardar nada
function verFiesta(nombre) {
  abrirModal(`<h2>Así se verá en «Mi bolsa»</h2>
    ${IG_FIESTA.tarjeta([nombre])}
    <p class="nota" style="margin-top:14px">Sale el mismo día del cumpleaños. El confeti salta cada vez que abran la app ese día y cuando toquen la tarta. A los voluntarios les salta aquí una vez al día. Esto es una prueba: las familias no ven nada.</p>
    <button class="btn bloque" id="btnOtraVez" style="margin-top:14px">${ic("party-popper")}Verlo otra vez</button>
    <button class="btn sec bloque" id="btnFiestaVolver" style="margin-top:10px">Volver</button>`);
  IG_FIESTA.enganchar($("#modalHoja"));
  $("#btnOtraVez").onclick = () => verFiesta(nombre);
  $("#btnFiestaVolver").onclick = () => abrirCumples();
}
// En el panel la fiesta salta una vez al día por voluntario, ya dentro (no en la pantalla de entrada).
// Va encima del contenido y no en una ventana, para no parar el trabajo.
let felicitado = null; // por si el navegador no deja guardar
async function felicitar() {
  if (!S.yo || document.hidden) return;
  const hoy = iso(hoyMadrid()), clave = "ig_fiesta_panel_" + S.yo.user_id, caja = $("#fiestaPanel");
  if (caja.dataset.dia !== hoy) caja.innerHTML = ""; // panel abierto desde ayer
  const yaVista = () => { try { return felicitado === hoy || localStorage.getItem(clave) === hoy; } catch { return false; } };
  if (yaVista()) return;
  const { data, error } = await sb.from("ig_cumpleanos").select("*, ig_proximo_cumple").order("nombre");
  if (error) return console.warn("No se han podido mirar los cumpleaños", error);
  const nombres = data.filter((c) => c.ig_proximo_cumple === hoy).map((c) => c.nombre);
  if (!nombres.length || yaVista() || document.hidden) return;
  felicitado = hoy; try { localStorage.setItem(clave, hoy); } catch {}
  caja.dataset.dia = hoy;
  caja.innerHTML = `${IG_FIESTA.tarjeta(nombres)}<div style="text-align:right"><button class="enlace" id="btnCerrarFiesta">Cerrar felicitación</button></div>`;
  $("#btnCerrarFiesta").onclick = () => (caja.innerHTML = "");
  window.scrollTo(0, 0);
  IG_FIESTA.enganchar(caja);
}
document.addEventListener("visibilitychange", felicitar);
async function listarCumples() {
  const { data, error } = await sb.from("ig_cumpleanos").select("*, ig_proximo_cumple").order("ig_proximo_cumple").order("nombre");
  const caja = $("#listaCumples"); if (!caja) return;
  if (falla(error)) { caja.innerHTML = `<p class="nota">No se han podido cargar.</p>`; return; }
  if (!data.length) { caja.innerHTML = `<p class="nota">Todavía no hay ninguno. Añade el primero arriba.</p>`; return; }
  const hoy = iso(hoyMadrid()), limite = sumarDias(hoy, 30);
  const cuandoSale = (d) => d === hoy ? `<span class="tag ok">Es hoy</span>` : d <= limite ? `<span class="tag ok">Ya sale en «Mi bolsa»</span>` : `<span class="tag">Saldrá el ${fechaCorta(sumarDias(d, -30))}</span>`;
  caja.innerHTML = data.map((c) => `<div class="prod">
      <div class="n"><b>${esc(c.nombre)}</b> · ${c.dia} de ${MESES[c.mes - 1]}<div class="meta">${cuandoSale(c.ig_proximo_cumple)}</div></div>
      <button class="icono-btn" data-editar-cumple="${c.id}" aria-label="Editar el cumpleaños de ${esc(c.nombre)}">${ic("pencil")}</button>
      <button class="icono-btn" data-borrar-cumple="${c.id}" aria-label="Borrar el cumpleaños de ${esc(c.nombre)}">${ic("trash-2")}</button>
    </div>`).join("");
  const el = (id) => data.find((c) => c.id === +id);
  $$("[data-editar-cumple]").forEach((b) => (b.onclick = () => { abrirCumples(el(b.dataset.editarCumple)); $("#modalHoja").scrollTop = 0; }));
  $$("[data-borrar-cumple]").forEach((b) => (b.onclick = async () => {
    const c = el(b.dataset.borrarCumple);
    if (!(await confirmar(`¿Borrar el cumpleaños de ${c.nombre}? Dejará de salir en «Mi bolsa».`, { si: "Borrar", peligro: true }))) return;
    const { error } = await sb.from("ig_cumpleanos").delete().eq("id", c.id);
    if (!falla(error)) { toast("Cumpleaños borrado"); listarCumples(); }
  }));
}
/* ---------- Calendario del equipo (Google Calendar, iPhone) ---------- */
const PANEL_URL = "https://ediyandier-dev.github.io/banco-alimentos-parroquia/";
function urlSoloUno(r, lugar) {
  // Abre Google Calendar con este reparto ya escrito: funciona también desde el móvil
  const d = r.dia.replace(/-/g, "");
  const fin = () => { const [h, m] = r.hora.split(":").map(Number); return r.hora_fin || `${String(Math.min(h + 1, 23)).padStart(2, "0")}:${String(h >= 23 ? 59 : m).padStart(2, "0")}`; };
  const fechas = r.hora ? `${d}T${r.hora.replace(":", "")}00/${d}T${fin().replace(":", "")}00` : `${d}/${sumarDias(r.dia, 1).replace(/-/g, "")}`;
  const q = new URLSearchParams({ action: "TEMPLATE", text: "🛍️ Reparto de comida", dates: fechas, ctz: "Europe/Madrid", details: [...r.avisos.map((a) => `📢 ${a.titulo}\n${a.texto}`), PANEL_URL].join("\n\n") });
  if (lugar) q.set("location", lugar);
  return "https://calendar.google.com/calendar/render?" + q;
}
async function abrirCalendario(nuevo = false) {
  const [r, b] = await Promise.all([sb.rpc("ig_mi_calendario", { p_nuevo: nuevo }), sb.from("ig_calendario").select("*").single()]);
  if (falla(r.error) || falla(b.error)) return;
  const cal = r.data.calendario, base = b.data, hoy = iso(hoyMadrid());
  const url = `${C.SUPABASE_URL}/functions/v1/ig-calendario/${r.data.token}.ics`;
  const webcal = url.replace(/^https:/, "webcal:");
  const google = "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(webcal);
  const prox = cal.repartos.filter((x) => (x.suspendido ? x.viernes : x.dia) >= hoy).slice(0, 4);
  const sig = prox.find((x) => !x.suspendido);
  const linea = (x) => x.suspendido ? `${ic("calendar-x")} <b>${esc(fechaLarga(x.viernes))}</b>: no hay reparto` : `${ic("shopping-bag")} <b>${esc(fechaLarga(x.dia))}</b>${x.hora ? ` a las ${x.hora}` : ""}${x.cambiado ? ` <span class="tag aviso">Cambio</span>` : ""}`;
  abrirModal(`<h2>Calendario del equipo</h2>
    <div class="card sep linea-lista">${prox.map((x) => `<div>${linea(x)}</div>`).join("")}</div>
    <div class="pila">
      <a class="btn bloque" target="_blank" rel="noopener" href="${esc(google)}">Añadir todos a Google Calendar</a>
      <p class="nota"><b>Ábrelo desde un ordenador</b>: Google no deja añadir calendarios desde el móvil. Pulsa «Añadir» y luego lo verás también en el móvil.</p>
      <button class="btn sec bloque" id="btnCopCal">${ic("copy")}Copiar mi enlace del calendario</button>
      <p class="nota">Si el botón no lo añade: en Google Calendar, «Otros calendarios» → + → «Desde URL», y pega el enlace.</p>
      <a class="btn sec bloque" href="${esc(webcal)}">Añadir al calendario del iPhone</a>
      ${sig ? `<a class="btn sec bloque" target="_blank" rel="noopener" href="${esc(urlSoloUno(sig, cal.lugar))}">Añadir solo el del ${esc(fechaCorta(sig.dia))} (sirve en el móvil)</a>` : ""}
      <p class="nota">${ic("hourglass")} Google puede tardar un día o más en recoger un cambio. Si es urgente, avisa también al equipo.<br>${ic("lock")} El enlace es solo tuyo, no lo compartas. No lleva nombres de familias. <button class="enlace" id="btnNuevoCal">Cambiar mi enlace</button></p>
    </div>
    ${S.yo.es_admin ? `<h3 class="sub-sec">Hora y lugar habituales</h3>
    <form id="fCal" class="pila">
      <div class="rejilla">
        <label class="campo">Empieza<input type="time" name="hora" value="${esc((base.hora || "").slice(0, 5))}"></label>
        <label class="campo">Termina<input type="time" name="hora_fin" value="${esc((base.hora_fin || "").slice(0, 5))}"></label>
      </div>
      <label class="campo">Lugar<input name="lugar" maxlength="200" value="${esc(base.lugar || "")}" placeholder="Calle, número y ciudad"></label>
      <button class="btn sec bloque">Guardar</button>
    </form>` : ""}
    <button class="btn sec bloque" data-cerrar style="margin-top:12px">Cerrar</button>`);
  $("#btnCopCal").onclick = async () => { await navigator.clipboard.writeText(url); toast("Enlace copiado ✓"); };
  $("#btnNuevoCal").onclick = async () => { if (await confirmar("¿Cambiar tu enlace?\n\nEl calendario que ya añadiste dejará de actualizarse y tendrás que añadirlo otra vez.", { si: "Cambiar" })) abrirCalendario(true); };
  const fc = $("#fCal"); if (!fc) return;
  fc.onsubmit = async (e) => {
    e.preventDefault();
    const hora = fc.hora.value || null, hora_fin = fc.hora_fin.value || null;
    if (hora_fin && (!hora || hora_fin <= hora)) { toast("La hora de fin tiene que ser posterior a la de inicio."); return; }
    const { error } = await sb.from("ig_calendario").update({ hora, hora_fin, lugar: fc.lugar.value.trim() || null }).eq("id", 1);
    if (!falla(error)) { toast("Guardado ✓"); abrirCalendario(); }
  };
}
async function cargarNotas() {
  const { data, error } = await sb.from("ig_notas").select("*").eq("leida", false).order("created_at", { ascending: false });
  if (!falla(error)) S.notas = data;
}
const notasDe = (fid) => S.notas.filter((n) => n.familia_id === fid);
const nomFam = (fid) => S.familias.find((f) => f.id === fid)?.nombre || "Familia";
const cuando = (t) => new Date(t).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const cuandoDia = (t) => new Date(t).toLocaleString("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
async function marcarLeida(id) {
  const { error } = await sb.from("ig_notas").update({ leida: true, leida_por: S.yo.nombre }).eq("id", id);
  if (falla(error)) return;
  S.notas = S.notas.filter((n) => n.id !== id); toast("Nota marcada como leída"); pintar(false);
}
function bloqueNotas() {
  if (!S.notas.length) return "";
  return `<div class="card pila sep" style="background:var(--naranja-claro)">
    ${cab("notebook-pen", `${S.notas.length} nota${S.notas.length > 1 ? "s" : ""} nueva${S.notas.length > 1 ? "s" : ""} de las familias`, "", "naranja")}
    <div class="linea-lista">${S.notas.map((n) => `<div class="prod"><div class="n"><b>${esc(nomFam(n.familia_id))}</b><div>${esc(n.texto)}</div><div class="nota">${cuando(n.created_at)}</div></div>
      <button class="btn sec chico" data-leida="${n.id}">${ic("check")}Leída</button></div>`).join("")}</div>
  </div>`;
}
function enganchaNotas() { $$("[data-leida]").forEach((b) => (b.onclick = () => marcarLeida(+b.dataset.leida))); }
async function cargarAsistencias(fecha) {
  const [r, t, c] = await Promise.all([
    sb.from("ig_asistencias").select("*").eq("fecha", fecha),
    sb.rpc("ig_turnos", { p_fecha: fecha }),
    sb.from("ig_anuncios").select("*").eq("cal_viernes", fecha).eq("visible", true).order("created_at", { ascending: false }).limit(1),
  ]);
  if (falla(r.error)) return;
  S.cambio = c.data?.[0] || null;
  S.asis = Object.fromEntries(r.data.map((a) => [a.familia_id, a]));
  S.turnos = t.error ? {} : Object.fromEntries(t.data.map((x) => [x.familia_id, x.turno]));
}
const turno = (f) => (S.turnos || {})[f.id] || 999;
async function guardarAsis(fid, cambios) {
  const prev = S.asis[fid] || { familia_id: fid, fecha: S.fecha, viene: null, recogido: false };
  S.asis[fid] = { ...prev, ...cambios };
  // Hora provisional en pantalla; la definitiva la pone la base de datos.
  if (S.asis[fid].viene !== prev.viene) Object.assign(S.asis[fid], { respondido_at: new Date().toISOString(), respondido_por: S.yo.nombre, confirmado_por_familia: false });
  conMovimiento(() => pintarViernes(false));
  const { error } = await sb.from("ig_asistencias").upsert({ familia_id: fid, fecha: S.fecha, viene: S.asis[fid].viene, recogido: S.asis[fid].recogido, recogido_at: S.asis[fid].recogido ? new Date().toISOString() : null, marcado_por: S.yo.nombre }, { onConflict: "familia_id,fecha" });
  if (falla(error)) { S.asis[fid] = prev; pintarViernes(false); }
}
// Las filas viajan a su grupo nuevo. Donde el navegador no sabe hacerlo, cambian sin más.
function conMovimiento(pinta) {
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(pinta).finished.catch(() => {});
  else pinta();
}
let tRT;
function suscribir() {
  sb.channel("ig-asis").on("postgres_changes", { event: "*", schema: "public", table: "ig_asistencias" }, () => {
    clearTimeout(tRT);
    tRT = setTimeout(async () => { if (S.tab === "viernes" || S.tab === "reparto") { await cargarAsistencias(S.fecha); pintar(false); } }, 400);
  }).on("postgres_changes", { event: "INSERT", schema: "public", table: "ig_notas" }, async (p) => {
    await cargarNotas(); toast("Nota nueva de " + nomFam(p.new.familia_id));
    if (S.tab === "viernes" || S.tab === "familias") pintar(false);
  }).subscribe();
}

/* ---------- Navegación ---------- */
function marcarTab() {
  $$(".tabs button").forEach((x) => { const si = x.dataset.tab === S.tab; x.classList.toggle("activo", si); if (si) x.parentElement.style.setProperty("--i", [...x.parentElement.children].indexOf(x)); si ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"); });
}
$$(".tabs button").forEach((b) => (b.onclick = async () => {
  S.tab = b.dataset.tab; marcarTab(); window.scrollTo(0, 0);
  const caja = $("#contenido");
  await pintar();
  // Entrada suave solo al cambiar de pestaña, no cada vez que se marca algo
  caja.classList.remove("entra"); void caja.offsetWidth; caja.classList.add("entra");
  setTimeout(() => caja.classList.remove("entra"), 700);
}));
async function pintar(recargar = true) {
  const t = S.tab;
  if (t === "viernes") return pintarViernes(recargar);
  if (t === "reparto") return pintarReparto(recargar);
  if (t === "familias") return pintarFamilias();
  if (t === "historial") return pintarHistorial();
  if (t === "equipo") return pintarEquipo();
}
// Portada de color de cada pestaña: la semana elegida y, debajo, su resumen
function portada(resumen = "") {
  const pastilla = (n) => { const f = sumarDias(S.fecha, n), t = `<b>${+f.slice(8)}</b>${new Date(f + "T12:00:00").toLocaleDateString("es-ES", { month: "short" })}`; return n ? `<button data-sem="${n}" aria-label="Viernes ${esc(fechaCorta(f))}">${t}</button>` : `<span aria-current="date">${t}</span>`; };
  return `<section class="portada">
    <div class="semanas">${[-14, -7, 0, 7, 14].map(pastilla).join("")}</div>
    <div class="fecha"><small>${etiquetaFecha(S.fecha)}</small><span>${esc(fechaLarga(diaReparto()))}${S.cambio?.cal_hora && !S.cambio.cal_suspendido ? ` · ${S.cambio.cal_hora.slice(0, 5)}` : ""}</span><input type="date" value="${S.fecha}" id="inFecha" aria-label="Elegir otra semana"></div>
    ${S.fecha >= viernesBase() ? `<button class="btn-claro no-print" id="btnCambiarDia">${ic("calendar-clock")}${S.cambio ? "Editar el cambio de día u hora" : "Cambiar el día o la hora"}</button>` : ""}
    ${resumen}</section>`;
}
function enganchaSelector() {
  $$("[data-sem]").forEach((b) => (b.onclick = () => { S.fecha = sumarDias(S.fecha, +b.dataset.sem); pintar(); }));
  const cd = $("#btnCambiarDia"); if (cd) cd.onclick = cambiarDiaSemana;
  $("#inFecha").onchange = (e) => { if (e.target.value) { S.fecha = aViernes(e.target.value); pintar(); } };
}
const activas = () => S.familias.filter((f) => f.activa);
const estado = (f) => S.asis[f.id] || { viene: null, recogido: false };

/* ---------- VIERNES ---------- */
async function pintarViernes(recargar = true) {
  if (recargar) await cargarAsistencias(S.fecha);
  const fams = activas();
  const vienen = fams.filter((f) => estado(f).viene === true);
  const noVienen = fams.filter((f) => estado(f).viene === false);
  const sinConf = fams.filter((f) => estado(f).viene == null);
  const entregadas = fams.filter((f) => estado(f).recogido);
  const casa = fams.filter((f) => f.a_domicilio && estado(f).viene !== false);
  const objetivo = Math.max(vienen.length, entregadas.length) || 1;
  const resps = [...new Set(fams.map((f) => f.responsable).filter(Boolean))].sort();

  let lista = fams;
  const pendientes = fams.filter((f) => estado(f).viene !== false && !estado(f).recogido);
  if (S.filtro === "pendientes") lista = lista.filter((f) => estado(f).viene !== false && !estado(f).recogido);
  if (S.filtro === "sinconf") lista = sinConf;
  if (S.filtro === "casa") lista = casa;
  if (S.filtro === "entregadas") lista = entregadas;
  if (S.resp) lista = lista.filter((f) => f.responsable === S.resp);
  if (S.q) lista = lista.filter((f) => f.nombre.toLowerCase().includes(S.q.toLowerCase()));
  const orden = (f) => (estado(f).recogido ? 3 : estado(f).viene === false ? 4 : estado(f).viene == null ? 2 : 1);
  lista = [...lista].sort((a, b) => orden(a) - orden(b) || turno(a) - turno(b) || a.nombre.localeCompare(b.nombre));

  const chip = (k, t, n) => `<button class="chip ${S.filtro === k ? "activo" : ""}" data-filtro="${k}">${t} <b>${n}</b></button>`;
  const grupos = [[1, "Por entregar"], [2, "Sin confirmar"], [3, "Entregadas"], [4, "No vienen"]].map(([o, t]) => [t, lista.filter((f) => orden(f) === o)]).filter(([, l]) => l.length);
  // Anillo: de las familias que esperamos, cuántas tienen ya la bolsa, cuántas faltan y cuántas no han contestado
  const faltan = vienen.filter((f) => !estado(f).recogido).length, total = entregadas.length + faltan + sinConf.length || 1;
  const tramos = (e, p) => { const hueco = 1.2, t = [e, p].map((n) => (n / total) * 100); return [[t[0], 0], [t[1], t[0]]].map(([l, d]) => `stroke-dasharray:${Math.max(0, l - (l < 100 && l ? hueco : 0))} 200;stroke-dashoffset:${-d}`); };
  const antes = tramos(...(S.aro || [0, 0])), ahora = tramos(entregadas.length, faltan), corrido = $(".filtros")?.scrollLeft || 0;
  S.aro = [entregadas.length, faltan];
  $("#contenido").innerHTML = `<div class="vista">
    ${portada(`<div class="resumen">
      <div class="aro"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" pathLength="100" style="--c:var(--verde-hoja);${antes[0]}"/><circle cx="60" cy="60" r="52" pathLength="100" style="--c:var(--mango);${antes[1]}"/></svg>
        <div><b>${entregadas.length}</b>de ${Math.max(vienen.length, entregadas.length)} bolsas</div></div>
      <ul class="cuentas">
        <li><i style="--c:var(--verde-hoja)"></i>Entregadas<b>${entregadas.length}</b></li>
        <li><i style="--c:var(--mango)"></i>Por entregar<b>${faltan}</b></li>
        <li><i style="--c:rgba(255,255,255,.3)"></i>Sin confirmar<b>${sinConf.length}</b></li>
        <li>${ic("x")}No vienen<b>${noVienen.length}</b></li>
        <li>${ic("house")}A domicilio<b>${casa.length}</b></li>
      </ul></div>
      ${S.fecha === viernesBase() ? accionesPortada() : ""}`)}
    <section class="panel">
    ${bloqueNotas()}
    <div class="busca">${ic("search")}<input class="buscar" id="buscar" aria-label="Buscar familia" placeholder="Buscar familia…" value="${esc(S.q)}"></div>
    <div class="filtros">
      ${chip("todas", "Todas", fams.length)}${chip("pendientes", "Sin entregar", pendientes.length)}${chip("sinconf", "Sin confirmar", sinConf.length)}${chip("casa", "Domicilio", casa.length)}${chip("entregadas", "Entregadas", entregadas.length)}
      <select class="chip" id="selResp" aria-label="Persona de contacto"><option value="">Contacto: todos</option>${resps.map((r) => `<option ${S.resp === r ? "selected" : ""}>${esc(r)}</option>`).join("")}</select>
    </div>
    <div id="listaFam">
      ${grupos.map(([t, l]) => `<h3 class="grupo"><b>${t}</b>${l.length}</h3>${l.map(filaViernes).join("")}`).join("") || `<div class="vacio">No hay familias en este filtro.</div>`}
    </div>
    ${S.fecha === viernesBase() ? pieAvisos() : ""}
    </section></div>`;
  // El anillo avanza desde donde estaba
  void $(".aro").offsetWidth; $$(".aro circle+circle").forEach((c, i) => (c.style.cssText = c.style.cssText.replace(/stroke-dash.*/, "") + ahora[i]));
  $(".filtros").scrollLeft = corrido;
  $$("[data-abrir]").forEach((b) => (b.onclick = () => {
    const id = +b.dataset.abrir; S.abierta = S.abierta === id ? null : id;
    $$("[data-abrir]").forEach((x) => { const si = +x.dataset.abrir === S.abierta; x.setAttribute("aria-expanded", si); x.closest(".fila").classList.toggle("abierta", si); });
  }));
  enganchaSelector(); enganchaNotas(); enganchaAvisos();
  $$("[data-filtro]").forEach((b) => (b.onclick = () => { S.filtro = b.dataset.filtro; pintarViernes(false); }));
  $("#selResp").onchange = (e) => { S.resp = e.target.value; pintarViernes(false); };
  $("#buscar").oninput = (e) => { S.q = e.target.value; const pos = e.target.selectionStart; pintarViernes(false).then(() => { const b = $("#buscar"); b.focus(); b.setSelectionRange(pos, pos); }); };
  $$("[data-viene]").forEach((b) => (b.onclick = () => {
    const fid = +b.dataset.fid, v = b.dataset.viene === "si";
    const actual = estado({ id: fid }).viene;
    guardarAsis(fid, { viene: actual === v ? null : v, ...(v ? {} : { recogido: false }) });
  }));
  $$("[data-avisar1]").forEach((b) => (b.onclick = async () => {
    const f = S.familias.find((x) => x.id === +b.dataset.avisar1);
    if (!(await confirmar(`¿Mandar el aviso «¿Vienes ${S.cambio ? "el " + fechaLarga(diaReparto()) : "este viernes"}?» solo a ${f.nombre}?`, { si: "Enviar aviso" }))) return;
    b.disabled = true;
    const { data, error } = await sb.functions.invoke("ig-avisos", { body: { familia: f.id } });
    b.disabled = false;
    if (falla(error)) return;
    toast(data.enviados ? `Aviso enviado a ${f.nombre} ✓` : `No se ha podido entregar a ${f.nombre}. Puede que haya desactivado los avisos.`);
    await cargarAvisos();
  }));
  $$("[data-entrega]").forEach((b) => (b.onclick = () => {
    const fid = +b.dataset.fid, r = !estado({ id: fid }).recogido;
    guardarAsis(fid, { recogido: r, ...(r ? { viene: true } : {}) });
    if (r) { toast("Bolsa entregada ✓"); navigator.vibrate?.(12); }
  }));
}
function lineaRespuesta(f) {
  const a = S.asis[f.id];
  if (!a || a.viene == null) return "";
  const que = a.viene ? "viene" : "no viene";
  const quien = a.confirmado_por_familia ? `La familia confirmó que ${que}` : `${esc(a.respondido_por || "Un voluntario")} marcó que ${que}`;
  return `<div class="nota">${ic("clock")} ${quien} · ${a.respondido_at ? `<b>${cuandoDia(a.respondido_at)}</b>` : "hora no guardada"}</div>`;
}
function filaViernes(f) {
  const e = estado(f), abierta = S.abierta === f.id;
  const personas = f.adultos + f.ninos, avisable = S.push.has(f.id) && !e.recogido && preguntar();
  return `<article class="fila ${e.recogido ? "hecha" : e.viene === false ? "no-viene" : ""} ${abierta ? "abierta" : ""}" style="view-transition-name:fila-${f.id}">
    <div class="fila-top">
      <button class="fila-cab" data-abrir="${f.id}" aria-expanded="${abierta}">
        ${f.a_domicilio ? `<span class="turno casa" title="A domicilio">${ic("house")}</span>` : `<span class="turno" title="Turno de recogida">${turno(f) < 999 ? turno(f) + "º" : "—"}</span>`}
        <span class="n"><b>${esc(f.nombre)}</b><span>${personas} persona${personas === 1 ? "" : "s"}${f.ninos ? ` · ${f.ninos} niño${f.ninos > 1 ? "s" : ""}` : ""}${notasDe(f.id).length ? `<span class="alerta" title="Nota nueva">${ic("notebook-pen")}</span>` : ""}${f.responsable ? "" : `<span class="alerta" title="Sin contacto">${ic("triangle-alert")}</span>`}<span class="gira">${ic("chevron-down")}</span></span></span>
      </button>
      <button class="dar ${e.recogido ? "hecho" : ""}" data-entrega data-fid="${f.id}" aria-pressed="${e.recogido}" aria-label="${e.recogido ? "Entregada" : "Marcar entregada"}: ${esc(f.nombre)}">${e.recogido ? ic("check") + (f.a_domicilio ? "Llevada" : "Dada") : f.a_domicilio ? "Llevar" : "Entregar"}</button>
    </div>
    <div class="fila-det"><div><div class="fila-int">
      <div>
        <div>${f.adultos} adulto${f.adultos === 1 ? "" : "s"}${f.ninos ? ` y ${f.ninos} niño${f.ninos > 1 ? "s" : ""}: <b>extra de leche y yogur</b>` : ""}</div>
        <div class="dato">${f.responsable ? `Contacto: ${esc(f.responsable)}` : "Sin persona de contacto"}${S.push.has(f.id) ? " · Recibe avisos" : " · Sin avisos"}</div>
        ${notasDe(f.id).map((n) => `<div class="nota" style="color:var(--naranja-tinta)">${ic("notebook-pen")} ${esc(n.texto)}</div>`).join("")}
        ${lineaRespuesta(f)}
        ${f.a_domicilio && f.direccion ? `<div class="nota">${ic("map-pin")} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.direccion)}" target="_blank" rel="noopener">${esc(f.direccion)}</a></div>` : ""}
      </div>
      <div class="acciones">
        <div class="seg">
          <button class="si ${e.viene === true ? "activo" : ""}" aria-pressed="${e.viene === true}" data-viene="si" data-fid="${f.id}">Viene</button>
          <button class="no ${e.viene === false ? "activo" : ""}" aria-pressed="${e.viene === false}" data-viene="no" data-fid="${f.id}">No viene</button>
        </div>
        ${avisable ? `<button class="btn sec chico" data-avisar1="${f.id}" aria-label="Mandar aviso solo a ${esc(f.nombre)}">${ic("bell")}Avisar</button>` : ""}
      </div>
    </div></div></div>
  </article>`;
}

/* ---------- REPARTO ---------- */
// Icono de cada alimento según su nombre; si no se reconoce, un paquete
const COMIDAS = [[/leche|yogur|batido|nata/i, "milk"], [/arroz|pasta|harina|pan\b|cereal|trigo|macarr|espague|fideo/i, "wheat"], [/lentej|garban|alubia|jud[ií]a|legumbre/i, "bean"], [/aceite|vinagre|agua|zumo/i, "droplet"], [/at[uú]n|pescad|sardina|caballa/i, "fish"], [/huevo/i, "egg"], [/galleta|bizcoch|bollo|magdalena/i, "cookie"], [/az[uú]car|chocolate|dulce|miel/i, "candy"], [/fruta|manzana|naranja|pera|pl[aá]tano/i, "apple"], [/verdura|patata|zanahoria|cebolla/i, "carrot"], [/tomate|caldo|sopa|papilla|pur[eé]|potito/i, "soup"], [/ensalada|lechuga/i, "salad"]];
const iconoComida = (n) => ic((COMIDAS.find(([re]) => re.test(n)) || [0, "package"])[1]);
const PASO = (u) => (/^(kg|l|litros?)$/i.test(u.trim()) ? 0.1 : 1);
const fmt = (n, u) => (PASO(u) < 1 ? (Math.round(n * 10) / 10).toLocaleString("es-ES") : Math.round(n).toLocaleString("es-ES")) + " " + u;
function repartoMayorResto(unidades, pesos) {
  const total = pesos.reduce((a, b) => a + b, 0);
  if (!total) return pesos.map(() => 0);
  const exactos = pesos.map((p) => (unidades * p) / total);
  const base = exactos.map(Math.floor);
  let resto = unidades - base.reduce((a, b) => a + b, 0);
  exactos.map((x, i) => [x - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (resto > 0) { base[i]++; resto--; } });
  return base;
}
async function pintarReparto(recargar = true) {
  if (recargar) await cargarAsistencias(S.fecha);
  const { data: prods, error } = await sb.from("ig_productos").select("*").eq("fecha", S.fecha).order("para_ninos").order("created_at");
  if (falla(error)) return;
  const bolsasFam = activas().filter((f) => estado(f).viene === true || estado(f).recogido || (S.incluirPendientes && estado(f).viene == null));
  const B = bolsasFam.length;
  const conNinos = bolsasFam.filter((f) => f.ninos > 0).sort((a, b) => b.ninos - a.ninos || a.nombre.localeCompare(b.nombre));
  const K = conNinos.reduce((a, f) => a + f.ninos, 0);
  const generales = prods.filter((p) => !p.para_ninos), infantiles = prods.filter((p) => p.para_ninos);

  const lineasBolsa = generales.map((p) => {
    const paso = PASO(p.unidad), uds = Math.round(p.cantidad / paso);
    const i = iconoComida(p.nombre);
    if (!B) return `<li>${i}<span>${esc(p.nombre)}: —</span></li>`;
    const por = Math.floor(uds / B), sobra = uds - por * B;
    if (por === 0) return `<li>${i}<span><b>${esc(p.nombre)}</b>: no llega para todas. <small>${fmt(sobra * paso, p.unidad)} para ${sobra} bolsas (prioridad: familias más grandes).</small></span></li>`;
    return `<li>${i}<span><b>${fmt(por * paso, p.unidad)}</b> de ${esc(p.nombre)}${sobra ? ` <small>(sobran ${fmt(sobra * paso, p.unidad)})</small>` : ""}</span></li>`;
  }).join("");

  let tablaNinos = "";
  if (infantiles.length) {
    if (!K) tablaNinos = `<p class="nota">Ninguna familia de esta semana tiene niños. Reparte estos productos como el resto.</p>`;
    else {
      const repartos = infantiles.map((p) => { const paso = PASO(p.unidad); return repartoMayorResto(Math.round(p.cantidad / paso), conNinos.map((f) => f.ninos)).map((u) => u * paso); });
      tablaNinos = `<table class="t"><thead><tr><th>Familia</th><th>Niños</th>${infantiles.map((p) => `<th>${esc(p.nombre)}</th>`).join("")}</tr></thead><tbody>
        ${conNinos.map((f, i) => `<tr><td>${esc(f.nombre)}</td><td>${f.ninos}</td>${infantiles.map((p, j) => `<td><b>${fmt(repartos[j][i], p.unidad)}</b></td>`).join("")}</tr>`).join("")}
      </tbody></table>`;
    }
  }

  $("#contenido").innerHTML = `<div class="vista">
    ${portada(`<div class="saco-caja"><svg class="saco-asa" viewBox="0 0 130 60" aria-hidden="true"><path d="M14 60V46a32 32 0 0 1 32-32h38a32 32 0 0 1 32 32v14" fill="none" stroke="#c9a872" stroke-width="9"/></svg>
      <div class="saco"><h3>Cada bolsa lleva</h3>
      ${generales.length ? `<ul>${lineasBolsa}</ul>` : `<p class="nota" style="padding:8px 10px 0">Añade lo que ha llegado y aquí verás cuánto meter en cada bolsa.</p>`}</div></div>
      <ul class="cuentas" style="margin-top:24px">
        <li>${ic("shopping-bag")}Bolsas iguales<b>${B}</b></li>
        <li>${ic("baby")}Familias con niños<b>${conNinos.length}</b></li>
        <li>${ic("users")}Niños en total<b>${K}</b></li>
        <li>${ic("house")}A domicilio<b>${bolsasFam.filter((f) => f.a_domicilio).length}</b></li>
      </ul>`)}
    <section class="panel">
    <div class="no-print">
      <div class="titulo-sec" style="margin-top:0"><h2>Comida que ha llegado</h2><button class="btn sec" onclick="window.print()">${ic("printer")}Imprimir</button></div>
      <form id="fProd" class="prod-form">
        <input class="buscar" name="nombre" aria-label="Producto" placeholder="Producto (ej: Arroz)" required list="dlProd">
        <input class="buscar" name="cantidad" aria-label="Cantidad" type="number" step="0.1" min="0" placeholder="Cantidad" required inputmode="decimal">
        <select class="buscar" name="unidad" aria-label="Unidad"><option>uds</option><option>kg</option><option>l</option><option>paquetes</option><option>latas</option><option>bricks</option></select>
        <label class="check ancho"><input type="checkbox" name="ninos"> Es para niños (leche, yogur, papilla…)</label>
        <button class="btn ancho">${ic("plus")}Añadir</button>
      </form>
      <datalist id="dlProd">${["Arroz", "Pasta", "Lentejas", "Garbanzos", "Aceite", "Leche", "Yogur", "Atún", "Tomate frito", "Galletas", "Azúcar", "Harina", "Fruta", "Verdura", "Papilla", "Leche infantil"].map((x) => `<option>${x}</option>`).join("")}</datalist>
      <div style="margin-top:16px">${prods.map((p) => `<div class="prod"><span class="comida ${p.para_ninos ? "nino" : ""}">${iconoComida(p.nombre)}</span><span class="n"><b>${esc(p.nombre)}</b>${p.para_ninos ? `<div class="nota">Para niños</div>` : ""}</span><b>${fmt(p.cantidad, p.unidad)}</b><button class="icono-btn" data-borrar-prod="${p.id}" title="Quitar" aria-label="Quitar ${esc(p.nombre)}">${ic("x")}</button></div>`).join("") || `<p class="nota">Todavía no has añadido productos para este viernes.</p>`}</div>
      <label class="check" style="margin:12px 0"><input type="checkbox" id="chkPend" ${S.incluirPendientes ? "checked" : ""}> Contar también las familias sin confirmar</label>
    </div>
    ${infantiles.length ? `<div class="card">${cab("baby", "Extra para familias con niños", "Se reparte según el número de niños de cada familia.", "naranja")}<div class="tabla">${tablaNinos}</div></div>` : ""}
    <div class="card" style="margin-top:14px">
      ${cab("clipboard-list", "Lista de bolsas", "", "azul")}
      <div class="tabla"><table class="t"><thead><tr><th>Turno</th><th>Familia</th><th>Pers.</th><th>Entrega</th><th>Contacto</th></tr></thead><tbody>
      ${[...bolsasFam].sort((a, b) => turno(a) - turno(b)).map((f) => `<tr><td><b>${turno(f) < 999 ? turno(f) + "º" : "—"}</b></td><td>${esc(f.nombre)}</td><td>${f.adultos + f.ninos}${f.ninos ? ` (${f.ninos} niño${f.ninos === 1 ? "" : "s"})` : ""}</td><td>${f.a_domicilio ? "A casa" : "Recoge"}</td><td>${esc(f.responsable || "—")}</td></tr>`).join("") || `<tr><td colspan="5" class="nota">Ninguna familia confirmada aún.</td></tr>`}
      </tbody></table></div>
    </div></section></div>`;
  enganchaSelector();
  $("#chkPend").onchange = (e) => { S.incluirPendientes = e.target.checked; pintarReparto(false); };
  $("#fProd").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await sb.from("ig_productos").insert({ fecha: S.fecha, nombre: fd.get("nombre").trim(), cantidad: +fd.get("cantidad"), unidad: fd.get("unidad"), para_ninos: !!fd.get("ninos") });
    if (!falla(error)) pintarReparto(false);
  };
  $$("[data-borrar-prod]").forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("ig_productos").delete().eq("id", b.dataset.borrarProd);
    if (!falla(error)) pintarReparto(false);
  }));
}

/* ---------- FAMILIAS ---------- */
function pintarFamilias() {
  const q = S.qFam || "";
  const lista = S.familias.filter((f) => f.nombre.toLowerCase().includes(q.toLowerCase()));
  const act = S.familias.filter((f) => f.activa);
  const tot = act.reduce((a, f) => a + f.adultos + f.ninos, 0), nin = act.reduce((a, f) => a + f.ninos, 0);
  $("#contenido").innerHTML = `<div class="vista">
    <section class="portada">
      <h2>Familias</h2>
      <div class="gente" aria-hidden="true">${Array.from({ length: tot }, (_, i) => `<i class="${i < tot - nin ? "" : "n"}" style="--i:${i}"></i>`).join("")}</div>
      <p class="frase">Cada punto es una persona. Ayudáis a <b>${tot} personas</b> de <b>${act.length} familias</b>.</p>
      <ul class="cuentas" style="margin:16px 0 20px">
        <li><i style="--c:#f6ead0"></i>Adultos<b>${tot - nin}</b></li>
        <li><i style="--c:var(--mango)"></i>Niños<b>${nin}</b></li>
        <li>${ic("house")}Familias a domicilio<b>${act.filter((f) => f.a_domicilio).length}</b></li>
      </ul>
      <div class="redondas" style="grid-template-columns:repeat(2,110px)">
        <button class="fuerte" id="btnNueva"><span>${ic("plus")}</span>Nueva familia</button>
        <button id="btnTodasNotas"><span>${ic("notebook-pen")}</span>Todas las notas</button>
      </div>
    </section>
    <section class="panel">
    ${bloqueNotas()}
    <div class="busca">${ic("search")}<input class="buscar" id="buscarFam" aria-label="Buscar familia" placeholder="Buscar familia…" value="${esc(q)}"></div>
    <div class="lista par">
      ${lista.map((f) => `<button class="item ${f.activa ? "" : "apagada"}" data-editar="${f.id}">
        <span class="inicial" aria-hidden="true" style="${tono(f.nombre)}">${iniciales(f.nombre)}</span>
        <div class="n"><h3>${esc(f.nombre)}</h3>
          <div class="dato">${f.adultos} adulto${f.adultos === 1 ? "" : "s"}${f.ninos ? ` · ${f.ninos} niño${f.ninos === 1 ? "" : "s"}` : ""}${f.responsable ? ` · ${esc(f.responsable)}` : ""}</div>
          <div class="meta">
            ${f.a_domicilio ? `<span class="tag casa">${ic("house")}Domicilio</span>` : ""}
            ${f.responsable ? "" : `<span class="tag aviso">Sin contacto</span>`}
            ${S.push.has(f.id) ? "" : `<span class="tag">${ic("bell-off")}Sin avisos</span>`}
            ${!f.activa ? `<span class="tag aviso">De baja</span>` : ""}
            ${/\[verificar/.test(f.notas || "") ? `<span class="tag aviso">Revisar datos</span>` : ""}
            ${notasDe(f.id).length ? `<span class="tag ninos">${ic("notebook-pen")}${notasDe(f.id).length} nota${notasDe(f.id).length > 1 ? "s" : ""} nueva${notasDe(f.id).length > 1 ? "s" : ""}</span>` : ""}
          </div></div>${ic("chevron-right")}
      </button>`).join("") || `<div class="vacio">Sin resultados.</div>`}
    </div></section></div>`;
  $("#buscarFam").oninput = (e) => { S.qFam = e.target.value; const p = e.target.selectionStart; pintarFamilias(); const b = $("#buscarFam"); b.focus(); b.setSelectionRange(p, p); };
  enganchaNotas();
  $("#btnNueva").onclick = () => formFamilia(null);
  $("#btnTodasNotas").onclick = () => verTodasNotas("todas", "");
  $$("[data-editar]").forEach((b) => (b.onclick = () => formFamilia(S.familias.find((f) => f.id === +b.dataset.editar))));
}
function formFamilia(f) {
  const n = !f; f = f || { nombre: "", adultos: 1, ninos: 0, responsable: "", telefono: "", a_domicilio: false, direccion: "", notas: "", activa: true };
  const resps = [...new Set(S.familias.map((x) => x.responsable).filter(Boolean))].sort();
  abrirModal(`
    <h2>${n ? "Nueva familia" : esc(f.nombre)}</h2>
    <form id="fFam" class="pila">
      <label class="campo">Nombre de la familia / persona<input name="nombre" required value="${esc(f.nombre)}"></label>
      <div class="rejilla">
        <label class="campo">Adultos<input name="adultos" type="number" min="0" required value="${f.adultos}" inputmode="numeric"></label>
        <label class="campo">Niños<input name="ninos" type="number" min="0" required value="${f.ninos}" inputmode="numeric"></label>
      </div>
      <label class="campo">Persona de contacto (voluntario)<input name="responsable" list="dlResp" value="${esc(f.responsable || "")}"></label>
      <datalist id="dlResp">${resps.map((r) => `<option>${esc(r)}</option>`).join("")}</datalist>
      <label class="campo">Teléfono de la familia (opcional)<input name="telefono" type="tel" inputmode="tel" value="${esc(f.telefono || "")}" placeholder="600 000 000"></label>
      <label class="check"><input type="checkbox" name="a_domicilio" ${f.a_domicilio ? "checked" : ""}> Se le lleva la comida a casa</label>
      <label class="campo">Dirección (si es a domicilio)<input name="direccion" value="${esc(f.direccion || "")}"></label>
      <label class="campo">Notas<textarea name="notas" rows="2">${esc(f.notas || "")}</textarea></label>
      ${n ? "" : `<label class="check"><input type="checkbox" name="activa" ${f.activa ? "checked" : ""}> Familia activa (desmarca para darla de baja)</label>
      <div class="card">
        <b>Portal de la familia</b>
        <p class="nota" style="margin-top:4px">Enséñale este QR el viernes: lo escanea con la cámara del móvil, entra en su portal y pulsa «Activar avisos». Así no necesitas su teléfono.</p>
        <div id="qrFam" class="qr"></div>
        <div class="centro"><span class="nota">Código:</span> <span class="codigo">${esc(f.codigo)}</span>${S.push.has(f.id) ? `<div class="meta" style="justify-content:center"><span class="tag ok">${ic("bell")}Avisos activados</span></div>` : ""}</div>
        <button type="button" class="btn sec bloque" id="btnCopiar" style="margin-top:12px;background:var(--papel)">${ic("copy")}Copiar enlace</button>
      </div>`}
      ${n ? "" : `<div class="card"><b>Notas que ha enviado la familia</b><div id="histNotas" class="linea-lista nota" style="margin-top:10px">Cargando…</div></div>`}
      <button class="btn bloque">${n ? "Añadir familia" : "Guardar cambios"}</button>
      <button type="button" class="btn sec bloque" data-cerrar>Cancelar</button>
      ${n ? "" : `<button type="button" class="btn peligro bloque" id="btnBorrar">Eliminar familia y su historial</button>`}
    </form>`);
  if (!n) {
    try { const q = qrcode(0, "M"); q.addData(enlacePortal(f.codigo)); q.make(); $("#qrFam").innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: false }); } catch (err) { console.error(err); }
    sb.from("ig_notas").select("*").eq("familia_id", f.id).order("created_at", { ascending: false }).limit(10).then(({ data }) => {
      const el = $("#histNotas"); if (!el) return;
      el.innerHTML = data && data.length ? data.map((x) => `<div style="color:var(--tinta)">${esc(x.texto)}<div class="nota">${cuando(x.created_at)} · ${x.leida ? "leída" + (x.leida_por ? " por " + esc(x.leida_por) : "") : `<button type="button" class="enlace" data-leida-m="${x.id}">marcar leída</button>`}</div></div>`).join("") : "Todavía no ha enviado ninguna nota.";
      $$("[data-leida-m]").forEach((b) => (b.onclick = async () => { await marcarLeida(+b.dataset.leidaM); b.replaceWith("leída"); }));
    });
    $("#btnCopiar").onclick = async () => { await navigator.clipboard.writeText(enlacePortal(f.codigo)); toast("Enlace copiado"); };
    $("#btnBorrar").onclick = async () => {
      if (!(await confirmar(`¿Eliminar a ${f.nombre} y todo su historial?\n\nSi solo deja de venir, mejor desmarca «Familia activa».`, { si: "Eliminar", peligro: true }))) return;
      const { error } = await sb.from("ig_familias").delete().eq("id", f.id);
      if (!falla(error)) { cerrarModal(); await cargarFamilias(); pintar(); toast("Familia eliminada"); }
    };
  }
  $("#fFam").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const datos = {
      nombre: fd.get("nombre").trim(), adultos: +fd.get("adultos"), ninos: +fd.get("ninos"),
      responsable: fd.get("responsable").trim() || null, telefono: fd.get("telefono").trim() || null,
      a_domicilio: !!fd.get("a_domicilio"), direccion: fd.get("direccion").trim() || null, notas: fd.get("notas").trim() || null,
    };
    if (!n) datos.activa = !!fd.get("activa");
    const { error } = n ? await sb.from("ig_familias").insert(datos) : await sb.from("ig_familias").update(datos).eq("id", f.id);
    if (falla(error)) return;
    cerrarModal(); await cargarFamilias(); pintar(); toast(n ? "Familia añadida" : "Cambios guardados");
  };
}

async function verTodasNotas(filtro, q) {
  let consulta = sb.from("ig_notas").select("*").order("created_at", { ascending: false }).limit(200);
  if (filtro === "sin") consulta = consulta.eq("leida", false);
  if (filtro === "leidas") consulta = consulta.eq("leida", true);
  const { data, error } = await consulta;
  if (falla(error)) return;
  const lista = data.filter((n) => !q || (nomFam(n.familia_id) + " " + n.texto).toLowerCase().includes(q.toLowerCase()));
  const chip = (k, t) => `<button type="button" class="chip ${filtro === k ? "activo" : ""}" data-fn="${k}">${t}</button>`;
  abrirModal(`<h2>Notas de las familias</h2>
    <div class="filtros">${chip("todas", "Todas")}${chip("sin", "Sin leer")}${chip("leidas", "Leídas")}</div>
    <div class="busca">${ic("search")}<input class="buscar" id="qNotas" aria-label="Buscar notas" placeholder="Buscar por familia o texto…" value="${esc(q)}"></div>
    <div class="pila">${lista.map((n) => `<div class="card caja ${n.leida ? "" : "naranja"}">
      <b>${esc(nomFam(n.familia_id))}</b><div>${esc(n.texto)}</div>
      <div class="nota">${cuando(n.created_at)} · ${n.leida ? "leída" + (n.leida_por ? " por " + esc(n.leida_por) : "") : `<button type="button" class="enlace junto" data-ln="${n.id}">marcar leída</button>`}</div>
    </div>`).join("") || `<div class="vacio">No hay notas.</div>`}</div>
    <button type="button" class="btn sec bloque" data-cerrar style="margin-top:14px">Cerrar</button>`);
  $$("[data-fn]").forEach((b) => (b.onclick = () => verTodasNotas(b.dataset.fn, $("#qNotas").value)));
  let t; $("#qNotas").oninput = (e) => { clearTimeout(t); const v = e.target.value; t = setTimeout(() => verTodasNotas(filtro, v).then(() => { const i = $("#qNotas"); i.focus(); i.setSelectionRange(v.length, v.length); }), 350); };
  $$("[data-ln]").forEach((b) => (b.onclick = async () => { await marcarLeida(+b.dataset.ln); verTodasNotas(filtro, $("#qNotas").value); }));
}

/* ---------- HISTORIAL ---------- */
async function pintarHistorial() {
  const fechas = Array.from({ length: 8 }, (_, i) => sumarDias(S.fecha, -7 * (7 - i)));
  const { data, error } = await sb.from("ig_asistencias").select("familia_id,fecha,viene,recogido").gte("fecha", fechas[0]).lte("fecha", fechas[7]);
  if (falla(error)) return;
  const m = {}; data.forEach((a) => (m[a.familia_id + "|" + a.fecha] = a));
  const conDatos = fechas.filter((f) => data.some((a) => a.fecha === f));
  const fams = activas().map((f) => {
    const celdas = fechas.map((d) => m[f.id + "|" + d]);
    let racha = 0;
    for (let i = fechas.length - 1; i >= 0; i--) { if (!conDatos.includes(fechas[i])) continue; if (celdas[i]?.recogido) break; racha++; }
    return { f, celdas, racha, total: celdas.filter((c) => c?.recogido).length };
  });
  const alerta = fams.filter((x) => x.racha >= 3);
  const porViernes = fechas.map((d) => data.filter((a) => a.fecha === d && a.recogido).length), tope = Math.max(...porViernes, 1);
  $("#contenido").innerHTML = `<div class="vista">
    ${portada(`<div class="barras" role="img" aria-label="Bolsas entregadas cada viernes: ${fechas.map((d, i) => `${fechaCorta(d)}, ${porViernes[i]}`).join("; ")}">${fechas.map((d, i) => `<div class="${d === S.fecha ? "es" : ""}" title="${fechaCorta(d)}: ${porViernes[i]} bolsas"><b>${porViernes[i]}</b><i style="height:${(porViernes[i] / tope) * 100}px;--i:${i}"></i>${fechaCorta(d)}</div>`).join("")}</div>
    <p class="frase" style="margin-top:12px">Bolsas entregadas en los últimos ocho viernes: <b>${porViernes.reduce((a, b) => a + b, 0)}</b>.</p>`)}
    <section class="panel">
    ${alerta.length ? `<div class="card sep">${cab("triangle-alert", `${alerta.length} familia${alerta.length > 1 ? "s llevan" : " lleva"} 3 viernes o más sin recoger`, `<b>${alerta.map((x) => esc(x.f.nombre)).join(", ")}.</b> Llama a su contacto para ver qué pasa.`, "rojo")}</div>` : ""}
    <h2 class="sub-sec" style="margin-top:4px">Familia por familia</h2>
    <div class="nota leyenda"><span><i class="pt r">${ic("check")}</i>Recogió</span><span><i class="pt n">${ic("x")}</i>Avisó que no venía</span><span><i class="pt s"></i>Sin datos</span></div>
    <div class="hist-f cab-h" aria-hidden="true"><b></b>${fechas.map((d) => `<span>${fechaCorta(d)}</span>`).join("")}<span>Total</span></div>
    ${fams.map((x) => `<div class="hist-f" data-hist><b>${esc(x.f.nombre)}</b>${x.celdas.map((c, i) => `<span class="pt ${c?.recogido ? "r" : c?.viene === false ? "n" : "s"}" role="img" title="${fechaCorta(fechas[i])}" aria-label="${fechaCorta(fechas[i])}: ${c?.recogido ? "recogió" : c?.viene === false ? "avisó que no venía" : "sin datos"}">${c?.recogido ? ic("check") : c?.viene === false ? ic("x") : ""}</span>`).join("")}<span class="tot">${x.total}</span></div>`).join("")}
    </section></div>`;
  enganchaSelector();
}

/* ---------- EQUIPO ---------- */
function enlaceInv(c) { return new URL("index.html?inv=" + c, location.href).href; }
function mensajeInv(c) { return `Hola 👋 Te invito a ser voluntario de ${C.NOMBRE}.\n\n1. Entra aquí: ${enlaceInv(c)}\n2. Pulsa «Crear cuenta» y elige un usuario y una contraseña (no hace falta email).\n3. Tu código de invitación es: ${c}\n\nEl código vale 7 días y solo sirve una vez.`; }
async function pintarEquipo() {
  const adm = S.yo.es_admin;
  const [{ data, error }, invs] = await Promise.all([
    sb.from("ig_voluntarios").select("*").order("aprobado").order("nombre"),
    adm ? sb.from("ig_invitaciones").select("*").order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
  ]);
  if (falla(error)) return;
  const ahora = new Date();
  const activas = (invs.data || []).filter((i) => !i.usado_at && new Date(i.expira) > ahora);
  const usadas = (invs.data || []).filter((i) => i.usado_at).slice(0, 5);
  $("#contenido").innerHTML = `<div class="vista">
    <section class="portada">
      <h2>Equipo de voluntarios</h2>
      <div class="caras" aria-hidden="true">${data.slice(0, 6).map((v) => `<span class="inicial" style="${tono(v.nombre)}">${iniciales(v.nombre)}</span>`).join("")}${data.length > 6 ? `<span class="inicial" style="--c:var(--mango);--t:var(--mango-tinta)">+${data.length - 6}</span>` : ""}</div>
      <p class="frase">${data.length === 1 ? "<b>1 persona</b> hace" : `<b>${data.length} personas</b> hacen`} posible la ayuda de cada viernes.</p>
    </section>
    <section class="panel">
    ${adm ? `<div class="card pila sep">
      ${cab("user-plus", "Invitar a un voluntario", "La app genera un código de un solo uso que vale 7 días. Con él, la persona crea su cuenta y entra directamente.")}
      <label class="check"><input type="checkbox" id="chkAdm"> Que también sea administrador</label>
      <button class="btn bloque" id="btnGenInv">Generar código</button>
      <div id="invNuevo"></div>
      ${activas.length ? `<div><h3 class="sub-sec" style="margin-top:18px">Códigos sin usar</h3>${activas.map((i) => `<div class="prod"><span class="n"><span class="codigo">${esc(i.codigo)}</span> ${i.hacer_admin ? `<span class="tag ok">Admin</span>` : ""}<div class="nota">Caduca el ${new Date(i.expira).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}</div></span>
        <button class="icono-btn" data-copinv="${esc(i.codigo)}" title="Copiar mensaje" aria-label="Copiar mensaje">${ic("copy")}</button>
        <button class="icono-btn" data-borinv="${esc(i.codigo)}" title="Anular" aria-label="Anular código">${ic("x")}</button></div>`).join("")}</div>` : ""}
      ${usadas.length ? `<div class="nota">Últimos usados: ${usadas.map((i) => `${esc(i.codigo)} → ${esc(i.usado_por || "?")}`).join(" · ")}</div>` : ""}
    </div>` : `<div class="card sep"><p class="nota">Para invitar a alguien, pide a un administrador que genere un código desde esta pestaña.</p></div>`}
    <div class="lista sep">
      ${data.map((v) => `<div>
        <div class="item"><span class="inicial" aria-hidden="true" style="${tono(v.nombre)}">${iniciales(v.nombre)}</span><div class="n"><h3>${esc(v.nombre)}</h3>
          <div class="dato">${esc(v.email || "")}</div>
          <div class="meta">${v.es_admin ? `<span class="tag ok">Admin</span>` : ""}${!v.aprobado ? `<span class="tag aviso">Sin acceso</span>` : ""}</div></div></div>
        ${adm && v.user_id !== S.yo.user_id ? `<div class="item-acc">
          ${!v.aprobado ? `<button class="btn chico" data-ap="${v.user_id}">Dar acceso</button>` : `<button class="btn sec chico" data-adm="${v.user_id}" data-val="${!v.es_admin}">${v.es_admin ? "Quitar admin" : "Hacer admin"}</button>`}
          <button class="btn sec chico" data-clave="${v.user_id}" data-nom="${esc(v.nombre)}" title="Cambiar su contraseña" aria-label="Cambiar la contraseña de ${esc(v.nombre)}">${ic("key-round")}</button>
          <button class="btn peligro chico" data-quitar="${v.user_id}">Quitar</button></div>` : ""}
      </div>`).join("")}
    </div>
    <button class="btn sec bloque sep" id="btnMiClave">${ic("key-round")}Cambiar mi contraseña</button>
    <div class="card pila">
      ${cab("lock", "Contacto para borrar datos", `Si una familia o un voluntario pide que se eliminen sus datos de la app, que llame a <b>${esc(IG_CONFIG.CONTACTO_NOMBRE)}</b>.`)}
      <a class="btn sec bloque" href="tel:${IG_CONFIG.CONTACTO_TEL.replace(/\s/g, "")}">${ic("phone")}${esc(IG_CONFIG.CONTACTO_NOMBRE)} · ${esc(IG_CONFIG.CONTACTO_TEL)}</a>
    </div></section></div>`;
  const upd = async (id, cambios) => { const { error } = await sb.from("ig_voluntarios").update(cambios).eq("user_id", id); if (!falla(error)) pintarEquipo(); };
  $$("[data-ap]").forEach((b) => (b.onclick = () => upd(b.dataset.ap, { aprobado: true })));
  $$("[data-adm]").forEach((b) => (b.onclick = () => upd(b.dataset.adm, { es_admin: b.dataset.val === "true" })));
  $$("[data-quitar]").forEach((b) => (b.onclick = async () => {
    if (!(await confirmar("¿Quitar el acceso a este voluntario?", { si: "Quitar", peligro: true }))) return;
    const { error } = await sb.from("ig_voluntarios").delete().eq("user_id", b.dataset.quitar);
    if (!falla(error)) pintarEquipo();
  }));
  $("#btnMiClave").onclick = pedirNuevaClave;
  $$("[data-clave]").forEach((b) => (b.onclick = () => {
    abrirModal(`<h2>Contraseña nueva para ${esc(b.dataset.nom)}</h2>
      <form id="fClaveVol" class="pila">
        <label class="campo">Contraseña nueva<input name="p" required minlength="6" autocomplete="off"></label>
        <p class="nota">Dísela en persona. Luego puede cambiarla desde Equipo → «Cambiar mi contraseña».</p>
        <button class="btn bloque">Guardar</button>
        <button type="button" class="btn sec bloque" data-cerrar>Cancelar</button>
        <p class="nota centro" id="cvMsg" role="status"></p>
      </form>`);
    $("#fClaveVol").onsubmit = async (e) => {
      e.preventDefault();
      const r = await llamarCuenta({ accion: "clave", user_id: b.dataset.clave, password: e.target.p.value });
      if (r.error) { $("#cvMsg").textContent = r.error; return; }
      cerrarModal(); toast("Contraseña cambiada ✓");
    };
  }));
  if (!adm) return;
  $$("[data-copinv]").forEach((b) => (b.onclick = async () => { await navigator.clipboard.writeText(mensajeInv(b.dataset.copinv)); toast("Mensaje copiado"); }));
  $$("[data-borinv]").forEach((b) => (b.onclick = async () => { const { error } = await sb.from("ig_invitaciones").delete().eq("codigo", b.dataset.borinv); if (!falla(error)) pintarEquipo(); }));
  $("#btnGenInv").onclick = async () => {
    const { data: c, error } = await sb.rpc("ig_crear_invitacion", { p_admin: $("#chkAdm").checked });
    if (falla(error)) return;
    await pintarEquipo();
    $("#invNuevo").innerHTML = `<div class="caja centro">
      <div class="nota">Código nuevo</div><div class="codigo enorme" style="margin:8px 0 14px">${esc(c)}</div>
      <div class="acciones" style="justify-content:center;flex-wrap:wrap">
        <button class="btn sec" id="btnCopInv">${ic("copy")}Copiar mensaje</button>
        <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(mensajeInv(c))}">${ic("message-circle")}Enviar por WhatsApp</a>
      </div></div>`;
    $("#btnCopInv").onclick = async () => { await navigator.clipboard.writeText(mensajeInv(c)); toast("Mensaje copiado"); };
  };
}

sb.auth.onAuthStateChange((ev) => {
  if (ev === "SIGNED_OUT") mostrar("vAcceso");
  if (ev === "PASSWORD_RECOVERY") setTimeout(pedirNuevaClave, 300);
});
$("#btnOlvide").onclick = olvideClave;
arrancar();
