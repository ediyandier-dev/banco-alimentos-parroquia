/* Botón «Actualizar» del portal de familias y del panel.
   No hay ningún número de versión que subir: compara los archivos con los que se abrió esta página
   (los que usó el navegador, de su caché) con los que hay publicados ahora.
   Cada página puede avisar también de datos nuevos con window.IG_DATOS = { hayCambios, recargar }. */
(() => {
  const CADA = 2 * 60 * 1000, MINIMO = 15 * 1000, ESPERA = 15 * 1000;
  const paginaInicial = location.href.split("#")[0];
  // Los códigos y enlaces de esta página, tal como se abrió. Si a la publicada le falta alguno aquí, esta es vieja:
  // así se nota aunque el navegador haya guardado la página de una forma que no se puede consultar.
  const piezas = (doc) => [...doc.querySelectorAll('script,link[rel="stylesheet"]')].map((e) => e.getAttribute("src") || e.getAttribute("href") || e.textContent);
  const abiertas = new Set(piezas(document));
  const esVieja = (html) => piezas(new DOMParser().parseFromString(html, "text/html")).some((x) => !abiertas.has(x));
  // La dirección cambia sin recargar (?c=código), así que se mira siempre la que cargaría el botón
  const archivos = (pagina) => [pagina, ...[...document.querySelectorAll('script[src],link[rel="stylesheet"]')]
    .map((e) => e.src || e.href).filter((u) => new URL(u).origin === location.origin)];
  // Al dormirse el móvil, una petición puede quedarse sin respuesta para siempre: se corta a los 15 segundos
  const conLimite = (promesa) => {
    let t;
    return Promise.race([promesa, new Promise((_, no) => (t = setTimeout(() => no(new Error("Sin respuesta")), ESPERA)))]).finally(() => clearTimeout(t));
  };
  const leer = (pagina, cache) => {
    const corte = new AbortController();
    // Sin cancelarla, la petición colgada bloquearía las siguientes al mismo archivo
    return conLimite(leerArchivos(pagina, cache, corte.signal)).finally(() => corte.abort());
  };
  const leerArchivos = async (pagina, cache, signal) => {
    const textos = await Promise.all(archivos(pagina).map(async (u) => {
      const r = await fetch(u, { cache, signal });
      if (!r.ok) throw new Error(`${r.status} ${u}`);
      return r.text();
    }));
    // Una wifi con página de acceso responde otra cosa: no es una versión nueva
    if (!textos[0].includes("actualizar.js")) throw new Error("Respuesta que no es la app");
    return { huella: huella(textos.join("\0")), vieja: esVieja(textos[0]) };
  };
  const huella = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h + "-" + t.length; };
  const guardar = (k, v) => { try { sessionStorage.setItem(k, v); } catch {} };
  const sacar = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };

  let abierta = null, tipo = null, ultima = 0, mirando = false, barra = null, reloj;

  async function mirar() {
    if (mirando) return;
    if (document.hidden) return programar(CADA);
    const falta = ultima + MINIMO - Date.now();
    if (falta > 0) return programar(falta);
    mirando = true; ultima = Date.now();
    let version = false, datos = false, fallo = false;
    try {
      abierta ??= await leer(paginaInicial, "force-cache");
      const publicada = await leer(location.href.split("#")[0], "no-cache");
      // Recién pulsado para esa misma versión: no volver a pedírselo enseguida
      const [pedida, cuando] = (sacar("ig_version_pedida") || "").split("|");
      version = (publicada.vieja || publicada.huella !== abierta.huella) && !(pedida === publicada.huella && Date.now() - cuando < 10 * 60 * 1000);
    } catch (e) { fallo = true; version = tipo === "version"; console.warn("No se ha podido mirar si hay versión nueva", e); }
    try { datos = !version && !!(await conLimite(Promise.resolve(window.IG_DATOS?.hayCambios()))); }
    catch (e) { fallo = true; datos = tipo === "datos"; console.warn("No se ha podido mirar si hay datos nuevos", e); }
    mirando = false;
    mostrar(version ? "version" : datos ? "datos" : null);
    // Al volver a la app, la red del móvil tarda un poco: si falla, se repite enseguida
    programar(fallo ? MINIMO : CADA);
  }
  function programar(ms) { clearTimeout(reloj); reloj = setTimeout(mirar, ms); }

  function mostrar(nuevo) {
    if (nuevo === tipo) return;
    tipo = nuevo;
    barra?.remove(); barra = null;
    document.body.classList.toggle("con-actualizar", !!tipo);
    if (!tipo) return;
    barra = document.createElement("div");
    barra.className = "actualizar no-print"; barra.setAttribute("role", "status");
    barra.innerHTML = `<span></span><button type="button">Actualizar</button>`;
    texto(tipo === "version" ? "La app tiene mejoras. Toca el botón:" : "Hay novedades. Toca el botón:");
    barra.querySelector("button").onclick = pulsar;
    document.body.appendChild(barra);
  }
  const texto = (t) => (barra.querySelector("span").textContent = t);

  // La contraseña que pone el propio navegador tampoco cuenta
  const rellenadoSolo = (c) => { try { return c.matches(":autofill"); } catch { return false; } };
  // Lo que se guarda solo (data-guardado) no cuenta como texto a medias
  const aMedias = () => [...document.querySelectorAll("input,textarea")].some((c) =>
    c.offsetParent && !("guardado" in c.dataset) && !["checkbox", "radio", "hidden"].includes(c.type) && c.value !== c.defaultValue && !rellenadoSolo(c));

  async function pulsar() {
    const b = barra.querySelector("button");
    if (aMedias() && !b.dataset.seguro) {
      b.dataset.seguro = "1"; b.textContent = "Sí, actualizar";
      return texto("Tienes algo escrito sin guardar. Si actualizas, se borra.");
    }
    b.disabled = true; b.textContent = "Actualizando…";
    try {
      if (tipo === "datos") { await window.IG_DATOS.recargar(); return mostrar(null); }
      // Renueva la caché del navegador antes de recargar para no volver a abrir los archivos viejos
      const pedida = await leer(location.href.split("#")[0], "reload");
      guardar("ig_version_pedida", pedida.huella + "|" + Date.now()); guardar("ig_actualizada", "1");
      window.dispatchEvent(new Event("ig:antes-de-actualizar"));
      location.reload();
    } catch (e) {
      console.error(e);
      if (!barra) return;
      b.disabled = false; b.textContent = "Actualizar"; delete b.dataset.seguro;
      texto("No hay conexión. Toca otra vez en un momento.");
    }
  }

  const css = document.createElement("style");
  css.textContent = `
    .actualizar{position:fixed;left:0;right:0;bottom:env(safe-area-inset-bottom);z-index:40;max-width:520px;margin:0 auto;display:grid;gap:10px;background:#fff;color:var(--tinta);border:4px solid var(--tinta);padding:14px;font-size:20px;font-weight:700;line-height:1.3;text-align:center}
    .actualizar button{width:100%;border:0;padding:14px;min-height:72px;font-size:28px;font-weight:800;background:var(--tinta);color:var(--amarillo);cursor:pointer}
    @media(max-width:959px){body:has(#vApp:not(.oculto),.portal) .actualizar{bottom:calc(68px + env(safe-area-inset-bottom))}}
    .con-actualizar{padding-bottom:160px}
    .con-actualizar .toast{bottom:calc(250px + env(safe-area-inset-bottom))}`;
  document.head.appendChild(css);

  if (sacar("ig_actualizada")) {
    try { sessionStorage.removeItem("ig_actualizada"); } catch {}
    const ok = document.createElement("div"); ok.className = "toast"; ok.innerHTML = (typeof ic === "function" ? ic("check") : "") + "<span>App actualizada</span>";
    document.body.appendChild(ok); setTimeout(() => ok.remove(), 2800);
  }
  addEventListener("load", mirar);
  document.addEventListener("visibilitychange", mirar);
  // En la app instalada de iPhone no siempre llega visibilitychange
  for (const e of ["pageshow", "focus", "online"]) addEventListener(e, mirar);
})();
