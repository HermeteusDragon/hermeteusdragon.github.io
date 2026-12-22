/* Logros: la lista está en datos/logros.json y las imágenes en img/logros/ (id.png en color, id_gris.png sin conseguir).
   Las ventanas avisan de lo que se hace con accion("calendario"), accion("recursos:minecraft")…; aquí se cuenta y, si toca,
   se da el logro y sale un aviso. Se guarda solo en este dispositivo (clave gos_logros) y viaja al exportar el perfil. */
import { esc, guardado, datos, hoyISO, fechaLarga } from "./util.js";
import { t, idioma } from "./idioma.js";
import { sonar } from "./sonidos.js";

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
/* Monedas del Bazar que da cada logro: 20 si no dice otra cosa. */
const monedas = (l) => (Number.isInteger(l.monedas) && l.monedas >= 0 ? l.monedas : 20);
export const monedasDeLogros = () => { const g = leerLogros(); return lista().reduce((a, l) => a + (Object.hasOwn(g.hechos, l.id) ? monedas(l) : 0), 0); };
export const totalLogros = () => lista().length;
const textoMonedas = (l) => (monedas(l) ? ` · ${monedas(l)} ${t("monedas", "coins")}` : "");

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
      <span><small>${t("¡Logro conseguido!", "Achievement unlocked!")}${monedas(l) ? ` +${monedas(l)} ${t("monedas", "coins")}` : ""}</small><b>${esc(l.nombre)}</b></span></button>`;
  sonar("logro");
  let fin;
  const cerrar = () => { clearTimeout(fin); zona.innerHTML = ""; siguiente(); };
  fin = setTimeout(cerrar, 6000);
  zona.firstElementChild.addEventListener("click", () => { cerrar(); abrirLogros(); });
}

/* ── Panel de la ventana «Perfil» ── */
const partible = (s) => esc(s).replace(/([a-z])([A-Z])/g, "$1<wbr>$2");   // «HermeteusDreamforge» puede saltar de línea entre las dos palabras

/* Filtro y orden elegidos: duran hasta que se recarga la página (no se guardan). */
let filtro = "todos", orden = "guarida";
const FILTROS = { todos: t("Todos", "All"), hechos: t("Conseguidos", "Unlocked"), faltan: t("Me faltan", "Locked") };
const ORDENES = { guarida: t("Orden de la Guarida", "Default order"), nuevos: t("Últimos conseguidos", "Latest unlocked"), nombre: t("Nombre (A-Z)", "Name (A-Z)") };

export function pintarLogros(panel) {
  const todos = lista();
  if (!todos.length) { panel.innerHTML = `<p class="muted">${t("Pronto habrá logros aquí.", "Achievements coming soon.")}</p>`; return; }
  panel.innerHTML = `<div class="logros-cab"><b></b><span class="logros-barra" aria-hidden="true"><i></i></span></div>
    <div class="logros-filtros">
      <div class="seg" role="group" aria-label="${t("Filtrar los logros", "Filter achievements")}">${Object.entries(FILTROS).map(([k, x]) => `<button type="button" data-filtro="${k}">${x} <span></span></button>`).join("")}</div>
      <select aria-label="${t("Ordenar los logros", "Sort achievements")}">${Object.entries(ORDENES).map(([k, x]) => `<option value="${k}"${k === orden ? " selected" : ""}>${x}</option>`).join("")}</select>
    </div>
    <ul class="logros"></ul>
    <p class="muted logros-vacio" role="status"></p>
    <p class="muted small">${t("Tus logros se guardan solo en este dispositivo. Si exportas tu perfil, van con él.", "Your achievements are only stored on this device. If you export your profile, they go with it.")}</p>`;
  panel.querySelectorAll("[data-filtro]").forEach((b) => b.addEventListener("click", () => { filtro = b.dataset.filtro; pintarLista(panel); }));
  panel.querySelector("select").addEventListener("change", (e) => { orden = e.target.value; pintarLista(panel); });
  pintarLista(panel);
}

/* Lo que cambia al filtrar, ordenar o conseguir un logro (los botones no se rehacen, para no perder el foco). */
function pintarLista(panel) {
  const g = leerLogros(), todos = lista(), tiene = (l) => Object.hasOwn(g.hechos, l.id);
  const n = { todos: todos.length, hechos: todos.filter(tiene).length };
  n.faltan = n.todos - n.hechos;
  panel.querySelector(".logros-cab b").textContent = t(`${n.hechos} de ${n.todos} logros`, `${n.hechos} of ${n.todos} achievements`);
  panel.querySelector(".logros-barra i").style.width = (n.hechos / n.todos) * 100 + "%";
  panel.querySelectorAll("[data-filtro]").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.filtro === filtro);
    b.querySelector("span").textContent = n[b.dataset.filtro];
  });

  const vista = todos.filter((l) => filtro === "todos" || tiene(l) === (filtro === "hechos"));
  if (orden === "nombre") vista.sort((a, b) => a.nombre.localeCompare(b.nombre, idioma));
  if (orden === "nuevos") {   // por fecha y, en el mismo día, por el orden en que se guardaron; los que faltan, al final
    const puesto = Object.keys(g.hechos), clave = (l) => (tiene(l) ? g.hechos[l.id] + String(puesto.indexOf(l.id)).padStart(4, "0") : "");
    vista.sort((a, b) => clave(b).localeCompare(clave(a)));
  }
  panel.querySelector(".logros").innerHTML = vista.map((l) => {
    const si = tiene(l), van = Object.hasOwn(g.cuentas, l.accion) ? g.cuentas[l.accion] : 0;
    const [a, m, d] = si ? g.hechos[l.id].split("-").map(Number) : [];
    return `<li class="logro${si ? " hecho" : ""}">
      <img src="img/logros/${esc(l.id)}${si ? "" : "_gris"}.png" alt="" width="96" height="96">
      <b>${partible(l.nombre)}</b>
      <span>${partible(l.descripcion || "")}</span>
      <small>${si ? `${t("Conseguido el", "Unlocked on")} ${esc(fechaLarga(new Date(a, m - 1, d)))}`
        : veces(l) > 1 ? t(`Sin conseguir · ${van} de ${veces(l)}`, `Locked · ${van} of ${veces(l)}`) : t("Sin conseguir", "Locked")}${si ? "" : textoMonedas(l)}</small>
    </li>`;
  }).join("");
  panel.querySelector(".logros-vacio").textContent = vista.length ? ""
    : filtro === "hechos" ? t("Todavía no has conseguido ninguno. ¡A por el primero!", "You haven't unlocked any yet. Go for the first one!")
    : t("¡Los tienes todos!", "You've got them all!");
}
const repintar = () => { document.dispatchEvent(new Event("gos-logros")); const p = document.querySelector('.perfil-panel[data-panel="logros"]'); if (p?.querySelector(".logros")) pintarLista(p); };
