/* Ventana «Panel de control»: los ajustes del sistema (engranaje de la barra de tareas).
   Lo del aspecto (fondo, colores, asistente) está en «Personalizar». Para añadir otro ajuste, pon otra <section class="panel-op">. */
import * as V from "./ventanas.js";
import { t } from "./idioma.js";
import { sonar, leerSonidos, cambiarSonidos } from "./sonidos.js";
import { leerAjustes, cambiarAjustes } from "./ajustes.js";

const ALTAVOZ = "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z";
const MUDO = "M3 9v6h4l5 5V4L7 9H3zm18.5.9-1.4-1.4-2.6 2.6-2.6-2.6-1.4 1.4 2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z";

export function ventanaPanel() {
  V.abrir({ id: "panel", titulo: t("Panel de control", "Control panel"), icono: "panel", ancho: 480, alto: 620, pintar: (c) => {
    c.innerHTML = `<h2>${t("Panel de control", "Control panel")}</h2>
      <section class="panel-op">
        <h3>${t("Efectos de sonido", "Sound effects")}</h3>
        <p class="muted small">${t("Suenan al usar las ventanas, conseguir logros o cuando te habla el asistente.", "They play when you use windows, unlock achievements or the assistant talks to you.")}</p>
        <div class="sonidos-op">
          <button type="button" class="modo-op" id="sonidos-si"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span></span></button>
          <label class="encuadre-zoom"><span>${t("Volumen", "Volume")}</span><input type="range" id="sonidos-vol" min="5" max="100" step="5"><output></output></label>
        </div>
      </section>
      <section class="panel-op">
        <h3>${t("Accesibilidad", "Accessibility")}</h3>
        <p class="muted small" id="letra-nombre">${t("Tamaño de letra", "Text size")}</p>
        <div class="seg" role="group" aria-labelledby="letra-nombre">
          <button type="button" data-letra="0">${t("Normal", "Normal")}</button><button type="button" data-letra="1">${t("Grande", "Large")}</button><button type="button" data-letra="2">${t("Muy grande", "Extra large")}</button>
        </div>
        <div class="interruptores">
          <button type="button" class="modo-op" data-ajuste="contraste">${t("Más contraste", "More contrast")}</button>
          <button type="button" class="modo-op" data-ajuste="calma">${t("Menos animaciones", "Fewer animations")}</button>
        </div>
      </section>
      <section class="panel-op">
        <h3>${t("Asistente", "Assistant")}</h3>
        <p class="muted small">${t("Con «No molestar» sigue a la vista, pero solo habla si lo pulsas. Tampoco te contará los vídeos nuevos.", "With “Do not disturb” it stays in view but only talks when you tap it. It won't tell you about new videos either.")}</p>
        <div class="interruptores"><button type="button" class="modo-op" data-ajuste="noMolestar">${t("No molestar", "Do not disturb")}</button></div>
      </section>`;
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
}
