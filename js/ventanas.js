/* Gestor de ventanas de GuaridaOS: abrir, enfocar, mover, minimizar, maximizar y cerrar.
   En móvil (menos de 900 px de ancho, o de lado con poca altura) las ventanas van a pantalla completa y no se arrastran (lo hace el CSS). */
import { ICONOS, BOTONES } from "./iconos.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";

const capa = document.getElementById("windows");
const ventanas = new Map();      // id -> { el, titulo, icono, min }
let zTop = 10;
let alCambiar = () => {};

export const esMovil = () => matchMedia("(max-width: 900px), (max-height: 500px) and (orientation: landscape)").matches;
/* Alto de la barra superior (variable --barra-sup del CSS): ninguna ventana se pone encima de ella. */
export const barraSup = () => parseInt(getComputedStyle(document.documentElement).getPropertyValue("--barra-sup"), 10) || 0;
export const lista = () => [...ventanas.entries()].map(([id, v]) => ({ id, ...v, foco: v.el.classList.contains("is-focus") }));
export function siCambia(fn) { alCambiar = fn; }

/* Abre una ventana. Si ya existe, la recupera y la pone delante.
   pintar(cuerpo) rellena el contenido. modal: por encima de todo, con el fondo oscurecido. */
export function abrir({ id, titulo, icono = "info", ancho = 520, alto = 440, pintar, modal = false, alCerrar }) {
  const ya = ventanas.get(id);
  if (ya) { restaurar(id); return ya.el; }

  const el = document.createElement("section");
  el.className = "win" + (modal ? " is-modal" : "");
  el.setAttribute("role", modal ? "dialog" : "region");
  el.setAttribute("aria-label", titulo);
  if (modal) el.setAttribute("aria-modal", "true");
  el.innerHTML = `
    <header class="win-bar">
      <span class="ic">${ICONOS[icono] || ""}</span>
      <span class="title"></span>
      ${modal ? "" : `<button type="button" class="win-btn min" aria-label="${t("Minimizar", "Minimise")}">${BOTONES.min}</button>
      <button type="button" class="win-btn max" aria-label="${t("Maximizar", "Maximise")}">${BOTONES.max}</button>`}
      <button type="button" class="win-btn close" aria-label="${t("Cerrar", "Close")}">${BOTONES.close}</button>
    </header>
    <div class="win-body"></div>
    ${modal ? "" : `<span class="win-grip l" aria-hidden="true"></span><span class="win-grip r" aria-hidden="true"></span>`}`;
  el.querySelector(".title").textContent = titulo;

  // Tamaño y posición: centrada en el escritorio, en cascada si hay más abiertas.
  const w = Math.min(ancho, innerWidth - 16);
  const sup = barraSup();
  const h = Math.min(alto, innerHeight - 90 - sup);
  const paso = (ventanas.size % 6) * 26;
  el.style.width = w + "px";
  el.style.height = h + "px";
  el.style.left = Math.max(8, Math.round((innerWidth - w) / 2) + paso - 52) + "px";
  el.style.top = Math.max(sup + 8, sup + Math.round((innerHeight - 64 - sup - h) / 2) + paso - 40) + "px";

  let velo = null;
  if (modal) {
    velo = document.createElement("div");
    velo.className = "veil";
    capa.append(velo);
  }
  capa.append(el);
  ventanas.set(id, { el, titulo, icono, min: false, velo, alCerrar });

  el.addEventListener("pointerdown", () => enfocar(id));
  el.querySelector(".close").addEventListener("click", () => cerrar(id));
  el.querySelector(".min")?.addEventListener("click", () => minimizar(id));
  el.querySelector(".max")?.addEventListener("click", () => maximizar(id));
  if (!modal) {
    el.querySelector(".win-bar").addEventListener("dblclick", (e) => { if (!e.target.closest(".win-btn")) maximizar(id); });
    arrastrable(el);
    redimensionable(el);
  }

  sonar("abrir");
  pintar?.(el.querySelector(".win-body"));
  enfocar(id);
  (el.querySelector(".win-body button, .win-body a") || el.querySelector(".close")).focus({ preventScroll: true });
  return el;
}

export function enfocar(id) {
  const v = ventanas.get(id);
  if (!v) return;
  for (const o of ventanas.values()) o.el.classList.remove("is-focus");
  v.el.style.zIndex = ++zTop;
  v.el.classList.add("is-focus");
  alCambiar();
}

/* callado: sin sonido, cuando se cierra para abrir otra en su lugar. */
export function cerrar(id, callado = false) {
  const v = ventanas.get(id);
  if (!v) return;
  if (!callado) sonar("cerrar");
  v.el.remove();
  v.velo?.remove();
  ventanas.delete(id);
  v.alCerrar?.();
  // El foco pasa a la ventana visible que esté más arriba.
  const arriba = [...ventanas.entries()].filter(([, o]) => !o.min).sort((a, b) => b[1].el.style.zIndex - a[1].el.style.zIndex)[0];
  if (arriba) enfocar(arriba[0]); else alCambiar();
}

