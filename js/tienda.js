/* Ventana «Zona juegos»: con aspecto de tienda de aplicaciones; cada app es un juego de navegador de itch.io.
   Los juegos salen de datos/zona.json (lista aparte de la ventana «Proyectos»).
   Al pulsar un juego se abre su ficha, y el botón «Jugar» de la ficha lo abre en su ventana (jugar, en guarida.js).
   No se carga nada de itch.io hasta entonces. */
import * as V from "./ventanas.js";
import { esc, sinAcentos, abrirFuera } from "./util.js";
import { t, LOCAL, etiqueta } from "./idioma.js";
import { monedaEscondida } from "./monedas.js";

/* Etiquetas por las que se filtra: todas menos «Navegador», que aquí la llevan todos. */
const etiquetas = (j) => (j.etiquetas || []).filter((e) => sinAcentos(e) !== "navegador");
const pintarEtiquetas = (j) => `<span class="tags">${etiquetas(j).map((e) => `<span class="tag">${esc(etiqueta(e))}</span>`).join("")}</span>`;

/* juegos va de más nuevo a más viejo. */
const ORDENES = {
  nuevos: [t("Más nuevos primero", "Newest first"), (l) => l],
  viejos: [t("Más antiguos primero", "Oldest first"), (l) => [...l].reverse()],
  az: [t("Nombre: A → Z", "Name: A → Z"), (l) => [...l].sort((a, b) => a.nombre.localeCompare(b.nombre, LOCAL))],
  za: [t("Nombre: Z → A", "Name: Z → A"), (l) => [...l].sort((a, b) => b.nombre.localeCompare(a.nombre, LOCAL))],
};

/* Icono cuadrado de la app: el campo icono o, si no hay, un recorte del banner centrado en el campo recorte (0% a 100%). */
function iconoApp(j) {
  const img = j.icono || j.banner;
  if (!img) return `<span class="tienda-ic">${esc((j.nombre || "?").slice(0, 2).toUpperCase())}</span>`;
  const x = /^\d{1,3}%$/.test(j.recorte || "") ? j.recorte : "50%";
  return `<span class="tienda-ic"><img src="${esc(img)}" alt="" draggable="false" style="object-position:${x} 50%"></span>`;
}

/* Documento de diseño (GDD) en su ventana, con el visor de Google Drive: no se carga nada de Google hasta abrirla.
   Un enlace que no sea de un archivo de Drive no se puede meter en la ventana (index.html solo deja Drive): se abre en otra pestaña. */
function abrirGDD(j) {
  const id = /^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/.exec(j.gdd)?.[1];
  if (!id) return abrirFuera(j.gdd);
  V.abrir({ id: "gdd-" + j.jugar, titulo: `GDD · ${j.nombre}`, icono: "dreamforge", ancho: 900, alto: 680, pintar: (c) => {
    c.classList.add("win-juego");
    c.innerHTML = `<div class="juego-marco gdd-marco"><iframe src="https://drive.google.com/file/d/${id}/preview" title="GDD · ${esc(j.nombre)}" allow="fullscreen"></iframe></div>
      <div class="juego-pie">
        <span class="muted">${t("Se ve con el visor de Google Drive.", "Shown with the Google Drive viewer.")}</span>
        <a class="btn" href="${esc(j.gdd)}" target="_blank" rel="noopener">${t("Ver GDD ↗", "View GDD ↗")}</a>
      </div>`;
  } }).classList.add("win-gdd");
}

/* Ficha de un juego: banner, descripción, etiquetas y botones «Jugar», itch.io y, si tiene el campo gdd, su documento de diseño. */
function abrirFicha(j, jugar) {
  V.abrir({ id: "ficha-" + j.jugar, titulo: j.nombre, icono: "tienda", ancho: 520, alto: 440, pintar: (c) => {
    c.innerHTML = `<div class="ficha">
        ${j.banner ? `<img class="ficha-banner" src="${esc(j.banner)}" alt="" draggable="false">` : ""}
        <div class="ficha-cab">${iconoApp(j)}<div><h2>${esc(j.nombre)}</h2>${pintarEtiquetas(j)}</div></div>
        <p>${esc(j.descripcion || "")}</p>
        <div class="actions">
          <button type="button" class="btn tienda-jugar">${t("▶ Jugar", "▶ Play")}</button>
          ${j.url ? `<a class="btn ghost" href="${esc(j.url)}" target="_blank" rel="noopener">${t("Ver en itch.io ↗", "View on itch.io ↗")}</a>` : ""}
          ${j.gdd ? `<button type="button" class="btn ghost ficha-gdd" title="${t("Documento de diseño del juego", "Game design document")}">${t("Ver GDD", "View GDD")}</button>` : ""}
        </div>
        ${sinAcentos(j.nombre) === "hoardbreaker" ? monedaEscondida("juego") : ""}
      </div>`;
    c.querySelector(".tienda-jugar").addEventListener("click", () => jugar(j));
    c.querySelector(".ficha-gdd")?.addEventListener("click", () => abrirGDD(j));
  } });
}

