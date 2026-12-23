/* Ventana «Códigos»: se escribe un código de un vídeo y se desbloquea su premio (js/codigos.js). */
import * as V from "./ventanas.js";
import { esc, guardado } from "./util.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";
import { canjear, conGuiones, limpiarCodigo, misPremios, cuantosPremios, cargarPremios, siCambianCodigos, LARGO } from "./codigos.js";
import { coleccion } from "./coleccion.js";
import { VISTAS } from "./logros.js";
import { leerFondo, guardarFondo, etiquetaAnimado } from "./personalizar.js";
import { avatar, leerPerfil, ponerSimbolo, siCambiaPerfil, ventanaPerfil } from "./perfil.js";

const TIPO = { fondo: t("Fondo de pantalla", "Wallpaper"), borde: t("Borde de la barra", "Taskbar border"), simbolo: t("Símbolo de perfil", "Profile symbol") };
const enUso = (p) => (p.tipo === "fondo" ? leerFondo().elegido : p.tipo === "borde" ? leerFondo().barra : leerPerfil()?.simbolo) === p.id;
function muestra(p) {
  if (p.tipo === "fondo") return `<span class="fondo-pic"><img src="${esc(p.mini)}" alt="" loading="lazy" draggable="false">${etiquetaAnimado("", p.animado)}</span>`;
  if (p.tipo === "borde") return `<span class="fondo-pic bazar-borde"><i style="--g-noche:${p.borde[4]};--g-dia:${p.borde[5]}"></i></span>`;
  return `<span class="fondo-pic">${avatar({ color: leerPerfil()?.color, simbolo: p.id }, "md")}</span>`;
}
/* Cómo se ven los premios: «tarjetas» o «linea». Se recuerda en este dispositivo. */
const CLAVE_VISTA = "gos_codigos_vista";
const leerVista = () => (guardado.leer(CLAVE_VISTA) === "linea" ? "linea" : "tarjetas");
export const MOTIVOS = {
  forma: t(`Los códigos tienen ${LARGO} letras y números, como XXXX-XXXX-XXXX. No llevan 0, 1, I, L ni O.`, `Codes have ${LARGO} letters and numbers, like XXXX-XXXX-XXXX. They never use 0, 1, I, L or O.`),
  no: t("Ese código no existe. Revisa que lo hayas copiado bien.", "That code doesn't exist. Check that you copied it correctly."),
  red: t("No he podido comprobarlo. Mira tu conexión y prueba otra vez.", "I couldn't check it. Check your connection and try again."),
  roto: t("El código es bueno, pero no he podido abrir el premio. Recarga la página y prueba otra vez.", "The code is right, but I couldn't open the reward. Reload the page and try again."),
  navegador: t("Este navegador no puede abrir los premios. Prueba con otro más nuevo.", "This browser can't open rewards. Try a newer one."),
  sitio: t("El navegador no me deja guardar el premio. ¿Estás en una ventana privada o sin espacio?", "The browser won't let me save the reward. Are you in a private window or out of space?"),
};

let repintar = null;   // si la ventana está abierta
siCambianCodigos(() => repintar?.());
siCambiaPerfil(() => repintar?.());

