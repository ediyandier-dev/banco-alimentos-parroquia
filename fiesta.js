/* Fiesta de cumpleaños: tarjeta con tarta y animación de confeti, sin librerías.
   La usan, el mismo día del cumpleaños, «Mi bolsa» y el panel, que además tiene vista previa.
   IG_FIESTA.tarjeta(nombres) da el HTML; IG_FIESTA.enganchar(caja, { clave }) le da vida.
   Con `clave`, el confeti salta una vez cada vez que se abre la app, aunque la pantalla se repinte.
   IG_FIESTA.reabrir() cuenta como abrirla otra vez: después hay que llamar a enganchar. */
window.IG_FIESTA = (() => {
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const azar = (a, b) => a + Math.random() * (b - a);
  const uno = (l) => l[Math.floor(Math.random() * l.length)];
  const sinMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Tarjeta ---------- */
  const COLORES = ["#ffd60a", "#111", "#fff"];
  function banderines() {
    // Cuelgan de una cuerda en curva; cada uno se mece a su ritmo
    const n = 11, y = (x) => 5 + 13 * (1 - ((x - 160) / 160) ** 2);
    return `<svg class="fi-banderines" viewBox="0 0 320 42" aria-hidden="true"><path d="M0 5Q160 31 320 5" fill="none" stroke="#111" stroke-width="2.5"/>${
      Array.from({ length: n }, (_, i) => {
        const x = 15 + i * 29, t = y(x);
        return `<path style="--r:${(i % 4) * -.7}s;transform-origin:${x}px ${t}px" d="M${x - 10} ${t}h20l-10 19z" fill="${COLORES[i % COLORES.length]}"/>`;
      }).join("")}</svg>`;
  }
  const vela = (x, i) => `<g>
      <path d="M${x - 4} 25h8v22h-8z" fill="#fff" stroke="#111" stroke-width="2.5"/><path d="M${x - 4} 36l8-6M${x - 4} 44l8-6" stroke="#111" stroke-width="2.5"/>
      <path class="fi-humo" style="--i:${i}" d="M${x} 22q-5-5 0-10t0-10" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
      <g class="fi-llama" style="--i:${i};transform-origin:${x}px 24px"><path d="M${x} 4c5 7 6.5 10 6.5 13.5a6.5 6.5 0 0 1-13 0C${x - 6.5} 14 ${x - 5} 11 ${x} 4z" fill="#ffd60a" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/></g>
    </g>`;
  const tarta = () => `<svg viewBox="0 0 110 108" aria-hidden="true">
      ${vela(35, 0)}${vela(55, 1)}${vela(75, 2)}
      <g stroke="#111" stroke-width="3" stroke-linejoin="round">
        <path d="M24 46h62v26H24z" fill="#ffd60a"/>
        <path d="M24 46h62v8q0 5-5 5t-5-5q0-3-3-3t-3 3v5q0 5-5 5t-5-5v-4q0-3-3-3t-3 3v2q0 5-5 5t-5-5v-3q0-3-3-3t-3 3v4q0 5-5 5t-5-5z" fill="#fff"/>
        <path d="M10 71h90v28H10z" fill="#ffd60a"/>
        <path d="M10 71h90v6q-5.6 8-11.2 0-5.7 8-11.3 0-5.6 8-11.2 0-5.7 8-11.3 0-5.6 8-11.2 0-5.7 8-11.3 0-5.6 8-11.2 0-5.7 8-11.3 0z" fill="#fff"/>
        <path d="M2 100h106" stroke-width="7"/>
      </g>
      <path d="M55 96c-8-5-6.5-10-3-10 1.7 0 3 1.6 3 1.6s1.3-1.6 3-1.6c3.5 0 5 5-3 10z" fill="#d02812"/>
      <g fill="#111"><circle cx="24" cy="90" r="2.6"/><circle cx="39" cy="90" r="2.6"/><circle cx="71" cy="90" r="2.6"/><circle cx="86" cy="90" r="2.6"/></g>
    </svg>`;
  const lista = (n) => (n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + (/^h?i(?!e)/i.test(n[n.length - 1]) ? " e " : " y ") + n[n.length - 1]);
  // El nombre llena el ancho: --l es su largo. Si son muchos, pasa a varias líneas
  const tarjeta = (nombres) => { const n = lista(nombres); return `<div class="card fiesta">
      ${banderines()}
      <div class="fi-dentro">
        <div class="fi-hoy">Hoy es el cumple de</div>
        <div class="fi-nombre ${n.length > 16 ? "varios" : ""}" style="--l:${Math.max(n.length, 3)}">${esc(n)}</div>
        <div class="fi-fila">
          <div class="fi-pista"><b>¡Muchas felicidades!</b>Toca la tarta y sopla las velas.</div>
          <button type="button" class="fi-tarta" aria-label="Soplar las velas">${tarta()}</button>
        </div>
      </div>
    </div>`; };

  const css = document.createElement("style");
  css.textContent = `
    .card.fiesta.fiesta{position:relative;overflow:hidden;padding:0 18px 14px;text-align:left;background:var(--rojo);color:#fff}
    .fi-banderines{display:block;width:calc(100% + 36px);max-width:none;margin:0 -18px}
    .fi-banderines path+path{animation:fi-mecer 2.8s ease-in-out var(--r) infinite alternate}
    .fi-dentro{container-type:inline-size}
    .fi-hoy{font-weight:750;font-size:19px;line-height:1.2;margin-top:4px}
    .fi-nombre{font-weight:900;font-stretch:62%;letter-spacing:-.02em;line-height:.88;white-space:nowrap;font-size:min(128px,calc(100cqw/(var(--l)*.4)));color:var(--amarillo);transform-origin:0 60%;margin-top:4px}
    @supports not (width:1cqw){.fi-nombre{font-size:min(128px,calc(80vw/(var(--l)*.4)))}}
    .fi-nombre.varios{white-space:normal;font-size:46px;line-height:1;text-wrap:balance;overflow-wrap:anywhere}
    .fi-fila{display:flex;align-items:center;gap:14px;margin-top:4px}
    .fi-pista{flex:1;min-width:0;font-size:17px;font-weight:600;line-height:1.25}
    .fi-pista b{display:block;font-size:25px;font-weight:850;font-stretch:78%;line-height:1;margin-bottom:5px}
    .fi-tarta{flex:none;width:132px;padding:0;border:0;background:none;cursor:pointer;transition:transform .15s}
    .fi-tarta svg{display:block;width:100%;overflow:visible}
    .fi-tarta:active{transform:scale(.94)}
    .fi-tarta:focus-visible{outline:4px solid var(--amarillo);outline-offset:2px}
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
  const PAPEL = [["#e8321a", "#a51c08"], ["#111", "#4c4a43"], ["#fff", "#d9d5c6"], ["#1f8a4c", "#125c31"], ["#e8321a", "#a51c08"], ["#fff", "#d9d5c6"]];
  const DORADO = ["#ffd60a", "#c79a00"];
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
    const s = azar(1.05, 1.8), dorado = Math.random() < .2;
    const forma = Math.random();
    piezas.push({ x, y, vx: (dx - x) * FRENO, vy: (dy - y) * FRENO - PESO / FRENO, s, espera, vida: 0,
      forma: forma < .5 ? "papel" : forma < .72 ? "tira" : forma < .88 ? "punto" : "corazon",
      color: dorado ? DORADO : uno(PAPEL), dorado, giro: azar(0, 6.28), vgiro: azar(-5, 5), vuelta: azar(0, 6.28), vvuelta: azar(6, 13), vaiven: azar(15, 45) });
  }
  function cinta(x, y, dx, dy, espera = 0) {
    cintas.push({ vx: (dx - x) * 2.6, vy: (dy - y) * 2.6 - 90, espera, vida: 0, fase: azar(0, 6), color: uno(PAPEL),
      puntos: Array.from({ length: 26 }, () => ({ x, y })) });
  }
  function dibujarGlobo([claro]) {
    const c = document.createElement("canvas"); c.width = 64 * D; c.height = 84 * D;
    const g = c.getContext("2d"); g.scale(D, D);
    // Plano y con el borde negro, como el resto del cartel
    g.fillStyle = claro; g.strokeStyle = claro === "#111" ? "#fff" : "#111"; g.lineWidth = 3; g.lineJoin = "round";
    g.beginPath(); g.moveTo(32, 71); g.lineTo(27, 80); g.lineTo(37, 80); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(32, 73); g.bezierCurveTo(9, 58, 5, 42, 5, 31); g.arc(32, 31, 27, Math.PI, 0); g.bezierCurveTo(59, 42, 55, 58, 32, 73); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = claro === "#fff" ? "#ffd60a" : "#fff"; g.beginPath(); g.ellipse(20, 22, 4, 8, .55, 0, 7); g.fill();
    return c;
  }
  function globo(x, espera, i) {
    globos.push({ x, y: H + 60, s: azar(.8, 1.1), v: azar(.25, .32) * H, espera, vida: 0, fase: azar(0, 6), img: dibujarGlobo(PAPEL[i % 4]) });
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
    ctx.strokeStyle = "#111"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 46);
    for (let i = 1; i <= 10; i++) ctx.lineTo(Math.sin(i * .7 - g.vida * 3) * i * .7, 46 + i * 9);
    ctx.stroke();
    ctx.drawImage(g.img, -32, -34, 64, 84);
    return true;
  }

  /* ---------- Vida de la tarjeta ---------- */
  let lanzada = null; // en memoria: al abrir la app de nuevo, vuelve a saltar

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
    if (clave && lanzada === clave) return;
    if (clave) lanzada = clave;
    t.classList.remove("fi-entrada"); void t.offsetWidth; // para repetir la entrada
    t.classList.add("fi-entrada");
    granFiesta();
  }
  return { tarjeta, enganchar, reabrir: () => (lanzada = null) };
})();
