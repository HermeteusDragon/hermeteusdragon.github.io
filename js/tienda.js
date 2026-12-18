/* Ventana «Zona juegos»: con aspecto de tienda de aplicaciones; cada app es un juego de navegador de itch.io.
   Se rellena sola con los juegos de datos/proyectos.json que llevan la etiqueta «Navegador» y el campo jugar.
   Al pulsar un juego se abre su ficha, y el botón «Jugar» de la ficha lo abre en su ventana (jugar, en guarida.js).
   No se carga nada de itch.io hasta entonces. */
import * as V from "./ventanas.js";
import { esc, sinAcentos } from "./util.js";

/* Etiquetas por las que se filtra: todas menos «Navegador», que aquí la llevan todos. */
const etiquetas = (j) => (j.etiquetas || []).filter((t) => sinAcentos(t) !== "navegador");
const pintarEtiquetas = (j) => `<span class="tags">${etiquetas(j).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span>`;

/* juegos va de más nuevo a más viejo. */
const ORDENES = {
  nuevos: ["Más nuevos primero", (l) => l],
  viejos: ["Más antiguos primero", (l) => [...l].reverse()],
  az: ["Nombre: A → Z", (l) => [...l].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))],
  za: ["Nombre: Z → A", (l) => [...l].sort((a, b) => b.nombre.localeCompare(a.nombre, "es"))],
};

/* Icono cuadrado de la app: el campo icono o, si no hay, un recorte del banner centrado en el campo recorte (0% a 100%). */
function iconoApp(j) {
  const img = j.icono || j.banner;
  if (!img) return `<span class="tienda-ic">${esc((j.nombre || "?").slice(0, 2).toUpperCase())}</span>`;
  const x = /^\d{1,3}%$/.test(j.recorte || "") ? j.recorte : "50%";
  return `<span class="tienda-ic"><img src="${esc(img)}" alt="" draggable="false" style="object-position:${x} 50%"></span>`;
}

/* Ficha de un juego: banner, descripción, etiquetas y botón «Jugar». */
function abrirFicha(j, jugar) {
  V.abrir({ id: "ficha-" + j.jugar, titulo: j.nombre, icono: "tienda", ancho: 520, alto: 440, pintar: (c) => {
    c.innerHTML = `<div class="ficha">
        ${j.banner ? `<img class="ficha-banner" src="${esc(j.banner)}" alt="" draggable="false">` : ""}
        <div class="ficha-cab">${iconoApp(j)}<div><h2>${esc(j.nombre)}</h2>${pintarEtiquetas(j)}</div></div>
        <p>${esc(j.descripcion || "")}</p>
        <div class="actions">
          <button type="button" class="btn tienda-jugar">▶ Jugar</button>
          ${j.url ? `<a class="btn ghost" href="${esc(j.url)}" target="_blank" rel="noopener">Ver en itch.io ↗</a>` : ""}
        </div>
      </div>`;
    c.querySelector(".tienda-jugar").addEventListener("click", () => jugar(j));
  } });
}

export function abrirTienda(juegosWeb, jugar) {
  const juegos = [...juegosWeb].reverse();   // en proyectos.json van de más viejo a más nuevo
  const todas = [...new Set(juegos.flatMap(etiquetas))].sort((a, b) => a.localeCompare(b, "es"));
  const activas = new Set();   // etiquetas marcadas: el juego tiene que llevarlas todas

  const el = V.abrir({ id: "tienda", titulo: "Zona juegos", icono: "tienda", ancho: 860, alto: 580, pintar: (c) => {
    c.innerHTML = `<div class="tienda">
        <aside class="tienda-lado">
          <div class="tienda-filtros" role="group" aria-label="Filtrar por etiqueta">
            <button type="button" data-tag="" aria-pressed="true"><span>Todos</span><small>${juegos.length}</small></button>
            ${todas.map((t) => `<button type="button" data-tag="${esc(t)}" aria-pressed="false"><span>${esc(t)}</span><small>${juegos.filter((j) => etiquetas(j).includes(t)).length}</small></button>`).join("")}
          </div>
        </aside>
        <div class="tienda-centro">
          <div class="tienda-sup">
            <input type="search" placeholder="Buscar juegos" aria-label="Buscar juegos" autocomplete="off">
            <select aria-label="Ordenar los juegos">${Object.entries(ORDENES).map(([k, [texto]]) => `<option value="${k}">${texto}</option>`).join("")}</select>
          </div>
          <div class="tienda-vista"></div>
        </div>
        <footer class="tienda-pie"><span class="cuenta" role="status"></span><span>Los juegos se cargan desde itch.io al abrirlos</span></footer>
      </div>`;
    const vista = c.querySelector(".tienda-vista");
    const campo = c.querySelector("input");
    const orden = c.querySelector("select");
    const botones = [...c.querySelectorAll("[data-tag]")];

    const pintar = () => {
      const q = sinAcentos(campo.value).trim();
      const filtrando = q || activas.size;
      const lista = ORDENES[orden.value][1](juegos.filter((j) => [...activas].every((t) => etiquetas(j).includes(t))
        && sinAcentos([j.nombre, j.descripcion, ...etiquetas(j)].join(" ")).includes(q)));
      const d = filtrando ? null : juegos[0];   // destacado: el más nuevo, solo si no se está filtrando
      botones.forEach((b) => b.setAttribute("aria-pressed", b.dataset.tag ? activas.has(b.dataset.tag) : !activas.size));
      vista.innerHTML = `
        ${d ? `<button type="button" class="tienda-destacado" data-juego="0">
            ${d.banner ? `<img src="${esc(d.banner)}" alt="" draggable="false">` : ""}
            <span class="txt"><small>Destacado</small><b>${esc(d.nombre)}</b><span>${esc(d.descripcion || "")}</span></span>
          </button>` : ""}
        <h3>${filtrando ? "Resultados" : "Todos los juegos"}</h3>
        ${lista.length ? `<div class="tienda-apps">${lista.map((j) => `
          <button type="button" class="tienda-app" data-juego="${juegos.indexOf(j)}">
            ${iconoApp(j)}<b>${esc(j.nombre)}</b>${pintarEtiquetas(j)}
          </button>`).join("")}</div>`
        : `<div class="empty">${juegos.length ? "Ningún juego coincide con los filtros." : "Pronto habrá juegos aquí."}</div>`}`;
      c.querySelector(".cuenta").textContent = `${lista.length} juego${lista.length === 1 ? "" : "s"}`;
    };

    vista.addEventListener("click", (e) => {
      const b = e.target.closest("[data-juego]");
      if (b) abrirFicha(juegos[Number(b.dataset.juego)], jugar);
    });
    botones.forEach((b) => b.addEventListener("click", () => {
      const t = b.dataset.tag;
      if (!t) activas.clear(); else if (!activas.delete(t)) activas.add(t);
      pintar();
      vista.scrollTop = 0;
    }));
    campo.addEventListener("input", pintar);
    orden.addEventListener("change", pintar);
    pintar();
  } });
  el.classList.add("win-programa");
}
