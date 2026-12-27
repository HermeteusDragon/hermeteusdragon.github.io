/* Ventana «Preguntas frecuentes»: las de datos/preguntas.json, por grupos; cada una se despliega al pulsarla.
   Una pregunta sin respuesta no sale (ni en la ventana ni en el buscador del asistente). */
import * as V from "./ventanas.js";
import { esc, datos } from "./util.js";
import { t } from "./idioma.js";

const conRespuesta = (g) => (g?.preguntas || []).filter((p) => p?.pregunta && p.respuesta);
/* Todas las que tienen respuesta, para el buscador. */
export const preguntas = () => (datos.preguntas?.grupos || []).flatMap(conRespuesta);

/* apps: [{ id, nombre, abrir }], lo que pueden abrir los botones (campo «abrir»). cual: la pregunta que sale ya desplegada. */
export function ventanaPreguntas(apps, cual = "") {
  const el = V.abrir({ id: "preguntas", titulo: t("Preguntas frecuentes", "FAQ"), icono: "preguntas", ancho: 560, alto: 560, pintar: (c) => {
    const grupos = (datos.preguntas?.grupos || []).filter((g) => conRespuesta(g).length);
    c.innerHTML = `<h2>${t("Preguntas frecuentes", "Frequently asked questions")}</h2>
      ${grupos.map((g) => `<h3>${esc(g.titulo || "")}</h3>
        ${conRespuesta(g).map((p) => {
          const app = apps.find((a) => a.id === p.abrir);
          return `<details class="pregunta" data-pregunta="${esc(p.pregunta)}"><summary>${esc(p.pregunta)}</summary>
            <div><p>${esc(p.respuesta)}</p>${app ? `<button type="button" class="btn ghost" data-app-abrir="${esc(app.id)}">${t("Abrir", "Open")} «${esc(app.nombre)}»</button>` : ""}</div></details>`;
        }).join("")}`).join("") || `<p class="muted">${t("Pronto habrá preguntas aquí.", "Questions coming soon.")}</p>`}`;
    c.querySelectorAll("[data-app-abrir]").forEach((b) => b.addEventListener("click", () => apps.find((a) => a.id === b.dataset.appAbrir).abrir()));
  } });
  const d = cual && [...el.querySelectorAll(".pregunta")].find((x) => x.dataset.pregunta === cual);
  if (d) { d.open = true; d.scrollIntoView({ block: "center" }); d.querySelector("summary").focus({ preventScroll: true }); }
}
