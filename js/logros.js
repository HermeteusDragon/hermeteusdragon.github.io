/* Logros: la lista está en datos/logros.json y las imágenes en img/logros/ (id.png en color, id_gris.png sin conseguir).
   Las ventanas avisan de lo que se hace con accion("calendario"), accion("recursos:minecraft")…; aquí se cuenta y, si toca,
   se da el logro y sale un aviso. Se guarda solo en este dispositivo (clave gos_logros) y viaja al exportar el perfil. */
import { esc, guardado, datos, hoyISO, fechaLarga } from "./util.js";
import { t, idioma } from "./idioma.js";
import { sonar } from "./sonidos.js";

/* Rangos, de menor a mayor. Los logros de una sola vez son platino directamente; los que tienen «niveles» en logros.json
   empiezan en bronce y suben al repetir la acción. Cada rango da sus monedas al alcanzarlo. */
const RANGOS = ["bronce", "plata", "oro", "platino"], TOPE = RANGOS.length;
const NOMBRES = [t("Bronce", "Bronze"), t("Plata", "Silver"), t("Oro", "Gold"), t("Platino", "Platinum")];
const MONEDAS = [5, 10, 20, 50];      // las de cada rango, en los logros con niveles
const MONEDAS_UNA_VEZ = 15;           // las de los que son platino directamente

const CLAVE = "gos_logros";     // { v: 2, hechos: { id: "AAAA-MM-DD", "id:plata": … }, cuentas: { accion: n }, dias: { accion: último día contado } }
const ID_OK = /^[a-z0-9:. -]{1,60}$/;
const FECHA_OK = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
/* Estos logros daban más monedas antes de tener niveles: a quien ya los tuviera se le respeta la diferencia. */
const DE_ANTES = { calendario: 35, hablar: 15, hoardbreaker: 15, asistente: 15 };

/* Deja solo lo válido (del almacenamiento o de un perfil importado). */
export function limpiarLogros(o) {
  const pasar = (x, ok) => Object.fromEntries(Object.entries(x && typeof x === "object" && !Array.isArray(x) ? x : {}).filter(([k, v]) => ID_OK.test(k) && ok(v)).slice(0, 300));
  const g = {
    v: 2,
    hechos: pasar(o?.hechos, FECHA_OK),
    cuentas: pasar(o?.cuentas, (v) => Number.isInteger(v) && v > 0 && v < 1e6),
    dias: pasar(o?.dias, FECHA_OK),
  };
  if (o?.v !== 2) {   // guardado antes de que hubiera niveles (2026-12-23)
    for (const id of Object.keys(DE_ANTES)) if (Object.hasOwn(g.hechos, id)) g.hechos[id + ":antes"] = g.hechos[id];
    // El calendario contaba cada vez que se abría y ahora cuenta días: quien ya tenía el logro sigue desde bronce.
    if (Object.hasOwn(g.cuentas, "calendario")) g.cuentas.calendario = Object.hasOwn(g.hechos, "calendario") ? 5 : Math.min(g.cuentas.calendario, 4);
  }
  return g;
}
export const leerLogros = () => limpiarLogros(guardado.leer(CLAVE));

/* Une los logros importados con los de aquí: no se pierde ninguno. */
export function unirLogros(otros) {
  const a = leerLogros(), b = limpiarLogros(otros);
  for (const [k, v] of Object.entries(b.hechos)) if (!Object.hasOwn(a.hechos, k) || v < a.hechos[k]) a.hechos[k] = v;
  for (const [k, v] of Object.entries(b.cuentas)) if (!Object.hasOwn(a.cuentas, k) || v > a.cuentas[k]) a.cuentas[k] = v;
  for (const [k, v] of Object.entries(b.dias)) if (!Object.hasOwn(a.dias, k) || v > a.dias[k]) a.dias[k] = v;
  guardado.escribir(CLAVE, a);
  repintar();
}

