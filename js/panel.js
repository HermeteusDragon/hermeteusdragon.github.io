/* Ventana «Panel de control»: los ajustes del sistema (engranaje de la barra de tareas).
   Va por pestañas (js/coleccion.js). Lo del aspecto (fondo, colores, asistente) está en «Personalizar».
   Para añadir una pestaña, ponla en PESTANAS y su contenido en un <section data-panel="id">. */
import * as V from "./ventanas.js";
import { t, idioma, selectorIdioma } from "./idioma.js";
import { guardado } from "./util.js";
import { pestanasHTML, conectarPestanas } from "./coleccion.js";
import { sonar, leerSonidos, cambiarSonidos } from "./sonidos.js";
import { leerAjustes, cambiarAjustes } from "./ajustes.js";

const ALTAVOZ = "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z";
const MUDO = "M3 9v6h4l5 5V4L7 9H3zm18.5.9-1.4-1.4-2.6 2.6-2.6-2.6-1.4 1.4 2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z";

const PESTANAS = [["idioma", t("Idioma", "Language")], ["sonido", t("Sonido", "Sound")], ["accesibilidad", t("Accesibilidad", "Accessibility")], ["asistente", t("Asistente", "Assistant")]];
const panel = (id, html) => `<section class="panel-op" data-panel="${id}" id="panel-panel-${id}" role="tabpanel" aria-labelledby="panel-tab-${id}"${id === PESTANAS[0][0] ? "" : " hidden"}>${html}</section>`;

/* Botones Español / English: guarda la elección (gos_idioma) y, si cambia, recarga la página. También en la bienvenida. */
export function conectarIdioma(c) {
  c.querySelectorAll("[data-idioma]").forEach((b) => b.addEventListener("click", () => {
    const nuevo = b.dataset.idioma;
    if (nuevo !== idioma && V.lista().some((v) => v.id.startsWith("jugar-"))
      && !confirm(t("Tienes un juego abierto y se cerrará al cambiar de idioma. ¿Seguir?", "You have a game open and it will close when you change the language. Continue?"))) return;
    guardado.escribir("gos_idioma", nuevo);
    if (nuevo !== idioma) location.reload();
  }));
}

/* pestana: la que sale al abrir (idioma, sonido, accesibilidad o asistente). */
let irA = () => {};
export function ventanaPanel(pestana) {
  V.abrir({ id: "panel", titulo: t("Panel de control", "Control panel"), icono: "panel", ancho: 480, alto: 420, pintar: (c) => {
    c.innerHTML = `<h2>${t("Panel de control", "Control panel")}</h2>
      ${pestanasHTML("panel", PESTANAS, t("Secciones del Panel de control", "Control panel sections"))}
      ${panel("idioma", `<h3>${t("Elige el idioma", "Choose your language")}</h3>
        ${selectorIdioma()}
        <p class="muted small">${t("Al cambiarlo, la Guarida se recarga. Los títulos de los vídeos salen como están en YouTube.", "GuaridaOS reloads when you change it. Video titles appear as they are on YouTube.")}</p>`)}
      ${panel("sonido", `<h3>${t("Efectos de sonido", "Sound effects")}</h3>
        <p class="muted small">${t("Suenan al usar las ventanas, conseguir logros o cuando te habla el asistente.", "They play when you use windows, unlock achievements or the assistant talks to you.")}</p>
        <div class="sonidos-op">
          <button type="button" class="modo-op" id="sonidos-si"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span></span></button>
          <label class="encuadre-zoom"><span>${t("Volumen", "Volume")}</span><input type="range" id="sonidos-vol" min="5" max="100" step="5"><output></output></label>
        </div>`)}
      ${panel("accesibilidad", `<h3>${t("Accesibilidad", "Accessibility")}</h3>
        <p class="muted small" id="letra-nombre">${t("Tamaño de letra", "Text size")}</p>
        <div class="seg" role="group" aria-labelledby="letra-nombre">
          <button type="button" data-letra="0">${t("Normal", "Normal")}</button><button type="button" data-letra="1">${t("Grande", "Large")}</button><button type="button" data-letra="2">${t("Muy grande", "Extra large")}</button>
        </div>
        <div class="interruptores">
          <button type="button" class="modo-op" data-ajuste="contraste">${t("Más contraste", "More contrast")}</button>
          <button type="button" class="modo-op" data-ajuste="calma">${t("Menos animaciones", "Fewer animations")}</button>
        </div>`)}
      ${panel("asistente", `<h3>${t("Asistente", "Assistant")}</h3>
        <p class="muted small">${t("Con «No molestar» sigue a la vista, pero solo habla si lo pulsas. Tampoco te contará los vídeos nuevos.", "With “Do not disturb” it stays in view but only talks when you tap it. It won't tell you about new videos either.")}</p>
        <div class="interruptores"><button type="button" class="modo-op" data-ajuste="noMolestar">${t("No molestar", "Do not disturb")}</button></div>`)}`;
    irA = conectarPestanas(c);
    conectarIdioma(c);
    /* Encender o apagar, y volumen (al soltar el control se oye cómo queda) */
    const si = c.querySelector("#sonidos-si"), vol = c.querySelector("#sonidos-vol");
    const pintar = () => {
      const s = leerSonidos();
      si.setAttribute("aria-pressed", String(s.activo));
      si.querySelector("span").textContent = s.activo ? t("Sonidos activados", "Sounds on") : t("Activar sonidos", "Turn sounds on");
      si.querySelector("path").setAttribute("d", s.activo ? ALTAVOZ : MUDO);
      vol.value = s.volumen;
      vol.disabled = !s.activo;
      c.querySelector("output").textContent = `${s.volumen} %`;
    };
    si.addEventListener("click", () => { cambiarSonidos({ activo: !leerSonidos().activo }); pintar(); });
    vol.addEventListener("input", () => { cambiarSonidos({ volumen: Number(vol.value) }); pintar(); });
    vol.addEventListener("change", () => sonar("abrir"));
    pintar();

    /* Accesibilidad y asistente */
    const pintarAjustes = () => {
      const a = leerAjustes();
      c.querySelectorAll("[data-letra]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.letra) === a.letra)));
      c.querySelectorAll("[data-ajuste]").forEach((b) => b.setAttribute("aria-pressed", String(a[b.dataset.ajuste])));
    };
    c.addEventListener("click", (e) => {
      const b = e.target.closest("[data-letra], [data-ajuste]");
      if (!b) return;
      cambiarAjustes(b.dataset.letra ? { letra: Number(b.dataset.letra) } : { [b.dataset.ajuste]: !leerAjustes()[b.dataset.ajuste] });
      pintarAjustes();
    });
    pintarAjustes();
  } });
  if (pestana) irA(pestana);
}
