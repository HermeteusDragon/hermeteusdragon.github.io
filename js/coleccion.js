/* Piezas para enseñar muchas cosas sin llenar la ventana (Personalizar, Códigos y los símbolos del perfil):
   pestañas y «colecciones», una cuadrícula con filtros, buscador y botón «Ver más». */
import { esc, sinAcentos } from "./util.js";
import { t } from "./idioma.js";

/* Pestañas: los botones llevan data-tab y los paneles, data-panel. Se cambia con clic o con las flechas del teclado. Devuelve ir(id). */
export const pestanasHTML = (prefijo, lista, etiqueta) => `<div class="perfil-pestanas" role="tablist" aria-label="${etiqueta}">${lista.map(([id, nombre], i) =>
  `<button type="button" role="tab" id="${prefijo}-tab-${id}" aria-controls="${prefijo}-panel-${id}" data-tab="${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${nombre}</button>`).join("")}</div>`;
export function conectarPestanas(c) {
  const tabs = [...c.querySelectorAll("[data-tab]")];
  const ir = (id, foco = false) => {
    if (!tabs.some((b) => b.dataset.tab === id)) return;
    tabs.forEach((b) => { const si = b.dataset.tab === id; b.setAttribute("aria-selected", si); b.tabIndex = si ? 0 : -1; if (si && foco) b.focus(); });
    c.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== id; });
    c.scrollTop = 0;
  };
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => ir(b.dataset.tab));
    b.addEventListener("keydown", (e) => {
      const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      ir(tabs[(i + paso + tabs.length) % tabs.length].dataset.tab, true);
    });
  });
  return ir;
}

/* Una colección dentro de «caja», que tiene que llevar dentro un elemento .col-lista (la cuadrícula).
   filtros: { id: [nombre, (cosa) => sí o no] }. Solo salen los que tienen algo, y si hay más de uno.
   html(cosa): cómo se pinta. Cada cosa necesita { id, nombre }.
   lote: cuántas se ven al principio y cuántas añade «Ver más». El buscador sale cuando no caben todas en un lote.
   extra: más botones para la barra de arriba. vacio: el texto cuando no hay nada.
   Devuelve poner(cosas): pinta la lista, sin perder el filtro, lo buscado ni el foco. */
export function coleccion(caja, { filtros = {}, html, lote = 12, extra = "", vacio = "", etiqueta = "" }) {
  const lista = caja.querySelector(".col-lista");
  let cosas = [], filtro = "todos", busca = "", tope = lote;
  lista.insertAdjacentHTML("beforebegin", `<div class="col-barra">
      <div class="seg" role="group" aria-label="${t("Filtrar", "Filter")}${etiqueta ? ": " + etiqueta : ""}">${Object.entries({ todos: [t("Todos", "All")], ...filtros }).map(([k, [x]]) => `<button type="button" data-filtro="${k}">${x} <span></span></button>`).join("")}</div>
      <input type="search" autocomplete="off" spellcheck="false" placeholder="${t("Buscar por nombre", "Search by name")}" aria-label="${t("Buscar por nombre", "Search by name")}${etiqueta ? ": " + etiqueta : ""}">${extra}</div>`);
  lista.insertAdjacentHTML("afterend", `<p class="col-pie"><span class="muted small" role="status"></span><button type="button" class="btn ghost">${t("Ver más", "Show more")}</button></p>`);
  const barra = lista.previousElementSibling, seg = barra.querySelector(".seg"), campo = barra.querySelector("input"), pie = lista.nextElementSibling, mas = pie.querySelector("button");

  const pintar = () => {
    const pasan = (k) => (k === "todos" ? cosas : cosas.filter(filtros[k][1]));
    const hay = Object.keys(filtros).filter((k) => pasan(k).length);
    if (filtro !== "todos" && !hay.includes(filtro)) filtro = "todos";
    seg.hidden = hay.length < 2 && filtro === "todos";
    seg.querySelectorAll("[data-filtro]").forEach((b) => {
      const k = b.dataset.filtro;
      b.hidden = k !== "todos" && !hay.includes(k);
      b.setAttribute("aria-pressed", String(k === filtro));
      b.querySelector("span").textContent = pasan(k).length;
    });
    campo.hidden = cosas.length <= lote;
    if (campo.hidden) busca = campo.value = "";
    const q = sinAcentos(busca).trim(), van = pasan(filtro).filter((x) => !q || sinAcentos(x.nombre).includes(q));
    // Al repintar se pierde el foco: se devuelve a la misma cosa.
    const antes = [...lista.children].find((x) => x.contains(document.activeElement))?.dataset.cosa;
    lista.innerHTML = van.slice(0, tope).map(html).join("");
    [...lista.children].forEach((x, i) => { x.dataset.cosa = van[i].id; });
    if (antes !== undefined) {
      const x = [...lista.children].find((y) => y.dataset.cosa === antes);
      (x?.matches("button") ? x : x?.querySelector("button"))?.focus({ preventScroll: true });
    }
    const quedan = Math.max(0, van.length - tope);
    mas.hidden = !quedan;
    pie.querySelector("span").textContent = !van.length ? (q ? t(`No hay nada que se llame «${busca.trim()}».`, `Nothing called “${busca.trim()}”.`) : vacio) : quedan ? t(`${tope} de ${van.length}`, `${tope} of ${van.length}`) : "";
  };
  seg.addEventListener("click", (e) => { const k = e.target.closest("[data-filtro]")?.dataset.filtro; if (k) { filtro = k; tope = lote; pintar(); } });
  campo.addEventListener("input", () => { busca = campo.value; tope = lote; pintar(); });
  campo.addEventListener("keydown", (e) => { if (e.key === "Escape" && campo.value) { e.stopPropagation(); busca = campo.value = ""; pintar(); } });
  mas.addEventListener("click", () => {
    const primera = tope;
    tope += lote;
    pintar();
    const x = lista.children[primera];   // el foco, en la primera de las nuevas
    (x?.matches("button") ? x : x?.querySelector("button"))?.focus({ preventScroll: true });
  });
  return (nuevas) => { cosas = nuevas; pintar(); };
}

/* La elegida al abrir la ventana va la primera de las que no caben, para que se vea sin buscarla. */
export function elegidaALaVista(cosas, id, lote, sitio = 0) {
  const i = cosas.findIndex((x) => x.id === id);
  return i < lote ? cosas : [...cosas.slice(0, sitio), cosas[i], ...cosas.slice(sitio, i), ...cosas.slice(i + 1)];
}
