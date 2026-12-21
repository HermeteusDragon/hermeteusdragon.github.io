/* Ventana «Personalizar»: modo noche / día, fondo de pantalla del escritorio y color de la barra de tareas.
   Se elige entre el fondo por defecto (la rejilla de puntos), los fondos predefinidos de datos/fondos.json
   o una imagen propia. La imagen propia se reduce en el navegador (JPEG, como mucho 1920 px) y se guarda
   solo en este dispositivo (clave gos_fondo); nunca se envía a ningún sitio. Viaja con el perfil al exportarlo. */
import * as V from "./ventanas.js";
import { esc, datos, guardado } from "./util.js";
import { t } from "./idioma.js";

const CLAVE = "gos_fondo";
const VERSION = 1;
const LADO_MAX = 1920;            // lado más largo de la imagen propia, en píxeles
const MAX_DATOS = 900_000;        // tamaño máximo de la imagen propia ya reducida (en texto), para que quepa en el navegador
const MAX_ORIGINAL = 25 * 1024 * 1024;
const IMAGEN_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ID_OK = /^[a-z0-9_-]{1,40}$/;

/* Colores de la barra de tareas (borde e iconos): [nombre, nombre_en, color en modo noche, color en modo día].
   El de modo día es más oscuro para que se vea sobre la barra blanca. */
export const COLORES_BARRA = {
  cian:    ["Cian", "Cyan", "#38bdf8", "#0b7fc0"],
  morado:  ["Morado", "Purple", "#9b84ff", "#5b3fd6"],
  indigo:  ["Índigo", "Indigo", "#8b96ff", "#4752c4"],
  verde:   ["Verde", "Green", "#4ade80", "#15803d"],
  rojo:    ["Rojo", "Red", "#ff6b78", "#c81e33"],
  rosa:    ["Rosa", "Pink", "#ff7ac6", "#b8217f"],
  naranja: ["Naranja", "Orange", "#ff9a4d", "#c2540a"],
  oro:     ["Oro", "Gold", "#ffcb52", "#9a6700"],
  blanco:  ["Blanco", "White", "#f1f3ff", "#1a1d33"],
};

