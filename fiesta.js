/* Fiesta de cumpleaños: tarjeta con tarta y animación de confeti, sin librerías.
   La usan «Mi bolsa» (el mismo día del cumpleaños) y el panel (vista previa).
   IG_FIESTA.tarjeta(nombres) da el HTML; IG_FIESTA.enganchar(caja, { clave }) le da vida.
   Con `clave`, el confeti salta solo una vez por clave; después, solo al tocar la tarta. */
window.IG_FIESTA = (() => {
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const azar = (a, b) => a + Math.random() * (b - a);
  const uno = (l) => l[Math.floor(Math.random() * l.length)];
  const sinMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Tarjeta ---------- */
  const COLORES = ["#2f6b4f", "#d9822b", "#e0654f", "#f2c14e", "#4f93bd", "#e88aa8"];
  function banderines() {
    // Cuelgan de una cuerda en curva; cada uno se mece a su ritmo
    const n = 11, y = (x) => 5 + 13 * (1 - ((x - 160) / 160) ** 2);
    return `<svg class="fi-banderines" viewBox="0 0 320 42" aria-hidden="true"><path d="M0 5Q160 31 320 5" fill="none" stroke="#b98a52" stroke-width="1.5"/>${
      Array.from({ length: n }, (_, i) => {
        const x = 15 + i * 29, t = y(x);
        return `<path style="--r:${(i % 4) * -.7}s;transform-origin:${x}px ${t}px" d="M${x - 10} ${t}h20l-10 19z" fill="${COLORES[i % COLORES.length]}"/>`;
      }).join("")}</svg>`;
  }
  const vela = (x, color, i) => `<g>
      <rect x="${x - 3}" y="27" width="6" height="19" rx="2" fill="${color}"/><path d="M${x - 3} 34l6-4M${x - 3} 41l6-4" stroke="#fff" stroke-width="1.6" opacity=".75"/>
      <path class="fi-humo" style="--i:${i}" d="M${x} 24q-5-5 0-10t0-10" fill="none" stroke="#a9a39a" stroke-width="2" stroke-linecap="round"/>
      <g class="fi-llama" style="--i:${i};transform-origin:${x}px 26px"><circle cx="${x}" cy="19" r="9" fill="#ffd36b" opacity=".32"/><path d="M${x} 8c4.5 6 5.5 9 5.5 12a5.5 5.5 0 0 1-11 0c0-3 1-6 5.5-12z" fill="#f39a2d"/><path d="M${x} 15c2 3 2.6 4.5 2.6 6a2.6 2.6 0 0 1-5.2 0c0-1.5.6-3 2.6-6z" fill="#fff0b8"/></g>
    </g>`;
  const tarta = () => `<svg viewBox="0 0 110 108" aria-hidden="true">
      <ellipse cx="55" cy="99" rx="50" ry="6" fill="#e3d3b8"/>
      ${vela(37, "#4f93bd", 0)}${vela(55, "#e0654f", 1)}${vela(73, "#3f8a66", 2)}
      <path d="M24 50q0-6 6-6h50q6 0 6 6v20H24z" fill="#f7d9a8"/>
      <path d="M24 50q0-6 6-6h50q6 0 6 6v5q0 5-5 5t-5-5q0-3-3-3t-3 3v6q0 5-5 5t-5-5v-5q0-3-3-3t-3 3v3q0 5-5 5t-5-5v-4q0-3-3-3t-3 3v4q0 5-5 5t-5-5z" fill="#fff"/>
      <path d="M11 74q0-6 6-6h76q6 0 6 6v18q0 6-6 6H17q-6 0-6-6z" fill="#e88aa8"/>
      <path d="M11 74q0-6 6-6h76q6 0 6 6v3q-5.5 7-11 0-5.5 7-11 0-5.5 7-11 0-5.5 7-11 0-5.5 7-11 0-5.5 7-11 0-5.5 7-11 0-5.5 7-11 0z" fill="#fff6e6"/>
      <g fill="#fff6e6"><circle cx="22" cy="90" r="2.5"/><circle cx="38.5" cy="90" r="2.5"/><circle cx="71.5" cy="90" r="2.5"/><circle cx="88" cy="90" r="2.5"/></g>
      <path d="M55 94.5c-8-5-6.5-10-3-10 1.7 0 3 1.6 3 1.6s1.3-1.6 3-1.6c3.5 0 5 5-3 10z" fill="#b8463a"/>
    </svg>`;
  const lista = (n) => (n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + (/^h?i(?!e)/i.test(n[n.length - 1]) ? " e " : " y ") + n[n.length - 1]);
  const tarjeta = (nombres) => `<div class="card fiesta">
      ${banderines()}
      <div class="fi-fila">
        <button type="button" class="fi-tarta" aria-label="Soplar las velas">${tarta()}</button>
        <div class="fi-texto">
          <div class="fi-hoy">Hoy es el cumple de</div>
          <div class="fi-nombre"${lista(nombres).length > 18 ? ` style="font-size:20px"` : ""}>${esc(lista(nombres))}</div>
          <div class="fi-pista">¡Muchas felicidades!<br>Toca la tarta y sopla las velas.</div>
        </div>
      </div>
    </div>`;

  const css = document.createElement("style");
  css.textContent = `
    .card.fiesta.fiesta{position:relative;overflow:hidden;padding:0 14px 14px;text-align:left;border-color:#f0c9a0;background:radial-gradient(circle at 22% 70%,#ffe9bd 0,transparent 46%),linear-gradient(160deg,#fff7ea,#fdeaf0)}
    .fi-banderines{display:block;width:calc(100% + 28px);margin:0 -14px;overflow:visible}
    .fi-banderines path+path{animation:fi-mecer 2.8s ease-in-out var(--r) infinite alternate}
    .fi-fila{display:flex;align-items:center;gap:10px}
    .fi-tarta{flex:none;width:106px;padding:0;border:0;background:none;cursor:pointer;border-radius:16px;transition:transform .15s}
    .fi-tarta svg{display:block;width:100%;overflow:visible}
    .fi-tarta:active{transform:scale(.94)}
    .fi-tarta:focus-visible{outline:3px solid var(--verde);outline-offset:2px}
    .fi-texto{flex:1;min-width:0}
    .fi-hoy{font-weight:700;color:#8a4d12;font-size:14px}
    .fi-nombre{font-weight:800;font-size:26px;line-height:1.15;color:#a03457;overflow-wrap:anywhere;text-wrap:balance}
    .fi-pista{margin-top:5px;font-size:14px;line-height:1.35;color:var(--tinta)}
    .fi-llama{animation:fi-arder .9s ease-in-out calc(var(--i)*-.37s) infinite alternate}
    .fi-humo{opacity:0}
    .fi-soplada .fi-llama{animation:none;transform:scale(0) skewX(30deg);opacity:0;transition:transform .22s ease-in calc(var(--i)*.09s),opacity .22s calc(var(--i)*.09s)}
    .fi-soplada .fi-humo{animation:fi-humo 1.5s ease-out calc(var(--i)*.09s + .18s) both}
    .fi-entrada .fi-tarta{animation:fi-saltar .7s cubic-bezier(.3,1.6,.5,1) both}
    .fi-entrada .fi-nombre{animation:fi-saltar .6s cubic-bezier(.3,1.5,.5,1) .15s both}
    .fi-lienzo{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:55}
    @keyframes fi-mecer{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
    @keyframes fi-arder{from{transform:scale(1,.94) skewX(-3deg)}50%{transform:scale(.93,1.06) skewX(2deg)}to{transform:scale(1.04,.98) skewX(4deg)}}
    @keyframes fi-humo{0%{opacity:0;transform:translateY(6px)}25%{opacity:.8}100%{opacity:0;transform:translateY(-14px)}}
    @keyframes fi-saltar{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
    @media(prefers-reduced-motion:reduce){.fiesta *{animation:none!important;transition:none!important}}`;
  document.head.appendChild(css);

  /* ---------- Confeti, serpentinas y globos ---------- */
  // [cara, reverso]: el papel cambia de tono al girar
  const PAPEL = [["#2f6b4f", "#1f4a36"], ["#58a37d", "#3f8a66"], ["#d9822b", "#a85f18"], ["#e0654f", "#b8463a"], ["#4f93bd", "#2e6a8e"], ["#e88aa8", "#c2607f"]];
  const DORADO = ["#f2c14e", "#c78f1e"];
  const CORAZON = new Path2D("M0 5C-8 0-6.5-5-3-5-1.3-5 0-3.4 0-3.4S1.3-5 3-5C6.5-5 8 0 0 5Z");
  // Móvil modesto: menos piezas y menos resolución
  const modesto = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4;
  const escala = () => Math.min(devicePixelRatio || 1, modesto ? 1.5 : 2);
  const FRENO = 3.2, PESO = 560; // el papel sale disparado, frena enseguida y cae flotando

  let lienzo = null, ctx, W, H, D, piezas = [], cintas = [], globos = [], antes, lentos, cuadros;

  function medir() {
    D = escala(); W = innerWidth; H = innerHeight;
    lienzo.width = W * D; lienzo.height = H * D;
  }
  // Se apunta a un destino: así el confeti llena la pantalla en vez de amontonarse
  function papel(x, y, dx, dy, espera = 0) {
    const s = azar(.8, 1.4), dorado = Math.random() < .2;
    const forma = Math.random();
    piezas.push({ x, y, vx: (dx - x) * FRENO, vy: (dy - y) * FRENO - PESO / FRENO, s, espera, vida: 0,
      forma: forma < .5 ? "papel" : forma < .72 ? "tira" : forma < .88 ? "punto" : "corazon",
      color: dorado ? DORADO : uno(PAPEL), dorado, giro: azar(0, 6.28), vgiro: azar(-5, 5), vuelta: azar(0, 6.28), vvuelta: azar(6, 13), vaiven: azar(15, 45) });
  }
  function cinta(x, y, dx, dy, espera = 0) {
    cintas.push({ vx: (dx - x) * 2.6, vy: (dy - y) * 2.6 - 90, espera, vida: 0, fase: azar(0, 6), color: uno(PAPEL),
      puntos: Array.from({ length: 26 }, () => ({ x, y })) });
  }
  function dibujarGlobo([claro, oscuro]) {
    const c = document.createElement("canvas"); c.width = 64 * D; c.height = 84 * D;
    const g = c.getContext("2d"); g.scale(D, D);
    const luz = g.createRadialGradient(23, 22, 3, 32, 34, 38);
    luz.addColorStop(0, "#fff"); luz.addColorStop(.22, claro); luz.addColorStop(1, oscuro);
    g.fillStyle = luz;
    g.beginPath(); g.moveTo(32, 74); g.bezierCurveTo(8, 58, 4, 42, 4, 31); g.arc(32, 31, 28, Math.PI, 0); g.bezierCurveTo(60, 42, 56, 58, 32, 74); g.fill();
    g.beginPath(); g.moveTo(32, 72); g.lineTo(27, 80); g.quadraticCurveTo(32, 77.5, 37, 80); g.fill();
    g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(20, 21, 4.5, 8, .55, 0, 7); g.fill();
    return c;
  }
  function globo(x, espera, i) {
    globos.push({ x, y: H + 60, s: azar(.8, 1.1), v: azar(.25, .32) * H, espera, vida: 0, fase: azar(0, 6), img: dibujarGlobo(PAPEL[(i * 2 + 3) % PAPEL.length]) });
  }

  function abrirLienzo() {
    if (lienzo) return;
    lienzo = document.createElement("canvas"); lienzo.className = "fi-lienzo no-print"; lienzo.setAttribute("aria-hidden", "true");
    document.body.appendChild(lienzo);
    ctx = lienzo.getContext("2d"); medir();
    piezas = []; cintas = []; globos = []; antes = null; lentos = cuadros = 0;
    addEventListener("resize", medir);
    requestAnimationFrame(cuadro);
  }
  function cerrarLienzo() { removeEventListener("resize", medir); lienzo.remove(); lienzo = null; }

  // Dos cañones desde las esquinas de abajo, y globos por los lados para no tapar el centro
  function granFiesta() {
    if (sinMovimiento()) return;
    abrirLienzo();
    if (piezas.length > 230) return; // ya hay una en marcha
    const n = modesto ? 40 : 88;
    [[-10, 0], [W + 10, .12]].forEach(([x, esp], lado) => {
      for (let i = 0; i < n; i++) papel(x, H * .92, W * (lado ? azar(.12, 1) : azar(0, .88)), H * azar(-.05, .62), esp + azar(0, .07) + (i % 3 === 2 ? .75 : 0));
      for (let i = 0; i < 3; i++) cinta(x, H * .92, W * (lado ? azar(.3, .85) : azar(.15, .7)), H * azar(.02, .38), esp + i * .11);
    });
    [.09, .9, .2, .8, .05].slice(0, modesto ? 3 : 5).forEach((x, i) => globo(W * x, .25 + i * .38, i));
  }
  function sorpresa(x, y) {
    if (sinMovimiento()) return;
    abrirLienzo();
    if (piezas.length > 260) return; // por si tocan sin parar
    for (let i = 0; i < (modesto ? 30 : 54); i++) {
      const a = azar(-2.9, -.24), r = azar(70, Math.min(W * .75, 330));
      papel(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, azar(0, .05));
    }
    [-2.2, -1.5, -.8].forEach((a) => cinta(x, y, x + Math.cos(a) * 190, y + Math.sin(a) * 210));
  }

  function cuadro(ahora) {
    if (!lienzo) return;
    const real = antes == null ? 16 : ahora - antes; antes = ahora;
    const dt = Math.min(real, 34) / 1000;
    // Si el móvil no llega, se quita la mitad del papel sobre la marcha
    if (++cuadros <= 40 && real > 30 && real < 500 && ++lentos === 12) piezas = piezas.filter((_, i) => i % 2);
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H);
    globos = globos.filter((g) => pintarGlobo(g, dt));
    cintas = cintas.filter((c) => pintarCinta(c, dt));
    piezas = piezas.filter((p) => pintarPapel(p, dt));
    ctx.globalAlpha = 1;
    if (piezas.length || cintas.length || globos.length) requestAnimationFrame(cuadro); else cerrarLienzo();
  }
  const espera = (o, dt) => { if (o.espera > 0) { o.espera -= dt; return true; } o.vida += dt; return false; };
  const apagar = (o, desde) => (ctx.globalAlpha = Math.max(0, Math.min(1, (desde - o.vida) / .8)));

  function pintarPapel(p, dt) {
    if (espera(p, dt)) return true;
    const f = Math.exp(-FRENO * dt);
    p.vx *= f; p.vy = p.vy * f + PESO * (.3 + p.s * .65) * dt;
    p.vuelta += p.vvuelta * dt; p.giro += p.vgiro * dt * .5;
    p.x += (p.vx + Math.sin(p.vuelta * .4) * p.vaiven) * dt; p.y += p.vy * dt;
    if (p.y > H + 20 || p.vida > 5.8) return false;
    apagar(p, 5.8);
    const cara = Math.cos(p.vuelta), c = Math.cos(p.giro) * p.s * D, s = Math.sin(p.giro) * p.s * D, k = Math.abs(cara) < .12 ? .12 : cara;
    ctx.setTransform(c, s, -s * k, c * k, p.x * D, p.y * D);
    ctx.fillStyle = p.color[cara > 0 ? 0 : 1];
    if (p.dorado && cara > .82) ctx.fillStyle = "#fff3c4"; // destello del papel metalizado
    if (p.forma === "papel") ctx.fillRect(-4.5, -6.5, 9, 13);
    else if (p.forma === "tira") ctx.fillRect(-2, -9, 4, 18);
    else if (p.forma === "punto") { ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 6.29); ctx.fill(); }
    else { ctx.scale(1.25, 1.25); ctx.fill(CORAZON); }
    return true;
  }
  function pintarCinta(c, dt) {
    if (espera(c, dt)) return true;
    const f = Math.exp(-2.6 * dt), q = c.puntos;
    c.vx *= f; c.vy = c.vy * f + 420 * dt;
    q[0].x += (c.vx + Math.sin(c.vida * 4 + c.fase) * 40) * dt; q[0].y += c.vy * dt;
    // El resto sigue a la cabeza como una cuerda
    for (let i = 1; i < q.length; i++) {
      const dx = q[i].x - q[i - 1].x, dy = q[i].y - q[i - 1].y, l = Math.hypot(dx, dy);
      if (l > 5) { q[i].x = q[i - 1].x + dx / l * 5; q[i].y = q[i - 1].y + dy / l * 5; }
    }
    if (q[q.length - 1].y > H + 20 && q[0].y > H + 20 || c.vida > 5.6) return false;
    apagar(c, 5.6);
    ctx.setTransform(D, 0, 0, D, 0, 0);
    // Se riza: cada tramo enseña la cara o el reverso
    const borde = q.map((p, i) => {
      const o = q[Math.min(i + 1, q.length - 1)], r = q[Math.max(i - 1, 0)], dx = o.x - r.x, dy = o.y - r.y, l = Math.hypot(dx, dy) || 1;
      const a = i * .62 + c.vida * 7 + c.fase, lado = Math.sin(a) * 6 * Math.min(1, i / 4), an = 3.6 * Math.cos(a);
      const cx = p.x - dy / l * lado, cy = p.y + dx / l * lado;
      return { x1: cx, y1: cy - an - 1, x2: cx, y2: cy + an + 1, cara: an > 0 };
    });
    for (let i = 1; i < borde.length; i++) {
      const a = borde[i - 1], b = borde[i];
      ctx.fillStyle = ctx.strokeStyle = c.color[b.cara ? 0 : 1]; ctx.lineWidth = .6;
      ctx.beginPath(); ctx.moveTo(a.x1, a.y1); ctx.lineTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.lineTo(a.x2, a.y2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    return true;
  }
  function pintarGlobo(g, dt) {
    if (espera(g, dt)) return true;
    g.y -= g.v * dt;
    if (g.y < -190) return false;
    const x = g.x + Math.sin(g.vida * 1.5 + g.fase) * 12, inc = Math.cos(g.vida * 1.5 + g.fase) * .1;
    ctx.globalAlpha = 1;
    ctx.setTransform(D * g.s, 0, 0, D * g.s, x * D, g.y * D); ctx.rotate(inc);
    ctx.strokeStyle = "rgba(90,80,70,.55)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, 46);
    for (let i = 1; i <= 10; i++) ctx.lineTo(Math.sin(i * .7 - g.vida * 3) * i * .7, 46 + i * 9);
    ctx.stroke();
    ctx.drawImage(g.img, -32, -34, 64, 84);
    return true;
  }

  /* ---------- Vida de la tarjeta ---------- */
  let vista = null; // por si el navegador no deja guardar
  const yaVista = (k) => { try { return localStorage.getItem("ig_fiesta") === k; } catch { return vista === k; } };
  const marcar = (k) => { vista = k; try { localStorage.setItem("ig_fiesta", k); } catch {} };

  function enganchar(caja, { clave } = {}) {
    const t = caja.querySelector(".fiesta"); if (!t) return;
    const boton = t.querySelector(".fi-tarta");
    let encender;
    boton.onclick = () => {
      clearTimeout(encender);
      t.classList.add("fi-soplada");
      const r = boton.getBoundingClientRect();
      sorpresa(r.left + r.width / 2, r.top + r.height * .25);
      encender = setTimeout(() => t.classList.remove("fi-soplada"), 3500);
    };
    if (clave && yaVista(clave)) return;
    // Empieza cuando la tarjeta se ve, no mientras se leen los avisos de encima
    const ojo = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      ojo.disconnect();
      if (clave) { if (yaVista(clave)) return; marcar(clave); }
      t.classList.add("fi-entrada");
      granFiesta();
    }, { threshold: .6 });
    ojo.observe(t);
  }
  return { tarjeta, enganchar };
})();
