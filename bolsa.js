/* Dibujo de la bolsa de comida, propio y sin imágenes. Con la clase «llena» los alimentos asoman; sin ella, se guardan.
   IG_BOLSA(llena) da el HTML. Los colores y el movimiento están en styles.css. */
const IG_BOLSA = (llena = false) => {
  const cosas = [
    `<g transform="rotate(-15 106 120)"><rect x="86" y="22" width="40" height="190" rx="20" fill="#e2a458"/><path d="M94 58l24-12M94 86l24-12M94 114l24-12" stroke="#f8d9a4" stroke-width="7" stroke-linecap="round"/></g>`,
    `<g><path d="M136 70h56v140h-56z" fill="#f5fbff"/><path d="M136 70l11-24h34l11 24z" fill="#cfe4f2"/><path d="M147 34h34v13h-34z" fill="#3f86b5"/><path d="M136 92h56v34h-56z" fill="#3f86b5"/><path d="M164 98c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14z" fill="#fff"/></g>`,
    `<g transform="rotate(15 218 140)"><path d="M216 92c-16-18-14-34-8-46 6 12 8 26 8 46zM219 92c0-24 4-40 12-50 3 16-1 34-12 50zM221 94c8-16 18-24 30-26-4 14-14 24-30 26z" fill="#58b27a"/><path d="M200 98q18-14 38 0-1 66-18 112-18-46-20-112z" fill="#f2873a"/><path d="M203 118h14M222 134h13M207 148h12" stroke="#c9601c" stroke-width="4" stroke-linecap="round"/></g>`,
    `<g fill="#58b27a"><circle cx="92" cy="140" r="22"/><circle cx="116" cy="128" r="22"/><circle cx="138" cy="142" r="20"/><path d="M92 158q6-24 0-34M116 158q2-28 0-44M138 158q-4-20 0-30" fill="none" stroke="#a6e0bb" stroke-width="4" stroke-linecap="round"/></g>`,
    `<g><circle cx="196" cy="138" r="25" fill="#d8473a"/><path d="M196 116q0-10 7-16" fill="none" stroke="#6b3a1c" stroke-width="4" stroke-linecap="round"/><path d="M203 104q12-10 20-3-8 11-20 3z" fill="#58b27a"/><path d="M182 128q4-8 11-9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/></g>`,
  ];
  return `<svg class="ilu ${llena ? "llena" : ""}" viewBox="50 0 220 304" aria-hidden="true">
    <defs><clipPath id="iluCorte"><path d="M0-40h320V288H0z"/></clipPath></defs>
    <ellipse cx="160" cy="294" rx="96" ry="8" fill="#000" opacity=".18"/>
    <path class="ilu-asa" d="M122 160v-24a38 38 0 0 1 76 0v24" fill="none" stroke="#c9a872" stroke-width="8" stroke-linecap="round"/>
    <g clip-path="url(#iluCorte)">${cosas.map((c, i) => `<g class="cosa" style="--i:${i}">${c}</g>`).join("")}</g>
    <path d="M70 152h180l-11 132q-1 10-11 10H92q-10 0-11-10z" fill="#fbe9c8"/>
    <path d="M214 152h36l-11 132q-1 10-11 10h-19z" fill="#eed3a2"/><path d="M70 152h180l-1 13H71z" fill="#fff6e2"/>
    <path class="ilu-cor" d="M146 256c-34-21-29-46-13-46 8 0 13 7 13 7s5-7 13-7c16 0 21 25-13 46z" fill="#e8762c"/>
  </svg>`;
};
document.querySelectorAll("[data-bolsa]").forEach((e) => { e.innerHTML = IG_BOLSA(); requestAnimationFrame(() => requestAnimationFrame(() => e.firstChild.classList.add("llena"))); });