export function abrirTienda(juegosWeb, jugar) {
  const juegos = [...juegosWeb].reverse();   // en zona.json van de más viejo a más nuevo
  const todas = [...new Set(juegos.flatMap(etiquetas))].sort((a, b) => etiqueta(a).localeCompare(etiqueta(b), LOCAL));
  const activas = new Set();   // etiquetas marcadas: el juego tiene que llevarlas todas

  const el = V.abrir({ id: "tienda", titulo: t("Zona juegos", "Game zone"), icono: "tienda", ancho: 860, alto: 580, pintar: (c) => {
    c.innerHTML = `<div class="tienda">
        <aside class="tienda-lado">
          <div class="tienda-filtros" role="group" aria-label="${t("Filtrar por etiqueta", "Filter by tag")}">
            <button type="button" data-tag="" aria-pressed="true"><span>${t("Todos", "All")}</span><small>${juegos.length}</small></button>
            ${todas.map((e) => `<button type="button" data-tag="${esc(e)}" aria-pressed="false"><span>${esc(etiqueta(e))}</span><small>${juegos.filter((j) => etiquetas(j).includes(e)).length}</small></button>`).join("")}
          </div>
        </aside>
        <div class="tienda-centro">
          <div class="tienda-sup">
            <input type="search" placeholder="${t("Buscar juegos", "Search games")}" aria-label="${t("Buscar juegos", "Search games")}" autocomplete="off">
            <select aria-label="${t("Ordenar los juegos", "Sort games")}">${Object.entries(ORDENES).map(([k, [texto]]) => `<option value="${k}">${texto}</option>`).join("")}</select>
          </div>
          <div class="tienda-vista"></div>
        </div>
        <footer class="tienda-pie"><span class="cuenta" role="status"></span><span>${t("Los juegos se cargan desde itch.io al abrirlos", "Games load from itch.io when you open them")}</span></footer>
      </div>`;
    const vista = c.querySelector(".tienda-vista");
    const campo = c.querySelector("input");
    const orden = c.querySelector("select");
    const botones = [...c.querySelectorAll("[data-tag]")];

    const pintar = () => {
      const q = sinAcentos(campo.value).trim();
      const filtrando = q || activas.size;
      const lista = ORDENES[orden.value][1](juegos.filter((j) => [...activas].every((e) => etiquetas(j).includes(e))
        && sinAcentos([j.nombre, j.descripcion, ...etiquetas(j), ...etiquetas(j).map(etiqueta)].join(" ")).includes(q)));
      const d = filtrando ? null : juegos[0];   // destacado: el más nuevo, solo si no se está filtrando
      botones.forEach((b) => b.setAttribute("aria-pressed", b.dataset.tag ? activas.has(b.dataset.tag) : !activas.size));
      vista.innerHTML = `
        ${d ? `<button type="button" class="tienda-destacado" data-juego="0">
            ${d.banner ? `<img src="${esc(d.banner)}" alt="" draggable="false">` : ""}
            <span class="txt"><small>${t("Destacado", "Featured")}</small><b>${esc(d.nombre)}</b><span>${esc(d.descripcion || "")}</span></span>
          </button>` : ""}
        <h3>${filtrando ? t("Resultados", "Results") : t("Todos los juegos", "All games")}</h3>
        ${lista.length ? `<div class="tienda-apps">${lista.map((j) => `
          <button type="button" class="tienda-app" data-juego="${juegos.indexOf(j)}">
            ${iconoApp(j)}<b>${esc(j.nombre)}</b>${pintarEtiquetas(j)}
          </button>`).join("")}</div>`
        : `<div class="empty">${juegos.length ? t("Ningún juego coincide con los filtros.", "No games match these filters.") : t("Pronto habrá juegos aquí.", "Games coming soon.")}</div>`}`;
      c.querySelector(".cuenta").textContent = `${lista.length} ${t("juego", "game")}${lista.length === 1 ? "" : "s"}`;
    };

    vista.addEventListener("click", (e) => {
      const b = e.target.closest("[data-juego]");
      if (b) abrirFicha(juegos[Number(b.dataset.juego)], jugar);
    });
    botones.forEach((b) => b.addEventListener("click", () => {
      const e = b.dataset.tag;
      if (!e) activas.clear(); else if (!activas.delete(e)) activas.add(e);
      pintar();
      vista.scrollTop = 0;
    }));
    campo.addEventListener("input", pintar);
    orden.addEventListener("change", pintar);
    pintar();
  } });
  el.classList.add("win-programa");
}