const lista = () => (datos.logros?.logros || []).filter((l) => l && ID_OK.test(l.id || "") && l.nombre);
/* Veces que hacen falta para cada rango ([5, 10, 25, 50]), o null si es de una sola vez. */
const niveles = (l) => (Array.isArray(l.niveles) && l.niveles.length === TOPE && l.niveles.every((n, i, x) => Number.isInteger(n) && n > (i ? x[i - 1] : 0)) ? l.niveles : null);
/* Con qué nombre se guarda cada rango: el primero, con el id del logro; los demás, «id:plata»… */
const clave = (l, r) => (!niveles(l) || r === 0 ? l.id : `${l.id}:${RANGOS[r]}`);
/* Rango conseguido: 0 (ninguno) a 4 (platino). */
function rango(l, g) {
  if (!niveles(l)) return Object.hasOwn(g.hechos, l.id) ? TOPE : 0;
  for (let r = TOPE - 1; r >= 0; r--) if (Object.hasOwn(g.hechos, clave(l, r))) return r + 1;
  return 0;
}
/* Monedas del Bazar que han dado los rangos conseguidos. */
const suma = (l, desde, hasta) => (niveles(l) ? MONEDAS.slice(desde, hasta).reduce((a, n) => a + n, 0) : hasta > desde ? MONEDAS_UNA_VEZ : 0);
export function monedasDeLogros() {
  const g = leerLogros();
  return lista().reduce((a, l) => a + suma(l, 0, rango(l, g)), 0)
    + Object.keys(DE_ANTES).reduce((a, id) => a + (Object.hasOwn(g.hechos, id + ":antes") ? DE_ANTES[id] : 0), 0);
}
export const totalLogros = () => lista().length;
export const logrosConseguidos = () => { const g = leerLogros(); return lista().filter((l) => rango(l, g)).length; };
const textoMonedas = (n) => `${n} ${t("monedas", "coins")}`;
const imagen = (l, r) => `img/logros/${esc(l.id)}${r === 0 ? "_gris" : r === TOPE ? "" : "_" + RANGOS[r - 1]}.png`;

/* Alguien ha hecho algo que puede dar un logro. soloPrimera: para lo que se comprueba al entrar (ya estaba hecho de antes),
   que da el logro si faltaba pero no cuenta como repetirlo. */
