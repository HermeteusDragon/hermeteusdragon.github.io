/* Logros: la lista está en datos/logros.json y las imágenes en img/logros/ (id.png en color, id_gris.png sin conseguir).
   Las ventanas avisan de lo que se hace con accion("calendario"), accion("recursos:minecraft")…; aquí se cuenta y, si toca,
   se da el logro y sale un aviso. Se guarda solo en este dispositivo (clave gos_logros) y viaja al exportar el perfil. */
import { esc, guardado, datos, hoyISO, fechaLarga } from "./util.js";
import { t } from "./idioma.js";

const CLAVE = "gos_logros";     // { hechos: { id: "AAAA-MM-DD" }, cuentas: { accion: n } }
const ID_OK = /^[a-z0-9:. -]{1,60}$/;

/* Deja solo lo válido (del almacenamiento o de un perfil importado). */
export function limpiarLogros(o) {
  const pasar = (x, ok) => Object.fromEntries(Object.entries(x && typeof x === "object" && !Array.isArray(x) ? x : {}).filter(([k, v]) => ID_OK.test(k) && ok(v)).slice(0, 300));
  return {
    hechos: pasar(o?.hechos, (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)),
    cuentas: pasar(o?.cuentas, (v) => Number.isInteger(v) && v > 0 && v < 1e6),
  };
}
export const leerLogros = () => limpiarLogros(guardado.leer(CLAVE));

/* Une los logros importados con los de aquí: no se pierde ninguno. */
export function unirLogros(otros) {
  const a = leerLogros(), b = limpiarLogros(otros);
  for (const [k, v] of Object.entries(b.hechos)) if (!Object.hasOwn(a.hechos, k) || v < a.hechos[k]) a.hechos[k] = v;
  for (const [k, v] of Object.entries(b.cuentas)) if (!Object.hasOwn(a.cuentas, k) || v > a.cuentas[k]) a.cuentas[k] = v;
  guardado.escribir(CLAVE, a);
  repintar();
}

const lista = () => (datos.logros?.logros || []).filter((l) => l && ID_OK.test(l.id || "") && l.nombre);
const veces = (l) => Math.max(1, Number(l.veces) || 1);

/* Alguien ha hecho algo que puede dar un logro. */
export function accion(cual) {
  const suyos = lista().filter((l) => l.accion === cual);
  if (!suyos.length) return;
  const g = leerLogros();
  const pendientes = suyos.filter((l) => !Object.hasOwn(g.hechos, l.id));
  if (!pendientes.length) return;
  const n = (Object.hasOwn(g.cuentas, cual) ? g.cuentas[cual] : 0) + 1;
  g.cuentas[cual] = n;
  const nuevos = pendientes.filter((l) => n >= veces(l));
  nuevos.forEach((l) => { g.hechos[l.id] = hoyISO(); });
  guardado.escribir(CLAVE, g);
  repintar();
  nuevos.forEach(avisar);
}

/* ── Aviso «¡Logro conseguido!» (de uno en uno; al pulsarlo se abre Perfil → Logros) ── */
let abrirLogros = () => {};
export const alPulsarAviso = (f) => { abrirLogros = f; };
const cola = [];
let enseñando = false;

const visible = () => new Promise((ok) => {      // si se ha abierto otra pestaña (Discord, un juego), espera a que vuelva
  if (!document.hidden) return ok();
  const ver = () => { if (!document.hidden) { document.removeEventListener("visibilitychange", ver); ok(); } };
  document.addEventListener("visibilitychange", ver);
});

function avisar(l) {
  cola.push(l);
  if (!enseñando) siguiente();
}
async function siguiente() {
  const l = cola.shift();
  enseñando = !!l;
  if (!l) return;
  await new Promise((ok) => setTimeout(ok, 500));
  await visible();
  let zona = document.getElementById("logro-zona");
  if (!zona) {
    zona = document.createElement("div");
    zona.id = "logro-zona";
    zona.setAttribute("role", "status");
    document.body.append(zona);
    await new Promise((ok) => setTimeout(ok, 50));   // para que los lectores de pantalla lo anuncien
  }
  zona.innerHTML = `<button type="button" class="logro-aviso">
      <img src="img/logros/${esc(l.id)}.png" alt="" width="72" height="72">
      <span><small>${t("¡Logro conseguido!", "Achievement unlocked!")}</small><b>${esc(l.nombre)}</b></span></button>`;
  let fin;
  const cerrar = () => { clearTimeout(fin); zona.innerHTML = ""; siguiente(); };
  fin = setTimeout(cerrar, 6000);
  zona.firstElementChild.addEventListener("click", () => { cerrar(); abrirLogros(); });
}

/* ── Panel de la ventana «Perfil» ── */
const partible = (s) => esc(s).replace(/([a-z])([A-Z])/g, "$1<wbr>$2");   // «HermeteusDreamforge» puede saltar de línea entre las dos palabras
export function pintarLogros(panel) {
  const g = leerLogros(), todos = lista();
  const hechos = todos.filter((l) => Object.hasOwn(g.hechos, l.id)).length;
  if (!todos.length) { panel.innerHTML = `<p class="muted">${t("Pronto habrá logros aquí.", "Achievements coming soon.")}</p>`; return; }
  panel.innerHTML = `<div class="logros-cab"><b>${t(`${hechos} de ${todos.length} logros`, `${hechos} of ${todos.length} achievements`)}</b>
      <span class="logros-barra" aria-hidden="true"><i style="width:${(hechos / todos.length) * 100}%"></i></span></div>
    <ul class="logros">${todos.map((l) => {
      const si = Object.hasOwn(g.hechos, l.id), n = Object.hasOwn(g.cuentas, l.accion) ? g.cuentas[l.accion] : 0;
      const [a, m, d] = si ? g.hechos[l.id].split("-").map(Number) : [];
      return `<li class="logro${si ? " hecho" : ""}">
        <img src="img/logros/${esc(l.id)}${si ? "" : "_gris"}.png" alt="" width="96" height="96">
        <b>${partible(l.nombre)}</b>
        <span>${partible(l.descripcion || "")}</span>
        <small>${si ? `${t("Conseguido el", "Unlocked on")} ${esc(fechaLarga(new Date(a, m - 1, d)))}`
          : veces(l) > 1 ? t(`Sin conseguir · ${n} de ${veces(l)}`, `Locked · ${n} of ${veces(l)}`) : t("Sin conseguir", "Locked")}</small>
      </li>`;
    }).join("")}</ul>
    <p class="muted small">${t("Tus logros se guardan solo en este dispositivo. Si exportas tu perfil, van con él.", "Your achievements are only stored on this device. If you export your profile, they go with it.")}</p>`;
}
const repintar = () => { const p = document.querySelector('.perfil-panel[data-panel="logros"]'); if (p) pintarLogros(p); };
