/* Ventana «Personalizar»: modo noche / día, fondo de pantalla del escritorio y color de la barra de tareas.
   Se elige entre el fondo por defecto (la rejilla de puntos), los fondos predefinidos de datos/fondos.json
   o una imagen propia. La imagen propia se reduce en el navegador (JPEG, como mucho 1920 px) y se guarda
   solo en este dispositivo (clave gos_fondo); nunca se envía a ningún sitio. Viaja con el perfil al exportarlo. */
import * as V from "./ventanas.js";
import { esc, datos, guardado } from "./util.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";
import { pocoMovimiento, siCambianAjustes } from "./ajustes.js";
import { accion, VISTAS } from "./logros.js";
import { tiene, siCambianMonedas } from "./monedas.js";
import { misPremios, premio, esPremio, imagenesDe, siCambianCodigos, cargarPremios } from "./codigos.js";
import { coleccion, elegidaALaVista, pestanasHTML, conectarPestanas } from "./coleccion.js";
import { PERSONAJES, personajeActual, cambiarPersonaje } from "./asistente.js";

const CLAVE = "gos_fondo";
const VERSION = 1;
const LADO_MAX = 1920;            // lado más largo de la imagen propia, en píxeles
const MAX_DATOS = 900_000;        // tamaño máximo de la imagen propia ya reducida (en texto), para que quepa en el navegador
const MAX_ORIGINAL = 25 * 1024 * 1024;
const IMAGEN_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ID_OK = /^[a-z0-9_-]{1,40}$/;
const ZOOM_MAX = 4;

/* Encuadre de la imagen propia: dónde mira (x, y en %, 50 = centro) y cuánto se acerca (z, 1 = llena justo la pantalla).
   Se guarda uno para pantallas verticales (v: móviles de pie) y otro para horizontales (h: PC, móvil tumbado). */
const ENCUADRE_INICIAL = { x: 50, y: 50, z: 1 };
const orientacion = () => (innerHeight > innerWidth ? "v" : "h");
const entre = (n, a, b, def) => (typeof n === "number" && Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : def);
function limpiarEncuadre(e) {
  if (!e || typeof e !== "object") return null;
  const r = {};
  for (const k of ["v", "h"]) {
    const o = e[k];
    const red = (n) => Math.round(n * 100) / 100;
    if (o && typeof o === "object") r[k] = { x: red(entre(o.x, 0, 100, 50)), y: red(entre(o.y, 0, 100, 50)), z: red(entre(o.z, 1, ZOOM_MAX, 1)) };
  }
  return Object.keys(r).length ? r : null;
}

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

/* Bordes del Bazar, en degradado: lo mismo y, además, el degradado del borde en modo noche y en modo día. */
export const BORDES = {
  ascuas: ["Ascuas", "Embers", "#ff9a5c", "#b83a0a", "#ffd25e, #ff6b3d 45%, #e0284f", "#e09a1c, #c2410c 45%, #9f1239"],
  abisal: ["Abisal", "Abyssal", "#4ad0ff", "#0b6fa8", "#5ff5e0, #38a8f8 50%, #6a5bff", "#0d9488, #0b7fc0 50%, #4338ca"],
  aurora: ["Aurora", "Aurora", "#6ef0b0", "#0f7a52", "#4ade80, #38d5f8 50%, #c084fc", "#15803d, #0b7fc0 50%, #8b2fc9"],
  tesoro: ["Tesoro", "Treasure", "#ffd25e", "#8a5a00", "#fff3b0, #ffb02e 35%, #a8661a 65%, #ffe27a", "#c98a1c, #7a4a08 40%, #e0a030 70%, #8a4c0c"],
};
const colorBarra = (id) => (Object.hasOwn(COLORES_BARRA, id) ? COLORES_BARRA[id] : Object.hasOwn(BORDES, id) ? BORDES[id] : premio(id)?.borde || null);