export function ventanaCodigos() {
  V.abrir({ id: "codigos", titulo: t("Códigos", "Codes"), icono: "codigos", ancho: 560, alto: 680, pintar: (c) => {
    c.innerHTML = `<div class="codigos">
        <h2>${t("Canjear un código", "Redeem a code")}</h2>
        <p>${t("En algunos vídeos hay códigos escondidos. Escríbelos aquí y desbloquea su premio.", "Some videos have hidden codes. Type them here to unlock their reward.")}</p>
        <form class="codigos-form">
          <label class="perfil-campo"><span>${t("Código", "Code")}</span>
            <input type="text" id="codigo-texto" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="XXXX-XXXX-XXXX" aria-describedby="codigo-estado"></label>
          <button type="submit" class="btn">${t("Canjear", "Redeem")}</button>
        </form>
        <p class="codigos-estado" id="codigo-estado" role="status"></p>
        <h3>${t("Tus premios", "Your rewards")}</h3>
        <div class="codigos-premios"><ul class="bazar-lista codigos-lista col-lista"></ul></div>
        <p class="muted small">${t("Tus premios se guardan solo en este dispositivo y, si exportas tu perfil, van con él. Los fondos y los bordes también salen en Personalizar, y los símbolos, en tu perfil.",
          "Your rewards are only stored on this device and, if you export your profile, they go with it. Wallpapers and borders also appear in Customise, and symbols in your profile.")}</p>
      </div>`;
    const campo = c.querySelector("#codigo-texto"), boton = c.querySelector(".codigos-form .btn"), estado = c.querySelector(".codigos-estado");
    const decir = (txt, mal = false) => { estado.textContent = txt; estado.classList.toggle("mal", mal); };

    const poner = coleccion(c.querySelector(".codigos-premios"), {
      lote: 12, etiqueta: t("premios", "rewards"), vacio: t("Aún no tienes ninguno.", "You don't have any yet."),
      filtros: { fondo: [t("Fondos", "Wallpapers"), (p) => p.tipo === "fondo"], borde: [t("Bordes", "Borders"), (p) => p.tipo === "borde"], simbolo: [t("Símbolos", "Symbols"), (p) => p.tipo === "simbolo"] },
      extra: `<div class="seg logros-vista" role="group" aria-label="${t("Cómo ver los premios", "How to view rewards")}">${Object.entries(VISTAS).map(([k, [x, d]]) => `<button type="button" data-vista="${k}" aria-label="${x}" title="${x}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`).join("")}</div>`,
      html: (p) => {
        const uso = enUso(p);
        return `<li class="bazar-art mio">${muestra(p)}
            <div class="bazar-nom"><span><b>${esc(p.nombre)}</b><small>${TIPO[p.tipo]}</small></span></div>
            <div class="bazar-bot"><button type="button" class="btn ${uso ? "ghost" : ""}" data-premio="${esc(p.id)}" aria-pressed="${uso}">${uso ? t("En uso", "In use") : t("Usar", "Use")}</button></div>
          </li>`;
      },
    });
    const pintar = () => {
      if (!c.isConnected) { repintar = null; return; }
      const v = leerVista();
      c.querySelectorAll("[data-vista]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vista === v)));
      c.querySelector(".codigos-lista").classList.toggle("en-linea", v === "linea");
      c.querySelector(".logros-vista").hidden = !cuantosPremios();
      poner(misPremios().reverse());   // el último, el primero
    };
    c.querySelector(".logros-vista").addEventListener("click", (e) => { const v = e.target.closest("[data-vista]")?.dataset.vista; if (v) { guardado.escribir(CLAVE_VISTA, v); pintar(); } });
    repintar = pintar;

    /* Los guiones se ponen solos al escribir al final (en medio no, para no mover el cursor). */
    campo.addEventListener("input", (e) => {
      if (campo.selectionStart !== campo.value.length || e.inputType?.startsWith("delete")) return;
      campo.value = conGuiones(campo.value);
    });
    c.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (boton.disabled) return;
      if (!limpiarCodigo(campo.value)) { decir(t("Escribe un código.", "Type a code."), true); campo.focus(); return; }
      boton.disabled = true;
      decir(t("Comprobando…", "Checking…"));
      try {
        const { premio, repetido } = await canjear(campo.value);
        campo.value = "";
        sonar(repetido ? "hecho" : "logro");
        decir(repetido ? t(`Ese código ya lo tenías: «${premio.nombre}».`, `You already had that code: “${premio.nombre}”.`) : t(`¡Premio desbloqueado! «${premio.nombre}» ya es tuyo.`, `Reward unlocked! “${premio.nombre}” is yours.`));
        pintar();
        if (!c.querySelector(`[data-premio="${premio.id}"]`)) c.querySelector('[data-filtro="todos"]').click();   // lo tapaba el filtro
        c.querySelector(`[data-premio="${premio.id}"]`)?.focus({ preventScroll: true });   // sin mover la ventana: que se lea el mensaje
      } catch (err) {
        sonar("error");
        decir(MOTIVOS[err.motivo] || MOTIVOS.red, true);
        campo.focus();
      } finally { boton.disabled = false; }
    });
    c.querySelector(".codigos-lista").addEventListener("click", (e) => {
      const id = e.target.closest("[data-premio]")?.dataset.premio, p = id && misPremios().find((x) => x.id === id);
      if (!p || enUso(p)) return;
      if (p.tipo === "simbolo") {
        if (!ponerSimbolo(id)) { decir(t("Primero crea tu perfil: escribe un nombre y elige tu símbolo.", "Create your profile first: type a name and pick your symbol.")); ventanaPerfil("avatar"); return; }
      } else if (!guardarFondo({ ...leerFondo(), [p.tipo === "borde" ? "barra" : "elegido"]: id })) { sonar("error"); decir(MOTIVOS.sitio, true); return; }
      sonar("elegir");
      decir(t(`«${p.nombre}» en uso.`, `“${p.nombre}” in use.`));
      pintar();
    });
    pintar();
    cargarPremios();   // los que aún no se han abierto; al llegar se repinta
  } });
}
