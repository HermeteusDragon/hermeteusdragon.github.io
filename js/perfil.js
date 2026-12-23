/* Perfil de quien visita la Guarida: nombre y avatar (un hexágono con un color y un símbolo).
   Se guarda solo en este dispositivo (clave gos_perfil); no hay cuentas ni servidor.
   Para llevarlo a otro dispositivo se exporta como código o archivo y se importa allí.
   Los logros (js/logros.js) tienen su propia clave, para conseguirlos también sin perfil, y viajan al exportar. */
import * as V from "./ventanas.js";
import { esc, guardado } from "./util.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";
import { leerFondo, limpiarFondo, guardarFondo } from "./personalizar.js";
import { accion, leerLogros, unirLogros, limpiarLogros, pintarLogros } from "./logros.js";
import { leerCodigos, limpiarCodigos, unirCodigos, misPremios, premio, esPremio, siCambianCodigos, cargarPremios } from "./codigos.js";
import { coleccion, elegidaALaVista } from "./coleccion.js";
import { leerBazar, limpiarBazar, unirBazar, tiene, siCambianMonedas, monedaEscondida } from "./monedas.js";

const CLAVE = "gos_perfil";
const VERSION = 1;          // sube si cambia la forma del dato, y pasa lo viejo a lo nuevo en limpiar()
const MAX_NOMBRE = 20;
const PREFIJO = "GOS1.";    // así empieza un código de perfil exportado

/* Colores del hexágono (los mismos degradados que el escritorio). */
export const COLORES = {
  azul: "linear-gradient(150deg, #2fe0ff, #0a78d6 50%, #0b1f6b)",
  forja: "linear-gradient(150deg, #ffb02e, #7c5cff 50%, #2a1a6e)",
  morado: "linear-gradient(150deg, #9b84ff, #7c5cff 55%, #3b2a97)",
  indigo: "linear-gradient(150deg, #8b96ff, #5865f2 55%, #2c318f)",
  verde: "linear-gradient(150deg, #7cc4d8, #0b5d3a 55%, #062b2f)",
  rojo: "linear-gradient(150deg, #ff7a45, #b4232c 55%, #3b0a1a)",
  rosa: "linear-gradient(150deg, #ff7ac6, #c0268f 50%, #4a0d4f)",
  oro: "linear-gradient(150deg, #ffd25e, #b8791a 55%, #4a2c08)",
};