/* ── Modo noche / día (clave gos_tema; js/inicio.js lo aplica al cargar) ── */
let repintarVentana = null;   // si la ventana está abierta, para marcar el modo nuevo
siCambianAjustes(() => repintarVentana?.());
siCambianMonedas(() => repintarVentana?.());
siCambianCodigos(() => { const f = leerFondo(); if (esPremio(f.elegido) || esPremio(f.barra)) aplicarFondo(); repintarVentana?.(); });
/* «auto»: modo día de 8:00 a 20:00 y noche el resto (si cambias las horas, cámbialas también en index.html). */
const temaDeHora = (h = new Date().getHours()) => (h >= 8 && h < 20 ? "light" : "dark");
const esAuto = () => guardado.leer("gos_tema") === "auto";
export function ponerTema(elegido) {
  if (!["dark", "light", "auto"].includes(elegido)) return;
  if (elegido !== (esAuto() ? "auto" : document.documentElement.dataset.theme)) sonar("tema");
  guardado.escribir("gos_tema", elegido);
  pintarTema(elegido === "auto" ? temaDeHora() : elegido);
}
/* Con el modo automático, mira cada poco (y al volver a la pestaña) si ya toca cambiar. */
export function vigilarTema() {
  const mirar = () => { if (!document.hidden && esAuto() && temaDeHora() !== document.documentElement.dataset.theme) pintarTema(temaDeHora()); };
  setInterval(mirar, 30000);
  document.addEventListener("visibilitychange", mirar);
}
function pintarTema(modo) {
  const html = document.documentElement;
  html.classList.add("theme-anim");
  html.dataset.theme = modo;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = modo === "dark" ? "#0a0c18" : "#e9ecf5";
  if (esPremio(leerFondo().elegido)) aplicarFondo();   // puede tener una imagen para cada modo
  setTimeout(() => html.classList.remove("theme-anim"), 400);
  repintarVentana?.();
}
export const cambiarTema = () => ponerTema(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

export const FONDOS_BAZAR = new Set(["guarida", "abismo", "bosque"]);   // se compran en el Bazar (datos/bazar.json)
const PATRONES = new Set(["panal", "plano", "aurora", "escamas", "constelacion"]);   // fondos dibujados con CSS (css/guarida.css, «Fondos dibujados»)
const predefinidos = () => (datos.fondos?.fondos || []).filter((f) => ID_OK.test(f.id || "") && (f.imagen || PATRONES.has(f.patron)));

/* Los que se mueven (css/guarida.css, «Fondos vivos») llevan la etiqueta «Animado», aquí y en el Bazar. */
const ANIMADOS = new Set(["escamas", "constelacion", ...FONDOS_BAZAR]);
export const etiquetaAnimado = (patron, animado = ANIMADOS.has(patron)) => (animado ? `<span class="fondo-animado">${t("Animado", "Animated")}</span>` : "");

/* Los fondos que se consiguen con un código (js/codigos.js). */
const premiados = () => misPremios().filter((p) => p.tipo === "fondo").map((p) => ({ id: p.id, nombre: p.nombre, img: p.mini, animado: p.animado }));

/* Los fondos del Bazar que ya son de quien visita. */
const comprados = () => (datos.bazar?.articulos || []).filter((a) => a.id?.startsWith("fondo-") && FONDOS_BAZAR.has(a.id.slice(6)) && tiene(a.id)).map((a) => ({ id: a.id.slice(6), nombre: a.nombre, patron: a.id.slice(6) }));

/* Para cambiar el fondo y el asistente por su nombre (js/dragoncore.js). */
export const misFondos = () => [
  { id: "defecto", nombre: t("Por defecto", "Default") },
  ...(leerFondo().imagen ? [{ id: "propio", nombre: t("Tu imagen", "Your image") }] : []),
  ...[...predefinidos(), ...comprados(), ...premiados()].map((f) => ({ id: f.id, nombre: f.nombre || f.id })),
];
export const repintarPersonalizar = () => repintarVentana?.();

/* Deja un fondo válido o null. elegido: "defecto", "propio" o el id de un fondo predefinido. */
export function limpiarFondo(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const imagen = typeof o.imagen === "string" && o.imagen.length <= MAX_DATOS && IMAGEN_OK.test(o.imagen) ? o.imagen : null;
  let elegido = typeof o.elegido === "string" ? o.elegido : "defecto";
  if (elegido === "forja") elegido = "guarida";                   // el fondo «Forja» se cambió por la Guarida
  if (elegido === "propio" ? !imagen : elegido !== "defecto" && !ID_OK.test(elegido)) elegido = "defecto";
  const f = { v: VERSION, elegido };
  if (imagen) f.imagen = imagen;
  const enc = imagen && limpiarEncuadre(o.encuadre);
  if (enc) f.encuadre = enc;                                      // sin «encuadre»: centrada y sin zoom
  if (o.quieto === true) f.quieto = true;                         // fondos vivos apagados
  if (colorBarra(o.barra) || esPremio(o.barra)) f.barra = o.barra;   // sin «barra»: la de siempre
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
  terminarPrueba();
  try { localStorage.setItem(CLAVE, JSON.stringify(limpio)); }
  catch { return false; }
  aplicarFondo();
  return true;
}

function ponerImagen(f, patron, url, movil) {
  const html = document.documentElement;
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
  encuadrar(f.elegido === "propio" ? f.imagen : null, f.encuadre?.[orientacion()]);
}

/* Pone el fondo elegido en el escritorio (o quita el que hubiera). */
export function aplicarFondo() {
  const f = { ...leerFondo(), ...prueba };
  const html = document.documentElement;
  let url = null, movil = null, patron = null, esperar = false;   // movil: versión vertical para el móvil en vertical (si la hay)
  if (f.elegido === "propio") url = f.imagen;
  else if (FONDOS_BAZAR.has(f.elegido)) patron = f.elegido;
  else if (esPremio(f.elegido)) {
    const i = imagenesDe(f.elegido, html.dataset.theme === "light");
    if (i === undefined) esperar = true;   // se está abriendo: mientras, se queda el fondo de antes
    else if (i?.cuadros) {   // animado: funciona como los del Bazar (css/guarida.css)
      patron = "premio";
      for (const [k, l] of Object.entries(i.cuadros)) l.forEach((u, n) => html.style.setProperty(`--${k}-${n}`, `url("${u}")`));
    } else if (i) ({ pc: url, movil } = i);
  }
  else if (f.elegido !== "defecto") {
    const p = predefinidos().find((x) => x.id === f.elegido);
    if (PATRONES.has(p?.patron)) patron = p.patron;
    else { url = p?.imagen || null; movil = p?.imagen_movil || null; }
  }
  html.classList.toggle("fondo-quieto", !!f.quieto);
  if (!esperar) ponerImagen(f, patron, url, movil);
  // Color de la barra de tareas
  const col = colorBarra(f.barra);
  if (col) { html.style.setProperty("--barra-noche", col[2]); html.style.setProperty("--barra-dia", col[3]); }
  else { html.style.removeProperty("--barra-noche"); html.style.removeProperty("--barra-dia"); }
  html.classList.toggle("con-barra", !!col);
  if (col?.[4]) { html.style.setProperty("--borde-noche", col[4]); html.style.setProperty("--borde-dia", col[5]); }
  html.classList.toggle("barra-degradada", !!col?.[4]);
}

/* Probar un fondo o un borde del Bazar: 10 segundos con el escritorio a la vista. Se quita con un clic, con Escape o solo. */
const SEGUNDOS = 10;
let prueba = null, terminarPrueba = () => {};
export function probarFondo(cambios, nombre, alTerminar) {
  terminarPrueba();
  prueba = cambios;
  aplicarFondo();
  let queda = SEGUNDOS;
  const capa = document.createElement("div");
  capa.className = "prueba";
  capa.innerHTML = `<p role="status">${t("Probando", "Trying")} «${esc(nombre)}» · <span></span></p><button type="button" class="btn">${t("Volver al Bazar", "Back to the Bazaar")}</button>`;
  const cuenta = () => { capa.querySelector("span").textContent = `${queda} s`; };
  cuenta();
  document.body.append(capa);
  document.body.classList.add("probando");
  capa.querySelector("button").focus();
  const reloj = setInterval(() => { queda -= 1; if (queda > 0) cuenta(); else terminarPrueba(); }, 1000);
  const teclas = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); terminarPrueba(); } else if (e.key === "Tab") e.preventDefault(); };
  addEventListener("keydown", teclas, true);
  terminarPrueba = () => {
    terminarPrueba = () => {};
    clearInterval(reloj);
    removeEventListener("keydown", teclas, true);
    prueba = null;
    capa.remove();
    document.body.classList.remove("probando");
    aplicarFondo();
    alTerminar?.();
  };
  capa.addEventListener("click", () => terminarPrueba());
}