/* Cierra todas menos las de aviso (modales), con un solo sonido. */
export function cerrarTodas() {
  const ids = [...ventanas].filter(([, v]) => !v.velo).map(([id]) => id);
  if (!ids.length) return;
  sonar("cerrar");
  ids.forEach((id) => cerrar(id, true));
}

export function minimizar(id) {
  const v = ventanas.get(id);
  if (!v) return;
  v.min = true;
  sonar("minimizar");
  v.el.hidden = true;
  v.el.classList.remove("is-focus");
  alCambiar();
}

export function restaurar(id) {
  const v = ventanas.get(id);
  if (!v) return;
  if (v.min) sonar("abrir");
  v.min = false;
  v.el.hidden = false;
  enfocar(id);
}

export function maximizar(id) {
  const v = ventanas.get(id);
  if (!v) return;
  sonar("maximizar");
  v.el.classList.toggle("is-max");
}

/* Clic en la barra de tareas: si está delante, se minimiza; si no, se pone delante. */
export function alternar(id) {
  const v = ventanas.get(id);
  if (!v) return;
  if (!v.min && v.el.classList.contains("is-focus")) minimizar(id); else restaurar(id);
}

export function cerrarModal() {
  for (const [id, v] of ventanas) if (v.velo) { cerrar(id); return true; }
  return false;
}

/* Mover la ventana arrastrando su barra de título (ratón, lápiz o dedo). */
function arrastrable(el) {
  const barra = el.querySelector(".win-bar");
  barra.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".win-btn") || esMovil() || el.classList.contains("is-max")) return;
    const dx = e.clientX - el.offsetLeft;
    const dy = e.clientY - el.offsetTop;
    barra.setPointerCapture(e.pointerId);
    el.classList.add("is-dragging");
    const mover = (ev) => {
      const x = Math.min(Math.max(ev.clientX - dx, 60 - el.offsetWidth), innerWidth - 60);
      const y = Math.min(Math.max(ev.clientY - dy, barraSup()), innerHeight - 110);
      el.style.left = x + "px";
      el.style.top = y + "px";
    };
    const soltar = () => {
      el.classList.remove("is-dragging");
      barra.removeEventListener("pointermove", mover);
      barra.removeEventListener("pointerup", soltar);
      barra.removeEventListener("pointercancel", soltar);
    };
    barra.addEventListener("pointermove", mover);
    barra.addEventListener("pointerup", soltar);
    barra.addEventListener("pointercancel", soltar);
  });
}

/* Estirar la ventana desde las esquinas de abajo (izquierda o derecha). */
const MIN_ANCHO = 280, MIN_ALTO = 160;
function redimensionable(el) {
  el.querySelectorAll(".win-grip").forEach((grip) => {
    const izquierda = grip.classList.contains("l");
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || esMovil() || el.classList.contains("is-max")) return;
      e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY;
      const w0 = el.offsetWidth, h0 = el.offsetHeight, l0 = el.offsetLeft, t0 = el.offsetTop;
      grip.setPointerCapture(e.pointerId);
      el.classList.add("is-resizing");
      const mover = (ev) => {
        const dx = ev.clientX - x0;
        const alto = Math.min(Math.max(h0 + ev.clientY - y0, MIN_ALTO), innerHeight - 72 - t0);
        let ancho, izq = l0;
        if (izquierda) {
          ancho = Math.min(Math.max(w0 - dx, MIN_ANCHO), l0 + w0 - 8);   // el borde derecho no se mueve
          izq = l0 + w0 - ancho;
        } else {
          ancho = Math.min(Math.max(w0 + dx, MIN_ANCHO), innerWidth - 8 - l0);
        }
        el.style.width = ancho + "px";
        el.style.height = alto + "px";
        el.style.left = izq + "px";
      };
      const soltar = () => {
        el.classList.remove("is-resizing");
        grip.removeEventListener("pointermove", mover);
        grip.removeEventListener("pointerup", soltar);
        grip.removeEventListener("pointercancel", soltar);
      };
      grip.addEventListener("pointermove", mover);
      grip.addEventListener("pointerup", soltar);
      grip.addEventListener("pointercancel", soltar);
    });
  });
}

/* Si la pantalla se hace más pequeña, que ninguna ventana quede fuera. */
addEventListener("resize", () => {
  for (const { el } of ventanas.values()) {
    if (esMovil()) continue;
    el.style.left = Math.min(el.offsetLeft, Math.max(8, innerWidth - 120)) + "px";
    el.style.top = Math.max(barraSup(), Math.min(el.offsetTop, Math.max(8, innerHeight - 140))) + "px";
  }
});
