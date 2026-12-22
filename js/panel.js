/* Ventana «Panel de control»: los ajustes del sistema (engranaje de la barra de tareas).
   Lo del aspecto (fondo, colores, asistente) está en «Personalizar». Para añadir otro ajuste, pon otra <section class="panel-op">. */
import * as V from "./ventanas.js";
import { t } from "./idioma.js";
import { sonar, leerSonidos, cambiarSonidos } from "./sonidos.js";

const ALTAVOZ = "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z";
const MUDO = "M3 9v6h4l5 5V4L7 9H3zm18.5.9-1.4-1.4-2.6 2.6-2.6-2.6-1.4 1.4 2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z";

export function ventanaPanel() {
  V.abrir({ id: "panel", titulo: t("Panel de control", "Control panel"), icono: "panel", ancho: 460, alto: 320, pintar: (c) => {
    c.innerHTML = `<h2>${t("Panel de control", "Control panel")}</h2>
      <section class="panel-op">
        <h3>${t("Efectos de sonido", "Sound effects")}</h3>
        <p class="muted small">${t("Suenan al usar las ventanas, conseguir logros o cuando te habla el asistente.", "They play when you use windows, unlock achievements or the assistant talks to you.")}</p>
        <div class="sonidos-op">
          <button type="button" class="modo-op" id="sonidos-si"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span></span></button>
          <label class="encuadre-zoom"><span>${t("Volumen", "Volume")}</span><input type="range" id="sonidos-vol" min="5" max="100" step="5"><output></output></label>
        </div>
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
  } });
}