/* Símbolos del avatar (SVG 24x24). «inicial» es la primera letra del nombre. */
const p = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const SIMBOLOS = {
  inicial: null,
  llama: p("M12 2c1 4 5.5 6 5.5 11.5a5.5 5.5 0 0 1-11 0c0-2.7 1.6-4.4 2.7-5.4.2 2.1 1 3.2 2.2 3.8C11 9 10.8 5.6 12 2z"),
  estrella: p("m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3l-6.2 3.6 1.6-7L2 9.2l7.1-.6z"),
  corona: p("M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"),
  escudo: p("M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"),
  gema: p("M7 3h10l4 6-9 12L3 9zm-1.2 6 6.2 8.3L18.2 9z"),
  rayo: p("M13 2 4 14h7l-1 8 9-12h-7z"),
  luna: p("M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.4A5.5 5.5 0 0 1 13.4 3.1L12 3z"),
  corazon: p("M12 21s-8.5-5.4-8.5-11.2A4.6 4.6 0 0 1 12 7.2a4.6 4.6 0 0 1 8.5 2.6C20.5 15.6 12 21 12 21z"),
  mando: p("M7 7h10a5 5 0 0 1 4.9 6l-.6 3a2.5 2.5 0 0 1-4.3 1.2L15 15H9l-2 2.2A2.5 2.5 0 0 1 2.7 16l-.6-3A5 5 0 0 1 7 7zm0 3v1.5H5.5V13H7v1.5h1.5V13H10v-1.5H8.5V10zm9.5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm-2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"),
  moneda: p("M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM11 8h2v1.1c1.2.3 2 1.1 2 2.2h-2c0-.4-.4-.7-1-.7s-1 .3-1 .7c0 .5.5.6 1.3.8 1.4.3 2.7.8 2.7 2.4 0 1.1-.8 1.9-2 2.2V18h-2v-1.1c-1.2-.3-2-1.2-2-2.3h2c0 .5.4.8 1 .8s1-.3 1-.7c0-.5-.5-.6-1.4-.8-1.3-.3-2.6-.8-2.6-2.4 0-1.1.8-1.9 2-2.2z"),
};
/* Símbolos que se compran en el Bazar (datos/bazar.json); aquí, el dibujo y el nombre. */
const q = (d) => p(d).replace("<path", '<path fill-rule="evenodd"');
export const SIMBOLOS_BAZAR = {
  huevo: q("M12 2c4 0 7.200 6.200 7.200 11.200a7.200 7.200 0 0 1-14.400 0C4.800 8.200 8 2 12 2zM9.600 8.200a1.600 1.600 0 1 0 0 3.200 1.600 1.600 0 0 0 0-3.200zm5 3.600a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zm-5.300 3.800a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z"),
  garra: q("M4.500 3c3.600 4.500 4 11 .8 18C6 14.500 5.600 9 4.500 3zM10.500 2c4 5.200 4.400 12.700.8 20.500C12 15.500 11.700 9 10.500 2zM16.500 3c3.600 4.500 4 11 .8 18 .7-6.500.3-12-.8-18z"),
  espada: q("M21 3l-.8 5.200-8.800 8.800-4.400-4.400L15.800 3.800zM5.200 12.200l6.600 6.600-1.700 1.700-2.300-2.300-2.700 2.700L3 18.800l2.700-2.700-2.200-2.200z"),
  ancla: q("M12 1.800a3.100 3.100 0 0 1 1.300 5.900v1.800H16v2.200h-2.700v7.600c2.400-.5 4.200-2 4.900-4.100l-1.600.4 2.900-4.300 2 4.900-1.300-.4C19.100 19.600 16 22.200 12 22.200s-7.100-2.600-8.200-6.400l-1.300.4 2-4.900 2.900 4.300-1.600-.4c.7 2.100 2.500 3.600 4.900 4.100v-7.600H8V9.500h2.700V7.700A3.100 3.100 0 0 1 12 1.800zm0 1.900a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z"),
  seta: q("M12 2.500c5.600 0 9.600 3.900 9.600 8.500 0 1.300-.9 2-2.100 2h-4.300l.9 6.400c.2 1.200-.6 2.100-1.700 2.100H9.600c-1.100 0-1.900-.9-1.700-2.100l.9-6.400H4.500c-1.200 0-2.100-.7-2.100-2 0-4.600 4-8.500 9.600-8.500zM7.600 7.200a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm5.300-2.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm3.900 3.300a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800z"),
  calavera: q("M12 2c5.100 0 8.700 3.500 8.700 8.200 0 2.700-1.200 4.800-3 6.200V20c0 .8-.7 1.500-1.500 1.500H7.800c-.8 0-1.500-.7-1.500-1.500v-3.600c-1.800-1.400-3-3.500-3-6.200C3.300 5.500 6.900 2 12 2zM8.500 8.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zm7 0a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM12 13.600l-1.300 2.600h2.600zM9.500 18.400v3.100h1v-3.100zm4 0v3.100h1v-3.100z"),
};
const NOMBRES_BAZAR = {
  huevo: ["Huevo", "Egg"], garra: ["Garra", "Claw"], espada: ["Espada", "Sword"], ancla: ["Ancla", "Anchor"], seta: ["Seta", "Mushroom"], calavera: ["Calavera", "Skull"],
};
const dibujo = (id) => (Object.hasOwn(SIMBOLOS, id) ? SIMBOLOS[id] : Object.hasOwn(SIMBOLOS_BAZAR, id) ? SIMBOLOS_BAZAR[id] : premio(id)?.dibujo);   // undefined: no existe, o es un premio que aún no se ha abierto
export const dibujoDe = (id) => dibujo(id);   // para el carné (js/carne.js)
const NOMBRES_SIMBOLO = {
  inicial: ["Inicial", "Initial"], llama: ["Llama", "Flame"], estrella: ["Estrella", "Star"], corona: ["Corona", "Crown"],
  escudo: ["Escudo", "Shield"], gema: ["Gema", "Gem"], rayo: ["Rayo", "Lightning"], luna: ["Luna", "Moon"],
  corazon: ["Corazón", "Heart"], mando: ["Mando", "Gamepad"], moneda: ["Moneda", "Coin"],
};
const NOMBRES_COLOR = {
  azul: ["Azul", "Blue"], forja: ["Forja", "Forge"], morado: ["Morado", "Purple"], indigo: ["Índigo", "Indigo"],
  verde: ["Verde", "Green"], rojo: ["Rojo", "Red"], rosa: ["Rosa", "Pink"], oro: ["Oro", "Gold"],
};

