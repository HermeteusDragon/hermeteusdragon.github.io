/* Ventana «Personalizar»: fondo de pantalla del escritorio.
   Se elige entre el fondo por defecto (la rejilla de puntos), los fondos predefinidos de datos/fondos.json
   o una imagen propia. La imagen propia se reduce en el navegador (JPEG, como mucho 1920 px) y se guarda
   solo en este dispositivo (clave gos_fondo); nunca se envía a ningún sitio. Viaja con el perfil al exportarlo. */
import * as V from "./ventanas.js";
import { esc, datos } from "./util.js";
import { t } from "./idioma.js";

const CLAVE = "gos_fondo";
const VERSION = 1;
const LADO_MAX = 1920;            // lado más largo de la imagen propia, en píxeles
const MAX_DATOS = 900_000;        // tamaño máximo de la imagen propia ya reducida (en texto), para que quepa en el navegador
const MAX_ORIGINAL = 25 * 1024 * 1024;
const IMAGEN_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ID_OK = /^[a-z0-9_-]{1,40}$/;

const predefinidos = () => (datos.fondos?.fondos || []).filter((f) => ID_OK.test(f.id || "") && f.imagen);

/* Deja un fondo válido o null. elegido: "defecto", "propio" o el id de un fondo predefinido. */
export function limpiarFondo(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const imagen = typeof o.imagen === "string" && o.imagen.length <= MAX_DATOS && IMAGEN_OK.test(o.imagen) ? o.imagen : null;
  let elegido = typeof o.elegido === "string" ? o.elegido : "defecto";
  if (elegido === "propio" ? !imagen : elegido !== "defecto" && !ID_OK.test(elegido)) elegido = "defecto";
  return imagen ? { v: VERSION, elegido, imagen } : { v: VERSION, elegido };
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
  let url = null, movil = null;   // movil: versión vertical para el móvil en vertical (si la hay)
  if (f.elegido === "propio") url = f.imagen;
  else if (f.elegido !== "defecto") {
    const p = predefinidos().find((x) => x.id === f.elegido);
    url = p?.imagen || null;
    movil = p?.imagen_movil || null;
  }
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
  V.abrir({ id: "personalizar", titulo: t("Personalizar", "Customise"), icono: "personalizar", ancho: 560, alto: 560, pintar: (c) => {
    c.innerHTML = `<div class="personalizar">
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
      </div>`;
    const caja = c.querySelector(".fondos");
    const estado = c.querySelector("#fondo-estado");
    const archivo = c.querySelector("#fondo-archivo");
    const decir = (txt) => { estado.textContent = txt; };

    const pintar = () => {
      const f = leerFondo();
      const ops = [
        { id: "defecto", nombre: t("Por defecto", "Default"), clase: "fondo-defecto" },
        ...predefinidos().map((p) => ({ id: p.id, nombre: p.nombre || p.id, img: p.miniatura || p.imagen })),
        { id: "propio", nombre: t("Tu imagen", "Your image"), img: f.imagen, clase: f.imagen ? "" : "fondo-vacio" },
      ];
      caja.innerHTML = ops.map((o) => `<button type="button" role="radio" class="fondo-op ${o.clase || ""}" data-fondo="${esc(o.id)}" aria-checked="${f.elegido === o.id}">
          <span class="fondo-pic">${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy" draggable="false">` : o.id === "propio" ? `<b>+</b>` : ""}</span>
          <span class="fondo-nombre">${esc(o.nombre)}</span>
        </button>`).join("")
        + (predefinidos().length ? "" : `<p class="muted small fondos-pronto">${t("Pronto habrá fondos para elegir.", "Wallpapers to choose from are coming soon.")}</p>`);
      c.querySelector("#fondo-quitar").hidden = !f.imagen;
    };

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
      if (!guardarFondo({ elegido: "propio", imagen: d })) { decir(t("No cabe en el espacio de este navegador. Prueba con una imagen más sencilla.", "It doesn't fit in this browser's storage. Try a simpler image.")); return; }
      decir(t("Fondo cambiado.", "Wallpaper changed."));
      pintar();
    });
    c.querySelector("#fondo-quitar").addEventListener("click", () => {
      const f = leerFondo();
      guardarFondo({ elegido: f.elegido === "propio" ? "defecto" : f.elegido });
      decir(t("Imagen quitada.", "Image removed."));
      pintar();
      c.querySelector("#fondo-subir").focus();
    });
    pintar();
  } });
}
