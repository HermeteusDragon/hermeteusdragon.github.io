/* Ventana «Novedades»: las últimas actualizaciones de GuaridaOS (datos/novedades.json).
   Solo se enseñan las MAX más recientes. El texto sale en el idioma elegido (campos _en, ver localizar). */
import * as V from "./ventanas.js";
import { esc, datos } from "./util.js";
import { t, idioma } from "./idioma.js";
import { monedaEscondida } from "./monedas.js";

const MAX = 4;
const FECHA_OK = /^\d{4}-\d{2}-\d{2}$/;

/* Las MAX novedades más recientes, de la más nueva a la más vieja. */
export const ultimasNovedades = () => (datos.novedades?.novedades || [])
  .filter((n) => n && FECHA_OK.test(n.fecha || "") && n.titulo)
  .sort((a, b) => b.fecha.localeCompare(a.fecha))
  .slice(0, MAX);

/* «21 de diciembre de 2026» / «21 December 2026» (sin pasar por UTC, para que no salga el día anterior). */
const fecha = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString(idioma === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "long", year: "numeric" });
};

export function ventanaNovedades() {
  V.abrir({ id: "novedades", titulo: t("Novedades", "What's new"), icono: "novedades", ancho: 520, alto: 520, pintar: (c) => {
    const lista = ultimasNovedades();
    c.innerHTML = `<div class="novedades">
        <h2>${t("Novedades", "What's new")}</h2>
        <p class="muted small">${t(`Las últimas ${MAX} actualizaciones de la Guarida.`, `The latest ${MAX} updates to the den.`)}</p>
        ${lista.length ? lista.map((n) => `<article class="novedad">
            <time datetime="${esc(n.fecha)}">${esc(fecha(n.fecha))}</time>
            <h3>${esc(n.titulo)}</h3>
            ${Array.isArray(n.puntos) && n.puntos.length ? `<ul>${n.puntos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
          </article>`).join("")
        : `<p class="muted">${t("Todavía no hay novedades.", "No updates yet.")}</p>`}
        ${monedaEscondida("novedades")}
      </div>`;
  } });
}