/* Icono de la barra cuando aún no hay perfil: una silueta. */
const SILUETA = p("M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z");

/* Deja un nombre seguro: sin caracteres de control, espacios de sobra ni más de 20 letras. */
const limpiarNombre = (s) => Array.from(String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trimStart())
  .slice(0, MAX_NOMBRE).join("");

/* Comprueba un perfil (del almacenamiento o importado). Devuelve uno válido o null. */
function limpiar(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const nombre = limpiarNombre(o.nombre).trim();
  const color = Object.hasOwn(COLORES, o.color) ? o.color : "morado";
  const simbolo = dibujo(o.simbolo) !== undefined || esPremio(o.simbolo) ? o.simbolo : "inicial";
  return { v: VERSION, nombre, color, simbolo };
}

export const leerPerfil = () => limpiar(guardado.leer(CLAVE));
const guardar = (pf) => { guardado.escribir(CLAVE, pf); avisar(); accion("perfil:crear"); };

/* Quien quiera enterarse de los cambios (la barra de tareas). */
const oyentes = new Set();
export const siCambiaPerfil = (f) => oyentes.add(f);
const avisar = () => oyentes.forEach((f) => f(leerPerfil()));

/* Cambia el símbolo desde el Bazar. Devuelve false si aún no hay perfil. */
export function ponerSimbolo(simbolo) {
  const pf = leerPerfil();
  if (!pf?.nombre) return false;
  guardar(limpiar({ ...pf, simbolo }));
  repintarVentana?.();
  return true;
}
let repintarVentana = null;   // si la ventana está abierta
siCambianMonedas(() => repintarVentana?.());
siCambianCodigos(() => { if (esPremio(leerPerfil()?.simbolo)) avisar(); repintarVentana?.(); });

/* Avatar en HTML: hexágono con su color y su símbolo (o la inicial). tam: "sm", "md" o "" (grande). */
export function avatar(pf, tam = "") {
  const color = COLORES[pf?.color] || COLORES.morado;
  const sim = pf?.simbolo && dibujo(pf.simbolo);
  const letra = Array.from((pf?.nombre || "?").trim() || "?")[0].toLocaleUpperCase();
  return `<span class="hex avatar ${tam}" style="background:${color}">${sim || `<b class="avatar-letra">${esc(letra)}</b>`}</span>`;
}

/* Icono del botón de la barra de tareas: el avatar, o la silueta si no hay perfil. */
export const iconoBarra = (pf) => (pf ? avatar(pf, "tb") : SILUETA);

/* ── Exportar e importar ── */
/* Lo que se exporta: el perfil, el fondo de pantalla (con la imagen propia, si hay), los logros, lo del Bazar y los premios de los códigos. */
const MAX_EXPORTADO = 2_000_000;   // la imagen propia ocupa casi todo
const exportado = () => ({ app: "GuaridaOS", perfil: leerPerfil(), fondo: leerFondo(), logros: leerLogros(), bazar: leerBazar(), codigos: leerCodigos() });

/* Código: PREFIJO + JSON en base64 (sirve con letras con acentos y emojis). Se hace a trozos: con imagen es largo. */
function aCodigo() {
  const bytes = new TextEncoder().encode(JSON.stringify(exportado()));
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return PREFIJO + btoa(bin);
}
/* Devuelve { perfil, fondo, logros, bazar, codigos } si el texto (código o archivo) es un perfil válido; si no, null. */
function deTexto(texto) {
  let s = String(texto || "").trim();
  if (s.length > MAX_EXPORTADO * 1.4) return null;
  try {
    if (s.startsWith(PREFIJO)) s = new TextDecoder().decode(Uint8Array.from(atob(s.slice(PREFIJO.length).replace(/\s/g, "")), (c) => c.charCodeAt(0)));
    const o = JSON.parse(s);
    if (o?.app !== "GuaridaOS") return null;
    const pf = limpiar(o.perfil);
    return pf && pf.nombre ? { perfil: pf, fondo: o.fondo === undefined ? null : limpiarFondo(o.fondo), logros: limpiarLogros(o.logros), bazar: limpiarBazar(o.bazar), codigos: limpiarCodigos(o.codigos) } : null;
  } catch { return null; }
}

