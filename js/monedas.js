/* Monedas de la Guarida: cuántas hay, lo comprado en el Bazar (js/bazar.js) y las monedas escondidas por la web.
   Se ganan con los logros (según el rango: js/logros.js), entrando cada día y encontrando las escondidas.
   El saldo no se guarda: se calcula cada vez (logros + visitas + escondidas − compras). Nunca hay dinero real.
   Se guarda solo en este dispositivo (clave gos_bazar) y viaja al exportar el perfil:
   { comprado: { "fondo-abismo": 80 }, dias: n, ultimo: "AAAA-MM-DD", monedas: ["escritorio"] }. */
import { guardado, hoyISO } from "./util.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";
import { accion, monedasDeLogros } from "./logros.js";

const CLAVE = "gos_bazar";
export const POR_VISITA = 10, POR_ESCONDIDA = 10;
/* Dónde están las 10 escondidas. Cada una se pinta con monedaEscondida(id) en su sitio:
   escritorio y barra (guarida.js), calendario (el mes que viene), recursos (Minecraft), cookies, novedades (al final),
   juego (ficha de Hoardbreaker en la Zona juegos), perfil (Exportar / importar), canal (Dreamforge, al final) y buscador (buscar «moneda»). */
export const ESCONDIDAS = ["escritorio", "barra", "calendario", "recursos", "cookies", "novedades", "juego", "perfil", "canal", "buscador"];

/* Deja solo lo válido (del almacenamiento o de un perfil importado). */
export function limpiarBazar(o) {
  const c = o?.comprado && typeof o.comprado === "object" && !Array.isArray(o.comprado) ? o.comprado : {};
  return {
    comprado: Object.fromEntries(Object.entries(c).map(([k, v]) => [k === "fondo-forja" ? "fondo-guarida" : k, v])   // «Forja» se cambió por la Guarida
      .filter(([k, v]) => k !== "fondo-tormenta" &&   /* retirado: al no contar como compra, sus monedas vuelven */  /^[a-z0-9-]{1,40}$/.test(k) && Number.isInteger(v) && v >= 0 && v < 1e5).slice(0, 300)),
    dias: Number.isInteger(o?.dias) && o.dias > 0 && o.dias < 1e5 ? o.dias : 0,
    ultimo: /^\d{4}-\d{2}-\d{2}$/.test(o?.ultimo) ? o.ultimo : "",
    monedas: ESCONDIDAS.filter((id) => Array.isArray(o?.monedas) && o.monedas.includes(id)),
  };
}
export const leerBazar = () => limpiarBazar(guardado.leer(CLAVE));
export const tiene = (id) => Object.hasOwn(leerBazar().comprado, id);

export function saldo() {
  const b = leerBazar();
  const gastado = Object.values(b.comprado).reduce((a, n) => a + n, 0);
  return Math.max(0, monedasDeLogros() + b.dias * POR_VISITA + b.monedas.length * POR_ESCONDIDA - gastado);
}

/* Quien quiera enterarse de los cambios (las ventanas abiertas). */
const oyentes = new Set();
export const siCambianMonedas = (f) => oyentes.add(f);
const avisar = () => oyentes.forEach((f) => f());
document.addEventListener("gos-logros", avisar);
/* El logro de encontrarlas todas. También se mira al entrar, por quien ya las tuviera, y al importar un perfil. */
export const mirarTesoro = () => { if (leerBazar().monedas.length === ESCONDIDAS.length) accion("monedas:todas", true); };
const guardar = (b) => { guardado.escribir(CLAVE, b); avisar(); mirarTesoro(); };

/* La primera vez que se entra cada día. */
export function apuntarVisita() {
  const b = leerBazar(), hoy = hoyISO();
  if (b.ultimo === hoy) return;
  guardar({ ...b, dias: b.dias + 1, ultimo: hoy });
}

/* Devuelve false si no llegan las monedas. */
export function comprar(id, precio) {
  const b = leerBazar();
  if (Object.hasOwn(b.comprado, id) || !Number.isInteger(precio) || precio > saldo()) return false;
  b.comprado[id] = precio;
  guardar(b);
  return true;
}

/* Une lo importado con lo de aquí: se juntan las compras y las monedas encontradas, y se queda el número mayor de visitas. */
export function unirBazar(otro) {
  const a = leerBazar(), b = limpiarBazar(otro);
  guardar({ comprado: { ...b.comprado, ...a.comprado }, dias: Math.max(a.dias, b.dias), ultimo: a.ultimo > b.ultimo ? a.ultimo : b.ultimo,
    monedas: ESCONDIDAS.filter((id) => a.monedas.includes(id) || b.monedas.includes(id)) });
}

/* La moneda girando (o quieta). tam: "" (32 px) o "x2" (64 px). */
export const monedaHTML = (clase = "") => `<span class="moneda ${clase}" aria-hidden="true"></span>`;

/* ── Monedas escondidas ── */
export const encontrada = (id) => leerBazar().monedas.includes(id);
/* El botón de una moneda escondida, para ponerlo en su sitio; nada si ya se ha encontrado. */
export const monedaEscondida = (id) => (encontrada(id) ? ""
  : `<button type="button" class="moneda-escondida" data-moneda="${id}" aria-label="${t("Recoger una moneda escondida", "Pick up a hidden coin")}">${monedaHTML("rueda")}</button>`);

let quitar = 0;
export function encontrar(id) {
  const b = leerBazar();
  if (!ESCONDIDAS.includes(id) || b.monedas.includes(id)) return;
  b.monedas.push(id);
  guardar(b);
  sonar("moneda");
  document.querySelectorAll(`[data-moneda="${id}"]`).forEach((m) => m.remove());
  let zona = document.getElementById("moneda-zona");
  if (!zona) {
    zona = document.createElement("div");
    zona.id = "moneda-zona";
    zona.setAttribute("role", "status");
    document.body.append(zona);
  }
  const n = b.monedas.length, todas = n === ESCONDIDAS.length;
  zona.innerHTML = `<div class="moneda-aviso">${monedaHTML("rueda")}<b>+${POR_ESCONDIDA}</b><span></span></div>`;
  // El texto, un momento después: así los lectores de pantalla lo anuncian aunque la zona sea nueva.
  setTimeout(() => { const s = zona.querySelector("span:last-child"); if (s) s.textContent = todas ? t(`¡Las ${n} escondidas! No queda ninguna.`, `All ${n} hidden coins! None left.`) : t(`Moneda escondida: ${n} de ${ESCONDIDAS.length}`, `Hidden coin: ${n} of ${ESCONDIDAS.length}`); }, 30);
  clearTimeout(quitar);
  quitar = setTimeout(() => { zona.innerHTML = ""; }, todas ? 5000 : 3000);
}
document.addEventListener("click", (e) => {
  const m = e.target.closest?.("[data-moneda]");
  if (m) encontrar(m.dataset.moneda);
});
