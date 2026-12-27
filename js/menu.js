/* Menú contextual propio de GuaridaOS (el del botón derecho), en lugar del menú del navegador.
   abrirMenu(x, y, opciones): cada opción es { texto, icono, accion } o "-" para una raya.
   Se cierra al elegir, con Escape, al pulsar fuera, al girar o cambiar el tamaño de la ventana. */
import { ICONOS } from "./iconos.js";

let abierto = null;   // { el, volver, boton }

export function cerrarMenu() {
  if (!abierto) return;
  const { el, volver, boton } = abierto;
  abierto = null;
  boton?.setAttribute("aria-expanded", "false");
  el.remove();
  removeEventListener("pointerdown", fuera, true);
  removeEventListener("resize", cerrarMenu);
  removeEventListener("blur", cerrarMenu);
  removeEventListener("scroll", cerrarMenu, true);
  if (volver?.isConnected && document.activeElement === document.body) volver.focus({ preventScroll: true });
}
const fuera = (e) => { if (abierto && !abierto.el.contains(e.target) && !abierto.boton?.contains(e.target)) cerrarMenu(); };
/* Si el menú abierto es el de ese botón (al pulsarlo otra vez, se cierra). */
export const menuDe = (boton) => abierto?.boton === boton;

/* teclado: si se ha abierto con el teclado, el foco va a la primera opción.
   boton: el que lo abre (el logo de la barra de tareas); x e y no hacen falta: sale pegado a él, encima o debajo según dónde haya sitio. */
export function abrirMenu(x, y, opciones, { teclado = false, etiqueta = "", boton = null } = {}) {
  const volver = document.activeElement;
  cerrarMenu();
  const el = document.createElement("div");
  el.className = "ctx-menu";
  el.setAttribute("role", "menu");
  el.tabIndex = -1;
  if (etiqueta) el.setAttribute("aria-label", etiqueta);
  for (const o of opciones) {
    if (o === "-") { el.insertAdjacentHTML("beforeend", `<div class="ctx-sep" role="separator"></div>`); continue; }
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ctx-item";
    b.setAttribute("role", "menuitem");
    b.tabIndex = -1;
    b.innerHTML = `<span class="ic">${ICONOS[o.icono] || ""}</span><span class="txt"></span>`;
    b.querySelector(".txt").textContent = o.texto;
    b.addEventListener("click", () => { cerrarMenu(); o.accion(); });
    el.append(b);
  }
  document.body.append(el);

  // Dentro de la pantalla: si no cabe a la derecha o abajo, se abre hacia el otro lado.
  const w = el.offsetWidth, h = el.offsetHeight;
  if (boton) {
    const r = boton.getBoundingClientRect();
    x = Math.min(r.left, innerWidth - 4 - w);
    y = r.top > innerHeight / 2 ? r.top - 10 - h : r.bottom + 6;
    boton.setAttribute("aria-expanded", "true");
  }
  el.style.left = Math.max(4, x + w > innerWidth - 4 ? x - w : x) + "px";
  el.style.top = Math.max(4, y + h > innerHeight - 4 ? y - h : y) + "px";

  const items = [...el.querySelectorAll(".ctx-item")];
  const mover = (paso) => {
    const i = items.indexOf(document.activeElement);
    items[(i + paso + items.length) % items.length]?.focus();
  };
  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") mover(1);
    else if (e.key === "ArrowUp") mover(items.indexOf(document.activeElement) === -1 ? 0 : -1);
    else if (e.key === "Home") items[0]?.focus();
    else if (e.key === "End") items.at(-1)?.focus();
    else if (e.key === "Escape" || e.key === "Tab") { cerrarMenu(); }
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  items.forEach((b) => b.addEventListener("pointermove", () => b.focus({ preventScroll: true })));

  abierto = { el, volver, boton };
  addEventListener("pointerdown", fuera, true);
  addEventListener("resize", cerrarMenu);
  addEventListener("blur", cerrarMenu);
  addEventListener("scroll", cerrarMenu, true);
  (teclado ? items[0] : el).focus({ preventScroll: true });
}