/* ── Modo noche / día (clave gos_tema; el principio de index.html lo aplica al cargar) ── */
let repintarVentana = null;   // si la ventana está abierta, para marcar el modo nuevo
export function ponerTema(modo) {
  const html = document.documentElement;
  if (modo !== "dark" && modo !== "light") return;
  html.classList.add("theme-anim");
  html.dataset.theme = modo;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = modo === "dark" ? "#0a0c18" : "#e9ecf5";
  guardado.escribir("gos_tema", modo);
  setTimeout(() => html.classList.remove("theme-anim"), 400);
  repintarVentana?.();
}
export const cambiarTema = () => ponerTema(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

const PATRONES = new Set(["panal", "plano", "aurora"]);   // fondos dibujados con CSS (css/guarida.css, «Fondos dibujados»)
const predefinidos = () => (datos.fondos?.fondos || []).filter((f) => ID_OK.test(f.id || "") && (f.imagen || PATRONES.has(f.patron)));

/* Deja un fondo válido o null. elegido: "defecto", "propio" o el id de un fondo predefinido. */
export function limpiarFondo(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const imagen = typeof o.imagen === "string" && o.imagen.length <= MAX_DATOS && IMAGEN_OK.test(o.imagen) ? o.imagen : null;
  let elegido = typeof o.elegido === "string" ? o.elegido : "defecto";
  if (elegido === "propio" ? !imagen : elegido !== "defecto" && !ID_OK.test(elegido)) elegido = "defecto";
  const f = { v: VERSION, elegido };
  if (imagen) f.imagen = imagen;
  if (Object.hasOwn(COLORES_BARRA, o.barra)) f.barra = o.barra;   // sin «barra»: la de siempre
  return f;
}

export function leerFondo() {
  try { return limpiarFondo(JSON.parse(localStorage.getItem(CLAVE))) || { v: VERSION, elegido: "defecto" }; }
  catch { return { v: VERSION, elegido: "defecto" }; }
}

/* Guarda y aplica. Devuelve false si el navegador no tiene sitio (o no deja guardar). */
export function guardarFondo(f) {
  const limpio = limpiarFondo(f);
  if (!limpio) return false;
  try { localStorage.setItem(CLAVE, JSON.stringify(limpio)); }
  catch { return false; }
  aplicarFondo();
  return true;
}

/* Pone el fondo elegido en el escritorio (o quita el que hubiera). */
export function aplicarFondo() {
  const f = leerFondo();
  const html = document.documentElement;
  let url = null, movil = null, patron = null;   // movil: versión vertical para el móvil en vertical (si la hay)
  if (f.elegido === "propio") url = f.imagen;
  else if (f.elegido !== "defecto") {
    const p = predefinidos().find((x) => x.id === f.elegido);
    if (PATRONES.has(p?.patron)) patron = p.patron;
    else { url = p?.imagen || null; movil = p?.imagen_movil || null; }
  }
  if (patron) html.dataset.patron = patron; else delete html.dataset.patron;
  // Dirección completa: si no, el CSS la buscaría dentro de la carpeta css/.
  const css = (u) => {
    if (u && !u.startsWith("data:")) { try { u = new URL(u, location.href).href; } catch { return null; } }
    return u ? `url("${String(u).replace(/["\\\n]/g, "")}")` : null;
  };
  url = css(url);
  movil = css(movil) || url;
  if (url) { html.style.setProperty("--fondo", url); html.style.setProperty("--fondo-movil", movil); }
  else { html.style.removeProperty("--fondo"); html.style.removeProperty("--fondo-movil"); }
  html.classList.toggle("con-fondo", !!url);
  // Color de la barra de tareas
  const col = COLORES_BARRA[f.barra];
  if (col) { html.style.setProperty("--barra-noche", col[2]); html.style.setProperty("--barra-dia", col[3]); }
  else { html.style.removeProperty("--barra-noche"); html.style.removeProperty("--barra-dia"); }
  html.classList.toggle("con-barra", !!col);
}

/* Reduce la imagen elegida a JPEG (como mucho LADO_MAX) hasta que quepa en MAX_DATOS. */
async function reducir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    let escala = Math.min(1, LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    for (let intento = 0; intento < 6; intento++) {
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.max(1, Math.round(img.naturalWidth * escala));
      lienzo.height = Math.max(1, Math.round(img.naturalHeight * escala));
      const ctx = lienzo.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      for (const q of [0.85, 0.75, 0.65]) {
        const d = lienzo.toDataURL("image/jpeg", q);
        if (d.length <= MAX_DATOS && IMAGEN_OK.test(d)) return d;
      }
      escala *= 0.8;
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

/* ── Ventana ── */
export function ventanaPersonalizar() {
  V.abrir({ id: "personalizar", titulo: t("Personalizar", "Customise"), icono: "personalizar", ancho: 560, alto: 720, pintar: (c) => {
    c.innerHTML = `<div class="personalizar">
        <h2>${t("Modo", "Mode")}</h2>
        <div class="modos" role="radiogroup" aria-label="${t("Modo noche o día", "Night or day mode")}">
          <button type="button" role="radio" class="modo-op" data-modo="dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.4A5.5 5.5 0 0 1 13.4 3.1L12 3z"/></svg>${t("Noche", "Night")}</button>
          <button type="button" role="radio" class="modo-op" data-modo="light"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 1h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z"/></svg>${t("Día", "Day")}</button>
        </div>
        <h2>${t("Fondo de pantalla", "Wallpaper")}</h2>
        <div class="fondos" role="radiogroup" aria-label="${t("Fondo de pantalla", "Wallpaper")}"></div>
        <div class="actions">
          <button type="button" class="btn" id="fondo-subir">${t("Subir una imagen", "Upload an image")}</button>
          <button type="button" class="btn ghost" id="fondo-quitar">${t("Quitar mi imagen", "Remove my image")}</button>
          <input type="file" id="fondo-archivo" accept="image/*" hidden>
        </div>
        <p class="muted small" role="status" id="fondo-estado"></p>
        <p class="muted small">${t("Tu imagen se reduce y se guarda solo en este dispositivo: no se envía a ningún sitio. Al exportar tu perfil, va con él.",
          "Your image is resized and only stored on this device: it isn't sent anywhere. When you export your profile, it goes with it.")}</p>
        <h2>${t("Barra de tareas", "Taskbar")}</h2>
        <p class="muted small">${t("Color del borde y de los iconos.", "Colour of the border and the icons.")}</p>
        <div class="barra-colores" role="radiogroup" aria-label="${t("Color de la barra de tareas", "Taskbar colour")}"></div>
      </div>`;
    const caja = c.querySelector(".fondos");
    const estado = c.querySelector("#fondo-estado");
    const archivo = c.querySelector("#fondo-archivo");
    const decir = (txt) => { estado.textContent = txt; };

    const pintar = () => {
      if (!c.isConnected) { repintarVentana = null; return; }
      const tema = document.documentElement.dataset.theme;
      c.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.modo === tema)));
      const f = leerFondo();
      const ops = [
        { id: "defecto", nombre: t("Por defecto", "Default"), clase: "fondo-defecto" },
        ...predefinidos().map((p) => PATRONES.has(p.patron) ? { id: p.id, nombre: p.nombre || p.id, patron: p.patron } : { id: p.id, nombre: p.nombre || p.id, img: p.miniatura || p.imagen }),
        { id: "propio", nombre: t("Tu imagen", "Your image"), img: f.imagen, clase: f.imagen ? "" : "fondo-vacio" },
      ];
      caja.innerHTML = ops.map((o) => `<button type="button" role="radio" class="fondo-op ${o.clase || ""}" data-fondo="${esc(o.id)}" aria-checked="${f.elegido === o.id}">
          <span class="fondo-pic"${o.patron ? ` data-patron="${esc(o.patron)}"` : ""}>${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy" draggable="false">` : o.id === "propio" ? `<b>+</b>` : ""}</span>
          <span class="fondo-nombre">${esc(o.nombre)}</span>
        </button>`).join("")
        + (predefinidos().length ? "" : `<p class="muted small fondos-pronto">${t("Pronto habrá fondos para elegir.", "Wallpapers to choose from are coming soon.")}</p>`);
      c.querySelector("#fondo-quitar").hidden = !f.imagen;
      const ops2 = [["", t("Por defecto", "Default")], ...Object.entries(COLORES_BARRA).map(([id, c2]) => [id, t(c2[0], c2[1])])];
      c.querySelector(".barra-colores").innerHTML = ops2.map(([id, nombre]) => {
        const col = COLORES_BARRA[id];
        return `<button type="button" role="radio" class="barra-op${id ? "" : " barra-defecto"}" data-barra="${id}" aria-checked="${(f.barra || "") === id}" aria-label="${esc(nombre)}" title="${esc(nombre)}"${col ? ` style="--c-noche:${col[2]};--c-dia:${col[3]}"` : ""}></button>`;
      }).join("");
    };
    repintarVentana = pintar;
    c.querySelector(".modos").addEventListener("click", (e) => {
      const b = e.target.closest("[data-modo]");
      if (b) ponerTema(b.dataset.modo);
    });
    c.querySelector(".barra-colores").addEventListener("click", (e) => {
      const b = e.target.closest("[data-barra]");
      if (!b) return;
      const f = leerFondo();
      delete f.barra;
      if (b.dataset.barra) f.barra = b.dataset.barra;
      guardarFondo(f);
      pintar();
      c.querySelector(`[data-barra="${b.dataset.barra}"]`)?.focus();
    });

    caja.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fondo]");
      if (!b) return;
      const f = leerFondo();
      if (b.dataset.fondo === "propio" && !f.imagen) { archivo.click(); return; }
      guardarFondo({ ...f, elegido: b.dataset.fondo });
      decir("");
      pintar();
    });
    c.querySelector("#fondo-subir").addEventListener("click", () => archivo.click());
    archivo.addEventListener("change", async () => {
      const a = archivo.files[0];
      archivo.value = "";
      if (!a) return;
      if (!a.type.startsWith("image/") || a.size > MAX_ORIGINAL) { decir(t("Elige una imagen (JPG, PNG o WebP) de menos de 25 MB.", "Choose an image (JPG, PNG or WebP) under 25 MB.")); return; }
      decir(t("Preparando la imagen…", "Preparing the image…"));
      let d = null;
      try { d = await reducir(a); } catch { d = null; }
      if (!d) { decir(t("No he podido abrir esa imagen. Prueba con otra (JPG o PNG).", "I couldn't open that image. Try another one (JPG or PNG).")); return; }
      if (!guardarFondo({ ...leerFondo(), elegido: "propio", imagen: d })) { decir(t("No cabe en el espacio de este navegador. Prueba con una imagen más sencilla.", "It doesn't fit in this browser's storage. Try a simpler image.")); return; }
      decir(t("Fondo cambiado.", "Wallpaper changed."));
      pintar();
    });
    c.querySelector("#fondo-quitar").addEventListener("click", () => {
      const f = leerFondo();
      guardarFondo({ elegido: f.elegido === "propio" ? "defecto" : f.elegido, barra: f.barra });
      decir(t("Imagen quitada.", "Image removed."));
      pintar();
      c.querySelector("#fondo-subir").focus();
    });
    pintar();
  } });
}