function descargar() {
  const datos = JSON.stringify(exportado(), null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([datos], { type: "application/json" }));
  a.download = "guaridaos-perfil.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ── Ventana «Perfil» ── */
export function ventanaPerfil(pestana) {
  const el = V.abrir({ id: "perfil", titulo: t("Perfil", "Profile"), icono: "perfil", ancho: 480, alto: 600, pintar: (c) => {
    let pf = leerPerfil() || { v: VERSION, nombre: "", color: "morado", simbolo: "inicial" };
    const n = (par) => t(par[0], par[1]);

    /* Pestañas: para añadir una, ponla en esta lista y su contenido en un <div class="perfil-panel" data-panel="id">. */
    const PESTANAS = [
      ["avatar", t("Nombre y avatar", "Name and avatar")],
      ["logros", t("Logros", "Achievements")],
      ["copia", t("Exportar / importar", "Export / import")],
    ];
    c.innerHTML = `<div class="perfil">
        <div class="perfil-cab"><span class="perfil-av"></span><div><h2 class="perfil-nombre"></h2><p class="muted small perfil-estado" role="status"></p></div></div>
        <div class="perfil-pestanas" role="tablist" aria-label="${t("Secciones del perfil", "Profile sections")}">
          ${PESTANAS.map(([id, nombre], i) => `<button type="button" role="tab" id="perfil-tab-${id}" aria-controls="perfil-panel-${id}" data-tab="${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${nombre}</button>`).join("")}
        </div>
        <div class="perfil-panel" data-panel="avatar" id="perfil-panel-avatar" role="tabpanel" aria-labelledby="perfil-tab-avatar">
        <label class="perfil-campo"><span>${t("Nombre", "Name")}</span>
          <input type="text" id="perfil-nombre" maxlength="${MAX_NOMBRE * 2}" autocomplete="nickname" spellcheck="false" placeholder="${t("Cómo quieres que te llame", "What should I call you")}"></label>
        <h3>${t("Color", "Colour")}</h3>
        <div class="perfil-colores" role="radiogroup" aria-label="${t("Color del avatar", "Avatar colour")}">
          ${Object.entries(COLORES).map(([k, g]) => `<button type="button" role="radio" data-color="${k}" aria-label="${n(NOMBRES_COLOR[k])}" title="${n(NOMBRES_COLOR[k])}" style="background:${g}"></button>`).join("")}
        </div>
        <h3>${t("Símbolo", "Symbol")}</h3>
        <div class="perfil-col"><div class="perfil-simbolos col-lista" role="radiogroup" aria-label="${t("Símbolo del avatar", "Avatar symbol")}"></div></div>
        <div class="actions"><button type="button" class="btn ghost" data-abrir-bazar>${t("Más en el Bazar", "More at the Bazaar")}</button></div>
        <p class="muted small">${t("Tu perfil se guarda solo en este dispositivo: no hay cuentas y no lo vemos nunca.", "Your profile is only stored on this device: there are no accounts and we never see it.")}</p>
        <div class="actions perfil-fin"><button type="button" class="btn ghost" id="perfil-borrar">${t("Borrar mi perfil", "Delete my profile")}</button></div>
        </div>

        <div class="perfil-panel" data-panel="logros" id="perfil-panel-logros" role="tabpanel" aria-labelledby="perfil-tab-logros" hidden></div>

        <div class="perfil-panel" data-panel="copia" id="perfil-panel-copia" role="tabpanel" aria-labelledby="perfil-tab-copia" hidden>
        <h3>${t("Llevar tu perfil a otro dispositivo", "Take your profile to another device")}</h3>
        <p class="small">${t("Exporta tu perfil aquí e impórtalo en el otro navegador o móvil.", "Export your profile here and import it in the other browser or phone.")} ${t("Incluye tus logros, tus monedas, lo que tengas del Bazar, los premios de tus códigos, tu fondo de pantalla y el color de la barra.", "It includes your achievements, your coins, what you have from the Bazaar, your code rewards, your wallpaper and your taskbar colour.")}</p>
        <div class="actions perfil-export">
          <button type="button" class="btn ghost" id="perfil-copiar">${t("Copiar código", "Copy code")}</button>
          <button type="button" class="btn ghost" id="perfil-bajar">${t("Descargar archivo", "Download file")}</button>
        </div>
        <label class="perfil-campo"><span>${t("Importar: pega aquí el código", "Import: paste the code here")}</span>
          <textarea id="perfil-codigo" rows="2" spellcheck="false" autocomplete="off" placeholder="GOS1.…"></textarea></label>
        <div class="actions perfil-import">
          <button type="button" class="btn ghost" id="perfil-abrir">${t("Abrir archivo", "Open file")}</button>
          <button type="button" class="btn" id="perfil-importar">${t("Importar", "Import")}</button>
          <input type="file" id="perfil-archivo" accept=".json,.txt,application/json,text/plain" hidden>
        </div>
        <p class="muted small">${t("Al importar, el perfil de este dispositivo se cambia por el importado. Los logros se suman: no pierdes ninguno.", "Importing replaces the profile on this device with the imported one. Achievements are added together: you don't lose any.")}</p>
        ${monedaEscondida("perfil")}
        </div>
      </div>`;

    /* Cambiar de pestaña: con clic o con las flechas del teclado. */
    const tabs = [...c.querySelectorAll("[data-tab]")];
    const ir = (id, foco = false) => {
      tabs.forEach((b) => { const si = b.dataset.tab === id; b.setAttribute("aria-selected", si); b.tabIndex = si ? 0 : -1; if (si && foco) b.focus(); });
      c.querySelectorAll(".perfil-panel").forEach((p) => { p.hidden = p.dataset.panel !== id; });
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

    const campo = c.querySelector("#perfil-nombre");
    const estado = c.querySelector(".perfil-estado");
    const decir = (txt) => { estado.textContent = txt; };

    /* Los símbolos de siempre, los comprados en el Bazar y los de los códigos. */
    const LOTE = 32, alAbrir = pf.simbolo;
    const ponerSimbolos = coleccion(c.querySelector(".perfil-col"), {
      lote: LOTE, etiqueta: t("símbolos", "symbols"),
      filtros: { deserie: [t("De serie", "Built-in"), (x) => !x.de], bazar: [t("Bazar", "Bazaar"), (x) => x.de === "bazar"], codigos: [t("Códigos", "Codes"), (x) => x.de === "codigos"] },
      html: (x) => `<button type="button" role="radio" data-simbolo="${x.id}" aria-checked="${x.id === pf.simbolo}" aria-label="${esc(x.nombre)}" title="${esc(x.nombre)}" style="background:${COLORES[pf.color]}">${x.svg || "Aa"}</button>`,
    });
    const pintarSimbolos = () => ponerSimbolos(elegidaALaVista([
      ...Object.entries(SIMBOLOS).map(([id, svg]) => ({ id, svg, nombre: n(NOMBRES_SIMBOLO[id]) })),
      ...Object.entries(SIMBOLOS_BAZAR).filter(([id]) => tiene(`simbolo-${id}`) || pf.simbolo === id).map(([id, svg]) => ({ id, svg, nombre: n(NOMBRES_BAZAR[id]), de: "bazar" })),
      ...misPremios().filter((p) => p.dibujo).reverse().map((p) => ({ id: p.id, svg: p.dibujo, nombre: p.nombre, de: "codigos" })),
    ], alAbrir, LOTE, 1));
    const pintar = () => {
      c.querySelector(".perfil-av").innerHTML = avatar(pf, "md");
      c.querySelector(".perfil-nombre").textContent = pf.nombre || t("Sin nombre", "No name yet");
      c.querySelectorAll("[data-color]").forEach((b) => b.setAttribute("aria-checked", b.dataset.color === pf.color));
      pintarSimbolos();
      const hay = !!leerPerfil();
      c.querySelectorAll("#perfil-copiar, #perfil-bajar, #perfil-borrar").forEach((b) => { b.disabled = !hay; });
    };
    /* Se guarda al momento, en cuanto hay un nombre. */
    const cambiar = (cambios) => {
      pf = { ...pf, ...cambios };
      if (pf.nombre.trim()) { guardar(limpiar(pf)); decir(t("Guardado en este dispositivo.", "Saved on this device.")); }
      else decir(t("Escribe un nombre para guardar tu perfil.", "Type a name to save your profile."));
      pintar();
    };

    campo.value = pf.nombre;
    campo.addEventListener("input", () => {
      const limpio = limpiarNombre(campo.value);
      if (limpio !== campo.value) campo.value = limpio;
      cambiar({ nombre: limpio });
    });
    c.querySelectorAll("[data-color]").forEach((b) => b.addEventListener("click", () => cambiar({ color: b.dataset.color })));
    c.querySelector(".perfil-simbolos").addEventListener("click", (e) => { const b = e.target.closest("[data-simbolo]"); if (b) cambiar({ simbolo: b.dataset.simbolo }); });
    repintarVentana = () => {   // algo ha cambiado en el Bazar
      if (!c.isConnected) { repintarVentana = null; return; }
      pf = { ...pf, simbolo: leerPerfil()?.simbolo || pf.simbolo };
      pintar();
    };

    c.querySelector("#perfil-copiar").addEventListener("click", async () => {
      const codigo = aCodigo();
      try { await navigator.clipboard.writeText(codigo); sonar("hecho"); decir(t("Código copiado. Pégalo en el otro dispositivo, en «Importar».", "Code copied. Paste it on the other device, under “Import”.")); }
      catch { const area = c.querySelector("#perfil-codigo"); area.value = codigo; area.select(); decir(t("No he podido copiarlo solo: cópialo del recuadro.", "I couldn't copy it automatically: copy it from the box.")); }
    });
    c.querySelector("#perfil-bajar").addEventListener("click", () => { descargar(); sonar("hecho"); decir(t("Archivo descargado.", "File downloaded.")); });

    const importar = (texto) => {
      const leido = deTexto(texto);
      const nuevo = leido?.perfil;
      if (!nuevo) { sonar("error"); decir(t("Ese código o archivo no es un perfil de GuaridaOS.", "That code or file isn't a GuaridaOS profile.")); return; }
      const actual = leerPerfil();
      if (actual && !confirm(t(`Se cambiará tu perfil «${actual.nombre}» por «${nuevo.nombre}». ¿Seguir?`, `Your profile “${actual.nombre}” will be replaced by “${nuevo.nombre}”. Continue?`))) return;
      guardar(nuevo);
      unirLogros(leido.logros);
      unirBazar(leido.bazar);
      unirCodigos(leido.codigos);
      const sinSitio = leido.fondo && !guardarFondo(leido.fondo);
      pf = nuevo;
      campo.value = pf.nombre;
      c.querySelector("#perfil-codigo").value = "";
      pintar();
      sonar(sinSitio ? "error" : "hecho");
      decir(sinSitio ? t("Perfil importado, pero el fondo no cabe en este navegador.", "Profile imported, but the wallpaper doesn't fit in this browser.") : t("Perfil importado.", "Profile imported."));
    };
    c.querySelector("#perfil-importar").addEventListener("click", () => importar(c.querySelector("#perfil-codigo").value));
    const archivo = c.querySelector("#perfil-archivo");
    c.querySelector("#perfil-abrir").addEventListener("click", () => archivo.click());
    archivo.addEventListener("change", async () => {
      const f = archivo.files[0];
      archivo.value = "";
      if (!f) return;
      if (f.size > MAX_EXPORTADO * 1.4) { sonar("error"); decir(t("Ese archivo no es un perfil de GuaridaOS.", "That file isn't a GuaridaOS profile.")); return; }
      importar(await f.text());
    });

    c.querySelector("#perfil-borrar").addEventListener("click", () => {
      if (!confirm(t("Se borrará tu perfil de este dispositivo. Si no lo has exportado, no se puede recuperar. ¿Seguir?", "Your profile will be deleted from this device. If you haven't exported it, it can't be recovered. Continue?"))) return;
      try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
      avisar();
      pf = { v: VERSION, nombre: "", color: "morado", simbolo: "inicial" };
      campo.value = "";
      pintar();
      decir(t("Perfil borrado.", "Profile deleted."));
    });

    pintar();
    cargarPremios();   // los símbolos de los códigos que aún no se han abierto
    pintarLogros(c.querySelector('[data-panel="logros"]'));
    if (!pf.nombre) decir(t("Escribe un nombre para guardar tu perfil.", "Type a name to save your profile."));
  } });
  if (typeof pestana === "string") el.querySelector(`[data-tab="${pestana}"]`)?.click();
}
