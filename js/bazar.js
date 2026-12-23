/* Ventana «Bazar»: aquí se gastan las monedas (js/monedas.js) en fondos, bordes de la barra y símbolos de perfil.
   Los artículos y sus precios están en datos/bazar.json. Lo que ya era gratis en «Personalizar» y «Perfil» sigue siéndolo. */
import * as V from "./ventanas.js";
import { esc, datos } from "./util.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";
import { accion, logrosConseguidos, totalLogros } from "./logros.js";
import { saldo, leerBazar, comprar, siCambianMonedas, monedaHTML, ESCONDIDAS, POR_VISITA, POR_ESCONDIDA } from "./monedas.js";
import { leerFondo, guardarFondo, probarFondo, etiquetaAnimado, FONDOS_BAZAR, BORDES } from "./personalizar.js";
import { avatar, leerPerfil, ponerSimbolo, siCambiaPerfil, SIMBOLOS_BAZAR, ventanaPerfil } from "./perfil.js";

const SECCIONES = {
  todo: t("Todo", "All"),
  fondo: t("Fondos", "Wallpapers"),
  borde: t("Bordes", "Borders"),
  simbolo: t("Símbolos", "Symbols"),
};
const UNO = { fondo: t("Fondo de pantalla", "Wallpaper"), borde: t("Borde de la barra", "Taskbar border"), simbolo: t("Símbolo de perfil", "Profile symbol") };
const EXISTE = { fondo: (p) => FONDOS_BAZAR.has(p), borde: (p) => Object.hasOwn(BORDES, p), simbolo: (p) => Object.hasOwn(SIMBOLOS_BAZAR, p) };

const articulos = () => (datos.bazar?.articulos || []).map((a) => {
  const [, tipo, pieza] = /^([a-z]+)-([a-z0-9]+)$/.exec(a?.id || "") || [];
  return { ...a, tipo, pieza };
}).filter((a) => EXISTE[a.tipo]?.(a.pieza) && a.nombre && Number.isInteger(a.precio) && a.precio >= 0);

const enUso = (a) => (a.tipo === "fondo" ? leerFondo().elegido === a.pieza : a.tipo === "borde" ? leerFondo().barra === a.pieza : leerPerfil()?.simbolo === a.pieza);

function muestra(a) {
  if (a.tipo === "fondo") return `<span class="fondo-pic" data-patron="${a.pieza}">${etiquetaAnimado(a.pieza)}</span>`;
  if (a.tipo === "borde") return `<span class="fondo-pic bazar-borde"><i style="--g-noche:${BORDES[a.pieza][4]};--g-dia:${BORDES[a.pieza][5]}"></i></span>`;
  return `<span class="fondo-pic">${avatar({ color: leerPerfil()?.color, simbolo: a.pieza }, "md")}</span>`;
}

let repintar = null;   // si la ventana está abierta
siCambianMonedas(() => repintar?.());
siCambiaPerfil(() => repintar?.());