export function accion(cual, soloPrimera = false) {
  const g = leerLogros(), hoy = hoyISO();
  const pendientes = lista().filter((l) => l.accion === cual && rango(l, g) < TOPE);
  const van = Object.hasOwn(g.cuentas, cual) ? g.cuentas[cual] : 0;
  if (!pendientes.length || (soloPrimera && van)) return;
  if (pendientes.some((l) => l.diario)) {      // «diario»: cuenta una vez al día
    if (g.dias[cual] === hoy) return;
    g.dias[cual] = hoy;
  }
  const n = g.cuentas[cual] = van + 1, nuevos = [];
  for (const l of pendientes) {
    const antes = rango(l, g), ahora = niveles(l) ? niveles(l).filter((x) => n >= x).length : TOPE;
    if (ahora <= antes) continue;
    if (niveles(l)) for (let r = antes; r < ahora; r++) g.hechos[clave(l, r)] = hoy;
    else g.hechos[l.id] = hoy;
    nuevos.push({ l, antes, ahora });
  }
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

function avisar(nuevo) {
  cola.push(nuevo);
  if (!enseñando) siguiente();
}
async function siguiente() {
  const nuevo = cola.shift();
  enseñando = !!nuevo;
  if (!nuevo) return;
  const { l, antes, ahora } = nuevo;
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
  zona.innerHTML = `<button type="button" class="logro-aviso r-${RANGOS[ahora - 1]}">
      <img src="${imagen(l, ahora)}" alt="" width="72" height="72">
      <span><small>${antes ? t("¡Logro mejorado!", "Achievement upgraded!") : t("¡Logro conseguido!", "Achievement unlocked!")} +${textoMonedas(suma(l, antes, ahora))}</small><b>${esc(l.nombre)}</b><em>${NOMBRES[ahora - 1]}</em></span></button>`;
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
const FILTROS = { todos: t("Todos", "All"), hechos: t("Conseguidos", "Unlocked"), faltan: t("Por completar", "To complete") };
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
  const g = leerLogros(), todos = lista(), tiene = (l) => rango(l, g) > 0, completo = (l) => rango(l, g) === TOPE;
  const n = { todos: todos.length, hechos: todos.filter(tiene).length, faltan: todos.filter((l) => !completo(l)).length };   // uno en bronce está en las dos listas
  panel.querySelector(".logros-cab b").textContent = t(`${n.hechos} de ${n.todos} logros · ${n.todos - n.faltan} en platino`, `${n.hechos} of ${n.todos} achievements · ${n.todos - n.faltan} platinum`);
  panel.querySelector(".logros-barra i").style.width = (n.hechos / n.todos) * 100 + "%";
  panel.querySelectorAll("[data-filtro]").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.filtro === filtro);
    b.querySelector("span").textContent = n[b.dataset.filtro];
  });

  const vista = todos.filter((l) => (filtro === "hechos" ? tiene(l) : filtro === "faltan" ? !completo(l) : true));
  if (orden === "nombre") vista.sort((a, b) => a.nombre.localeCompare(b.nombre, idioma));
  if (orden === "nuevos") {   // por fecha y, en el mismo día, por el orden en que se guardaron; los que faltan, al final
    const puesto = Object.keys(g.hechos), cuando = (l) => { const k = tiene(l) && clave(l, rango(l, g) - 1); return k ? g.hechos[k] + String(puesto.indexOf(k)).padStart(4, "0") : ""; };
    vista.sort((a, b) => cuando(b).localeCompare(cuando(a)));
  }
  panel.querySelector(".logros").innerHTML = vista.map((l) => {
    const r = rango(l, g), van = Object.hasOwn(g.cuentas, l.accion) ? g.cuentas[l.accion] : 0, pide = niveles(l);
    let pie;
    if (r === TOPE) {
      const [a, m, d] = g.hechos[clave(l, r - 1)].split("-").map(Number);
      pie = `${t("Conseguido el", "Unlocked on")} ${esc(fechaLarga(new Date(a, m - 1, d)))}`;
    } else if (pide) {
      const dias = !l.diario ? "" : pide[r] === 1 ? t(" día", " day") : t(" días", " days");
      pie = `${t(`${van} de ${pide[r]}${dias} para ${NOMBRES[r]}`, `${van} of ${pide[r]}${dias} for ${NOMBRES[r]}`)} · ${textoMonedas(MONEDAS[r])}`;
    } else pie = `${t("Sin conseguir", "Locked")} · ${textoMonedas(MONEDAS_UNA_VEZ)}`;
    return `<li class="logro${r ? ` hecho r-${RANGOS[r - 1]}` : ""}">
      <img src="${imagen(l, r)}" alt="" width="96" height="96">
      ${r ? `<em>${NOMBRES[r - 1]}</em>` : ""}
      <b>${partible(l.nombre)}</b>
      <span>${partible(l.descripcion || "")}</span>
      <small>${pie}</small>
    </li>`;
  }).join("");
  panel.querySelector(".logros-vacio").textContent = vista.length ? ""
    : filtro === "hechos" ? t("Todavía no has conseguido ninguno. ¡A por el primero!", "You haven't unlocked any yet. Go for the first one!")
    : t("¡Los tienes todos!", "You've got them all!");
}
const repintar = () => { document.dispatchEvent(new Event("gos-logros")); const p = document.querySelector('.perfil-panel[data-panel="logros"]'); if (p?.querySelector(".logros")) pintarLista(p); };