/* Coloca la imagen propia según su encuadre: tamaño en píxeles (la pantalla llena × zoom) y posición en %.
   Necesita el tamaño real de la imagen, que se lee una vez. */
const medidas = new Map();   // imagen → { w, h }
let encuadreActual = null;   // { imagen, e } lo último aplicado, para recolocar al girar o cambiar el tamaño
function encuadrar(imagen, e) {
  const html = document.documentElement;
  encuadreActual = imagen ? { imagen, e: e || ENCUADRE_INICIAL } : null;
  if (!imagen) { html.style.removeProperty("--fondo-tam"); html.style.removeProperty("--fondo-pos"); return; }
  const poner = () => {
    if (encuadreActual?.imagen !== imagen) return;
    const m = medidas.get(imagen), { x, y, z } = encuadreActual.e;
    const s = Math.max(innerWidth / m.w, innerHeight / m.h) * z;
    html.style.setProperty("--fondo-tam", `${Math.ceil(m.w * s)}px ${Math.ceil(m.h * s)}px`);
    html.style.setProperty("--fondo-pos", `${x}% ${y}%`);
  };
  if (medidas.has(imagen)) return poner();
  const img = new Image();
  img.onload = () => { medidas.set(imagen, { w: img.naturalWidth || 1, h: img.naturalHeight || 1 }); poner(); };
  img.src = imagen;
}
let girando = 0;
addEventListener("resize", () => {
  clearTimeout(girando);
  girando = setTimeout(() => {
    if (!encuadreActual || document.body.classList.contains("encuadrando")) return;
    const f = leerFondo();
    if (f.elegido === "propio") encuadrar(f.imagen, f.encuadre?.[orientacion()]);
  }, 100);
});