export function ventanaBazar() {
  V.abrir({ id: "bazar", titulo: t("Bazar", "Bazaar"), icono: "bazar", ancho: 680, alto: 640, pintar: (c) => {
    let seccion = "todo";
    c.innerHTML = `<div class="bazar">
        <div class="bazar-cab">${monedaHTML("x2 rueda")}
          <p class="bazar-saldo"><b></b> <span></span></p>
          <button type="button" class="btn ghost" id="bazar-como" aria-expanded="false" aria-controls="bazar-ganar">${t("Cómo ganar más", "How to earn more")}</button>
        </div>
        <div class="bazar-ganar" id="bazar-ganar" hidden></div>
        <div class="seg" role="group" aria-label="${t("Secciones", "Sections")}">${Object.entries(SECCIONES).map(([k, x]) => `<button type="button" data-seccion="${k}">${x}</button>`).join("")}</div>
        <p class="bazar-estado" role="status"></p>
        <ul class="bazar-lista"></ul>
        <p class="muted small">${t("Las monedas se ganan usando la Guarida: no se compran ni se cambian por dinero. Se guardan solo en este dispositivo y, si exportas tu perfil, van con él.",
          "You earn coins by using GuaridaOS: they can't be bought or exchanged for money. They're only stored on this device and, if you export your profile, they go with it.")}</p>
      </div>`;
    const estado = c.querySelector(".bazar-estado"), ganar = c.querySelector("#bazar-ganar"), como = c.querySelector("#bazar-como");
    const decir = (txt) => { estado.textContent = txt; };

    const pintar = () => {
      if (!c.isConnected) { repintar = null; return; }
      const tengo = saldo(), b = leerBazar();
      c.querySelector(".bazar-saldo b").textContent = tengo;
      c.querySelector(".bazar-saldo span").textContent = tengo === 1 ? t("moneda", "coin") : t("monedas", "coins");
      c.querySelectorAll("[data-seccion]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.seccion === seccion)));
      ganar.innerHTML = `<ul>
          <li>${t(`<b>Logros:</b> los de una sola vez dan 15. En los que tienen niveles, bronce da 5; plata, 10; oro, 20, y platino, 50. Tienes ${logrosConseguidos()} de ${totalLogros()}.`, `<b>Achievements:</b> one-time ones give 15. In those with levels, bronze gives 5; silver, 10; gold, 20; and platinum, 50. You have ${logrosConseguidos()} of ${totalLogros()}.`)}</li>
          <li>${t("<b>Canales:</b> 7 por cada vídeo que abras, hasta 4 distintos al día en cada canal. «Ir al canal» cuenta como un vídeo.", "<b>Channels:</b> 7 for each video you open, up to 4 different ones a day per channel. «Go to channel» counts as a video.")}</li>
          <li>${t(`<b>Visitas:</b> ${POR_VISITA} cada día que entras.`, `<b>Visits:</b> ${POR_VISITA} every day you drop by.`)}</li>
          <li>${t(`<b>Monedas escondidas:</b> hay ${ESCONDIDAS.length} por la Guarida y cada una vale ${POR_ESCONDIDA}. Has encontrado ${b.monedas.length}.`, `<b>Hidden coins:</b> there are ${ESCONDIDAS.length} around the den, worth ${POR_ESCONDIDA} each. You've found ${b.monedas.length}.`)}</li>
        </ul><button type="button" class="btn ghost" id="bazar-logros">${t("Ver los logros por completar", "See the achievements left to complete")}</button>`;
      c.querySelector(".bazar-lista").innerHTML = articulos().filter((a) => seccion === "todo" || a.tipo === seccion).map((a) => {
        const mio = Object.hasOwn(b.comprado, a.id), uso = mio && enUso(a);
        const boton = mio ? `<button type="button" class="btn ${uso ? "ghost" : ""}" data-usar="${a.id}" aria-pressed="${uso}">${uso ? t("En uso", "In use") : t("Usar", "Use")}</button>`
          : a.precio <= tengo ? `<button type="button" class="btn" data-comprar="${a.id}">${t("Comprar", "Buy")}</button>`
          : `<span class="muted small">${t(`Te faltan ${a.precio - tengo}`, `${a.precio - tengo} more to go`)}</span>`;
        return `<li class="bazar-art${mio ? " mio" : ""}">${muestra(a)}
            <div class="bazar-nom"><span><b>${esc(a.nombre)}</b><small>${UNO[a.tipo]}</small></span>
              <span class="bazar-precio">${mio ? t("Tuyo", "Yours") : `${monedaHTML()}${a.precio}`}</span></div>
            <div class="bazar-bot">${!mio && a.tipo !== "simbolo" ? `<button type="button" class="btn ghost" data-probar="${a.id}">${t("Probar", "Try")}</button>` : ""}${boton}</div>
          </li>`;
      }).join("") || `<li class="muted">${t("Pronto habrá cosas aquí.", "Coming soon.")}</li>`;
    };
    repintar = pintar;
    /* Al repintar se pierde el foco: se devuelve al botón que toque. */
    const foco = (sel) => c.querySelector(sel)?.focus({ preventScroll: true });

    como.addEventListener("click", () => { ganar.hidden = !ganar.hidden; como.setAttribute("aria-expanded", String(!ganar.hidden)); });
    c.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "bazar-logros") { ventanaPerfil("logros"); document.querySelector('.perfil [data-filtro="faltan"]')?.click(); return; }
      if (b.dataset.seccion) { seccion = b.dataset.seccion; decir(""); pintar(); return; }
      const id = b.dataset.probar || b.dataset.comprar || b.dataset.usar;
      const a = id && articulos().find((x) => x.id === id);
      if (!a) return;
      if (b.dataset.probar) {
        probarFondo(a.tipo === "fondo" ? { elegido: a.pieza } : { barra: a.pieza }, a.nombre, () => foco(`[data-probar="${id}"]`));
      } else if (b.dataset.comprar) {
        const queda = saldo() - a.precio;
        if (!confirm(t(`¿Comprar «${a.nombre}» por ${a.precio} monedas? Te quedarán ${queda}.`, `Buy “${a.nombre}” for ${a.precio} coins? You'll have ${queda} left.`))) return;
        if (!comprar(a.id, a.precio)) return;
        sonar("moneda");
        decir(t(`«${a.nombre}» ya es tuyo. Pulsa «Usar» para ponértelo.`, `“${a.nombre}” is yours. Press “Use” to put it on.`));
        accion("bazar:comprar");
        foco(`[data-usar="${id}"]`);
      } else if (!enUso(a)) {
        if (a.tipo === "simbolo") {
          if (!ponerSimbolo(a.pieza)) { decir(t("Primero crea tu perfil: escribe un nombre y elige tu símbolo.", "Create your profile first: type a name and pick your symbol.")); ventanaPerfil("avatar"); return; }
        } else guardarFondo({ ...leerFondo(), ...(a.tipo === "fondo" ? { elegido: a.pieza } : { barra: a.pieza }) });
        sonar("elegir");
        decir(t(`«${a.nombre}» en uso.`, `“${a.nombre}” in use.`));
        pintar();
        foco(`[data-usar="${id}"]`);
      }
    });
    pintar();
  } });
}