/* Modo «Ajustar imagen»: se ve el escritorio solo con el fondo y unos controles.
   Arrastrar mueve, pellizcar (o la rueda, o el control deslizante) acerca; flechas y + / − con el teclado. */
function ajustarImagen(alTerminar) {
  const f = leerFondo();
  if (f.elegido !== "propio" || !f.imagen) return;
  const lado = orientacion();
  const inicial = { ...ENCUADRE_INICIAL, ...(f.encuadre?.[lado] || {}) };
  let e = { ...inicial };
  const volverA = document.activeElement;

  const capa = document.createElement("div");
  capa.className = "encuadre";
  capa.setAttribute("role", "dialog");
  capa.setAttribute("aria-modal", "true");
  capa.setAttribute("aria-label", t("Ajustar imagen de fondo", "Adjust wallpaper image"));
  capa.tabIndex = -1;
  capa.innerHTML = `<p class="encuadre-ayuda">${t("Arrastra para mover · pellizca o usa el control para acercar", "Drag to move · pinch or use the slider to zoom")}</p>
    <div class="encuadre-panel">
      <p class="encuadre-lado">${lado === "v" ? t("Encuadre para pantallas en vertical", "Framing for portrait screens") : t("Encuadre para pantallas en horizontal", "Framing for landscape screens")}</p>
      <label class="encuadre-zoom"><span>${t("Zoom", "Zoom")}</span>
        <input type="range" min="1" max="${ZOOM_MAX}" step="0.01" value="${e.z}" aria-label="${t("Zoom", "Zoom")}"></label>
      <div class="encuadre-botones">
        <button type="button" class="btn ghost" data-acc="centrar">${t("Centrar", "Reset")}</button>
        <button type="button" class="btn ghost" data-acc="cancelar">${t("Cancelar", "Cancel")}</button>
        <button type="button" class="btn" data-acc="guardar">${t("Guardar", "Save")}</button>
      </div>
    </div>`;
  document.body.append(capa);
  document.body.classList.add("encuadrando");
  const zoom = capa.querySelector("input");
  const pintar = () => { zoom.value = e.z; encuadrar(f.imagen, e); };
  pintar();
  capa.focus();

  // Cuánto se sale la imagen de la pantalla (para pasar de píxeles arrastrados a %)
  const sobra = () => {
    const m = medidas.get(f.imagen);
    if (!m) return { x: 0, y: 0 };
    const s = Math.max(innerWidth / m.w, innerHeight / m.h) * e.z;
    return { x: m.w * s - innerWidth, y: m.h * s - innerHeight };
  };
  const mover = (dx, dy) => {
    const r = sobra();
    if (r.x > 0.5) e.x = entre(e.x - (dx * 100) / r.x, 0, 100, 50);
    if (r.y > 0.5) e.y = entre(e.y - (dy * 100) / r.y, 0, 100, 50);
    pintar();
  };
  const acercar = (z) => { e.z = entre(Math.round(z * 100) / 100, 1, ZOOM_MAX, 1); pintar(); };

  const dedos = new Map();
  let pellizco = null;
  const distancia = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  capa.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest(".encuadre-panel")) return;
    try { capa.setPointerCapture(ev.pointerId); } catch { /* sin captura también funciona */ }
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (dedos.size === 2) pellizco = { d: distancia(), z: e.z };
  });
  capa.addEventListener("pointermove", (ev) => {
    const antes = dedos.get(ev.pointerId);
    if (!antes) return;
    const ahora = { x: ev.clientX, y: ev.clientY };
    dedos.set(ev.pointerId, ahora);
    if (dedos.size >= 2 && pellizco) acercar(pellizco.z * (distancia() / (pellizco.d || 1)));
    else if (dedos.size === 1) mover(ahora.x - antes.x, ahora.y - antes.y);
  });
  const soltar = (ev) => { dedos.delete(ev.pointerId); if (dedos.size < 2) pellizco = null; };
  capa.addEventListener("pointerup", soltar);
  capa.addEventListener("pointercancel", soltar);
  capa.addEventListener("wheel", (ev) => { ev.preventDefault(); acercar(e.z * (ev.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
  zoom.addEventListener("input", () => acercar(Number(zoom.value)));

  const cerrar = (guardar) => {
    capa.remove();
    document.body.classList.remove("encuadrando");
    removeEventListener("keydown", teclas, true);
    if (guardar) {
      const actual = leerFondo();
      guardarFondo({ ...actual, encuadre: { ...(actual.encuadre || {}), [lado]: e } });
    } else aplicarFondo();
    alTerminar?.(guardar);
    volverA?.focus?.();
  };
  const teclas = (ev) => {
    const paso = ev.shiftKey ? 40 : 12;
    const accion = { Escape: () => cerrar(false), ArrowLeft: () => mover(paso, 0), ArrowRight: () => mover(-paso, 0),
      ArrowUp: () => mover(0, paso), ArrowDown: () => mover(0, -paso), "+": () => acercar(e.z * 1.1), "=": () => acercar(e.z * 1.1), "-": () => acercar(e.z / 1.1) }[ev.key];
    if (!accion || (ev.target === zoom && ev.key.startsWith("Arrow"))) return;
    if (ev.target.closest?.("button") && ev.key !== "Escape") return;
    ev.preventDefault(); ev.stopPropagation(); accion();
  };
  addEventListener("keydown", teclas, true);
  capa.querySelector(".encuadre-botones").addEventListener("click", (ev) => {
    const acc = ev.target.closest("[data-acc]")?.dataset.acc;
    if (acc === "centrar") { e = { ...ENCUADRE_INICIAL }; pintar(); }
    if (acc === "cancelar") cerrar(false);
    if (acc === "guardar") cerrar(true);
  });
}

/* Cómo se ven los fondos, los colores y los asistentes: «tarjetas» o «linea». La misma en las tres pestañas; se recuerda en este dispositivo. */
const CLAVE_VISTA = "gos_personalizar_vista";
const leerVista = () => (guardado.leer(CLAVE_VISTA) === "linea" ? "linea" : "tarjetas");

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
export function ventanaPersonalizar(pestana) {
  V.abrir({ id: "personalizar", titulo: t("Personalizar", "Customise"), icono: "personalizar", ancho: 560, alto: 820, pintar: (c) => {
    c.innerHTML = `<div class="personalizar">
        ${pestanasHTML("pers", [["fondo", t("Fondo", "Wallpaper")], ["barra", t("Barra", "Taskbar")], ["asistente", t("Asistente", "Assistant")], ["modo", t("Noche y día", "Night & day")]], t("Secciones de Personalizar", "Customise sections"))}
        <div data-panel="fondo" id="pers-panel-fondo" role="tabpanel" aria-labelledby="pers-tab-fondo">
        <div class="actions">
          <button type="button" class="btn" id="fondo-subir">${t("Subir una imagen", "Upload an image")}</button>
          <button type="button" class="btn ghost" id="fondo-ajustar">${t("Ajustar imagen", "Adjust image")}</button>
          <button type="button" class="btn ghost" id="fondo-quitar">${t("Quitar mi imagen", "Remove my image")}</button>
          <button type="button" class="btn ghost" data-abrir-bazar>${t("Más en el Bazar", "More at the Bazaar")}</button>
          <input type="file" id="fondo-archivo" accept="image/*" hidden>
        </div>
        <p class="muted small" role="status" id="fondo-estado"></p>
        <div class="fondos col-lista" role="radiogroup" aria-label="${t("Fondo de pantalla", "Wallpaper")}"></div>
        <div class="interruptores"><button type="button" class="modo-op" id="fondo-movimiento"></button></div>
        <p class="muted small" id="fondo-movimiento-nota"></p>
        <p class="muted small">${t("Tu imagen se reduce y se guarda solo en este dispositivo: no se envía a ningún sitio. Al exportar tu perfil, va con él.",
          "Your image is resized and only stored on this device: it isn't sent anywhere. When you export your profile, it goes with it.")}</p>
        </div>
        <div data-panel="barra" id="pers-panel-barra" role="tabpanel" aria-labelledby="pers-tab-barra" hidden>
        <p class="muted small">${t("Color del borde y de los iconos.", "Colour of the border and the icons.")} <b id="barra-elegida"></b></p>
        <div class="barra-colores col-lista" role="radiogroup" aria-label="${t("Color de la barra de tareas", "Taskbar colour")}"></div>
        </div>
        <div data-panel="asistente" id="pers-panel-asistente" role="tabpanel" aria-labelledby="pers-tab-asistente" hidden>
        <p class="muted small">${t("Quién te saluda y te ayuda a buscar en el escritorio.", "Who greets you and helps you search on the desktop.")}</p>
        <div class="asis-ops col-lista" role="radiogroup" aria-label="${t("Personaje del asistente", "Assistant character")}"></div>
        </div>
        <div data-panel="modo" id="pers-panel-modo" role="tabpanel" aria-labelledby="pers-tab-modo" hidden>
        <div class="modos" role="radiogroup" aria-label="${t("Modo noche o día", "Night or day mode")}">
          <button type="button" role="radio" class="modo-op" data-modo="dark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.4A5.5 5.5 0 0 1 13.4 3.1L12 3z"/></svg>${t("Noche", "Night")}</button>
          <button type="button" role="radio" class="modo-op" data-modo="light"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 1h2v3h-2zm0 19h2v3h-2zM1 11h3v2H1zm19 0h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zm12.1 12.1 1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z"/></svg>${t("Día", "Day")}</button>
          <button type="button" role="radio" class="modo-op" data-modo="auto"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2v16a8 8 0 0 0 0-16z"/></svg>${t("Automático", "Automatic")}</button>
        </div>
        <p class="muted small">${t("Automático: día de 8:00 a 20:00 y noche el resto.", "Automatic: day from 8:00 to 20:00, night the rest of the time.")}</p>
        </div>
      </div>`;
    const caja = c.querySelector(".fondos");
    const estado = c.querySelector("#fondo-estado");
    const archivo = c.querySelector("#fondo-archivo");
    const decir = (txt) => { estado.textContent = txt; };

    /* Cada pestaña tiene su colección (js/coleccion.js): aguanta cientos de fondos, bordes o asistentes. */
    const LOTE_FONDOS = 12, LOTE_BARRA = 40, LOTE_ASISTENTES = 12;
    const alAbrir = { fondo: leerFondo().elegido, barra: leerFondo().barra || "", asistente: personajeActual() };
    const deserie = [t("De serie", "Built-in"), (x) => !x.de], bazar = [t("Bazar", "Bazaar"), (x) => x.de === "bazar"], codigos = [t("Códigos", "Codes"), (x) => x.de === "codigos"];
    const extra = `<div class="seg logros-vista" role="group" aria-label="${t("Cómo verlos", "How to view them")}">${Object.entries(VISTAS).map(([k, [x, d]]) => `<button type="button" data-vista="${k}" aria-label="${x}" title="${x}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`).join("")}</div>`;
    const ponerFondos = coleccion(c.querySelector('[data-panel="fondo"]'), {
      lote: LOTE_FONDOS, extra, etiqueta: t("fondos", "wallpapers"), filtros: { deserie, bazar, codigos, vivos: [t("Animados", "Animated"), (x) => x.vivo] },
      html: (o) => `<button type="button" role="radio" class="fondo-op ${o.clase || ""}" data-fondo="${esc(o.id)}" aria-checked="${leerFondo().elegido === o.id}">
          <span class="fondo-pic"${o.patron ? ` data-patron="${esc(o.patron)}"` : ""}>${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy" draggable="false">` : o.id === "propio" ? `<b>+</b>` : ""}${etiquetaAnimado(o.patron, o.vivo)}</span>
          <span class="fondo-nombre">${esc(o.nombre)}</span>
        </button>`,
    });
    const ponerBarra = coleccion(c.querySelector('[data-panel="barra"]'), {
      lote: LOTE_BARRA, extra, etiqueta: t("colores", "colours"), filtros: { deserie, bazar, codigos },
      html: ({ id, nombre }) => {
        const col = colorBarra(id), color = (n) => (col[4] ? `linear-gradient(135deg, ${col[n + 2]})` : col[n]);
        if (leerVista() === "linea") return `<button type="button" role="radio" class="barra-fila" data-barra="${esc(id)}" aria-checked="${(leerFondo().barra || "") === id}"><i class="barra-op${id ? "" : " barra-defecto"}"${col ? ` style="--c-noche:${color(2)};--c-dia:${color(3)}"` : ""}></i>${esc(nombre)}</button>`;
        return `<button type="button" role="radio" class="barra-op${id ? "" : " barra-defecto"}" data-barra="${esc(id)}" aria-checked="${(leerFondo().barra || "") === id}" aria-label="${esc(nombre)}" title="${esc(nombre)}"${col ? ` style="--c-noche:${color(2)};--c-dia:${color(3)}"` : ""}></button>`;
      },
    });
    const ponerAsistentes = coleccion(c.querySelector('[data-panel="asistente"]'), {
      lote: LOTE_ASISTENTES, extra, etiqueta: t("asistentes", "assistants"),
      html: (p) => `<button type="button" role="radio" class="asis-op" data-personaje="${p.id}" aria-checked="${personajeActual() === p.id}">
          <span class="asis-mini" style="background-image:url('${p.hoja}')"></span>${esc(p.nombre)}</button>`,
    });
    const irA = conectarPestanas(c.querySelector(".personalizar"));
    if (typeof pestana === "string") irA(pestana);

    const pintar = () => {
      if (!c.isConnected) { repintarVentana = null; return; }
      const tema = document.documentElement.dataset.theme;
      c.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.modo === (esAuto() ? "auto" : tema))));
      const f = leerFondo(), v = leerVista();
      c.querySelectorAll("[data-vista]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vista === v)));
      c.querySelectorAll(".col-lista").forEach((x) => x.classList.toggle("en-linea", v === "linea"));
      const serie = predefinidos().map((p) => PATRONES.has(p.patron) ? { id: p.id, nombre: p.nombre || p.id, patron: p.patron } : { id: p.id, nombre: p.nombre || p.id, img: p.miniatura || p.imagen });
      ponerFondos(elegidaALaVista([
        { id: "defecto", nombre: t("Por defecto", "Default"), clase: "fondo-defecto" },
        { id: "propio", nombre: t("Tu imagen", "Your image"), img: f.imagen, clase: f.imagen ? "" : "fondo-vacio" },
        ...serie, ...comprados().map((x) => ({ ...x, de: "bazar" })), ...premiados().reverse().map((x) => ({ ...x, de: "codigos" })),
      ].map((x) => ({ ...x, vivo: x.animado || ANIMADOS.has(x.patron) })), alAbrir.fondo, LOTE_FONDOS, 2));
      const mov = c.querySelector("#fondo-movimiento");
      mov.setAttribute("aria-pressed", String(!f.quieto));
      mov.textContent = f.quieto ? t("Fondos vivos: apagados", "Live wallpapers: off") : t("Fondos vivos: activados", "Live wallpapers: on");
      c.querySelector("#fondo-movimiento-nota").textContent = !f.quieto && pocoMovimiento()
        ? t("Ahora están quietos porque tienes activado «Menos animaciones», en la Guarida o en tu dispositivo.", "They're still for now because “Fewer animations” is on, in GuaridaOS or on your device.")
        : t("Se mueven los fondos con la etiqueta «Animado».", "Wallpapers labelled “Animated” move.");
      c.querySelector("#fondo-quitar").hidden = !f.imagen;
      c.querySelector("#fondo-ajustar").hidden = !(f.imagen && f.elegido === "propio");
      ponerBarra(elegidaALaVista([
        { id: "", nombre: t("Por defecto", "Default") },
        ...Object.entries(COLORES_BARRA).map(([id, x]) => ({ id, nombre: t(x[0], x[1]) })),
        ...Object.entries(BORDES).filter(([id]) => tiene(`borde-${id}`)).map(([id, x]) => ({ id, nombre: t(x[0], x[1]), de: "bazar" })),
        ...misPremios().filter((p) => p.borde).reverse().map((p) => ({ id: p.id, nombre: p.nombre, de: "codigos" })),
      ], alAbrir.barra, LOTE_BARRA, 1));
      const col = colorBarra(f.barra);
      c.querySelector("#barra-elegida").textContent = t(`Ahora: ${col ? col[0] : "Por defecto"}.`, `Now: ${col ? col[1] : "Default"}.`);
      ponerAsistentes(elegidaALaVista(Object.entries(PERSONAJES).map(([id, p]) => ({ id, nombre: t(...p.nombre), hoja: p.hoja })), alAbrir.asistente, LOTE_ASISTENTES));
    };
    repintarVentana = pintar;
    c.querySelector(".personalizar").addEventListener("click", (e) => { const v = e.target.closest("[data-vista]")?.dataset.vista; if (v) { guardado.escribir(CLAVE_VISTA, v); pintar(); } });
    c.querySelector(".asis-ops").addEventListener("click", (e) => {
      const b = e.target.closest("[data-personaje]");
      if (!b) return;
      cambiarPersonaje(b.dataset.personaje);
      pintar();
    });
    c.querySelector("#fondo-movimiento").addEventListener("click", () => {
      const f = leerFondo();
      guardarFondo({ ...f, quieto: !f.quieto });
      pintar();
    });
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
    c.querySelector("#fondo-ajustar").addEventListener("click", () => ajustarImagen((guardado) => {
      if (guardado) sonar("hecho");
      decir(guardado ? t("Encuadre guardado.", "Framing saved.") : "");
      c.querySelector("#fondo-ajustar")?.focus();
    }));
    archivo.addEventListener("change", async () => {
      const a = archivo.files[0];
      archivo.value = "";
      if (!a) return;
      if (!a.type.startsWith("image/") || a.size > MAX_ORIGINAL) { sonar("error"); decir(t("Elige una imagen (JPG, PNG o WebP) de menos de 25 MB.", "Choose an image (JPG, PNG or WebP) under 25 MB.")); return; }
      decir(t("Preparando la imagen…", "Preparing the image…"));
      let d = null;
      try { d = await reducir(a); } catch { d = null; }
      if (!d) { sonar("error"); decir(t("No he podido abrir esa imagen. Prueba con otra (JPG o PNG).", "I couldn't open that image. Try another one (JPG or PNG).")); return; }
      if (!guardarFondo({ ...leerFondo(), elegido: "propio", imagen: d })) { sonar("error"); decir(t("No cabe en el espacio de este navegador. Prueba con una imagen más sencilla.", "It doesn't fit in this browser's storage. Try a simpler image.")); return; }
      sonar("hecho");
      accion("fondo:propio");
      decir(t("Fondo cambiado.", "Wallpaper changed."));
      pintar();
    });
    c.querySelector("#fondo-quitar").addEventListener("click", () => {
      const f = leerFondo();
      guardarFondo({ elegido: f.elegido === "propio" ? "defecto" : f.elegido, barra: f.barra, quieto: f.quieto });
      decir(t("Imagen quitada.", "Image removed."));
      pintar();
      c.querySelector("#fondo-subir").focus();
    });
    pintar();
    cargarPremios();   // los que aún no se han abierto; al llegar se repinta
  } });
}
