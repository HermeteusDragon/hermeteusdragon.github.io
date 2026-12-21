/* Asistente de GuaridaOS: el dragón de Hoardbreaker, que saluda y ayuda a encontrar las cosas.
   - Saluda una vez al día según la hora del dispositivo (con tu nombre, si tienes perfil). Ese bocadillo se cierra solo.
   - Al pulsarlo pregunta «¿En qué te puedo ayudar?» y busca en toda la guarida (es el antiguo buscador de la barra).
   - Se puede arrastrar (ratón, dedo o flechas del teclado) y se esconde con su botón de la barra de tareas.
     Ctrl+K abre el buscador aunque esté escondido (sale un momento y se vuelve a esconder al cerrar).
   - El bocadillo es HTML, no un dibujo: crece con el texto y se coloca encima o debajo del dragón, sin salirse de la pantalla.
   - Mira siempre hacia el centro: el dibujo mira a la derecha, así que en la mitad derecha de la pantalla se voltea.
   - img/asistente/dragon.png tiene 7 fotogramas (ver FOTO): 3 bocas para hablar y 4 para el «idle» (estar quieto):
     respira despacio, pestañea cada 3–6 s (a veces dos veces) y de vez en cuando mira hacia arriba.
     El idle se para mientras habla o lo arrastras, si está escondido o la pestaña no se ve, y con «reducir movimiento».
   - Hay varios personajes (PERSONAJES); se elige en Personalizar. Todos tienen la misma hoja de 7 fotogramas y miran a la derecha.
   - Guarda en gos_asistente: { oculto, x, y, saludo, personaje }. x e y van de 0 a 1 (así aguanta cambios de tamaño). */
import { ICONOS } from "./iconos.js";
import { $, esc, sinAcentos, guardado, hoyISO } from "./util.js";
import { t } from "./idioma.js";
import { leerPerfil } from "./perfil.js";

const CLAVE = "gos_asistente";
// Fotogramas de la hoja, de izquierda a derecha (el 1, boca cerrada, es el normal).
// Si se añaden fotogramas, cambia también background-size y el «/ 6» de .asis-sprite en guarida.css.
const FOTO = { abierta: 0, cerrada: 1, media: 2, parpado: 3, cerrados: 4, arriba: 5, respira: 6 };
const HABLA = ["media", "abierta", "media", "cerrada"];
const MARGEN = 8;
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Personajes: hoja de 7 fotogramas en fila (ver FOTO), mirando a la derecha. Los dibujos se crean con los scripts
   de PROYECTOS_TOOLS/GuaridaOS_Assets/asistente, fuera del repositorio (dragón: dragon_asistente.pxo; lobo: lobo.js, desde lobo_referencia.webp; goblin: goblin.js; slime: slime.js; polilla: polilla.js, desde polilla_referencia.webp).
   Las hojas PNG de img/asistente son las que usa la web: no se quitan. */
export const PERSONAJES = {
  dragon: { nombre: ["Dragón", "Dragon"], hoja: "img/asistente/dragon.png" },
  lobo: { nombre: ["Lobo", "Wolf"], hoja: "img/asistente/lobo.png" },
  goblin: { nombre: ["Goblin", "Goblin"], hoja: "img/asistente/goblin.png" },
  slime: { nombre: ["Slime", "Slime"], hoja: "img/asistente/slime.png" },
  polilla: { nombre: ["Polilla", "Moth"], hoja: "img/asistente/polilla.png" },
};

const leer = () => {
  const g = guardado.leer(CLAVE, {}) || {};
  const num = (v) => (typeof v === "number" && v >= 0 && v <= 1 ? v : null);
  return { oculto: g.oculto === true, x: num(g.x), y: num(g.y), saludo: typeof g.saludo === "string" ? g.saludo : "",
    personaje: Object.hasOwn(PERSONAJES, g.personaje) ? g.personaje : "dragon" };
};
let estado = leer();
const guardar = () => guardado.escribir(CLAVE, estado);

let raiz, dragon, globo, boton, indice;
let modo = null;          // null · "saludo" · "ayuda"
let temporal = false;     // visible solo porque se ha pulsado Ctrl+K con el dragón escondido
let hablaT = 0, cierreT = 0, arrastrado = 0;
let hablando = false, idleT = 0, respirando = false, proximoParpadeo = 0, proximaMirada = 0;

/* Buenos días 6:00–13:59 · Buenas tardes 14:00–20:59 · Buenas noches 21:00–5:59 */
export function saludoDeHora(h = new Date().getHours()) {
  if (h >= 6 && h < 14) return t("Buenos días", "Good morning");
  if (h >= 14 && h < 21) return t("Buenas tardes", "Good afternoon");
  return t("Buenas noches", "Good evening");
}

/* ── La boca ── */
const ponerFoto = (f) => dragon.style.setProperty("--foto", FOTO[f]);
function callar() { clearInterval(hablaT); hablando = false; ponerFoto("cerrada"); respirando = false; }
function hablar(texto) {
  clearInterval(hablaT);
  clearTimeout(idleT);
  ponerFoto("cerrada");
  respirando = false;
  if (quieto()) return;
  hablando = true;
  const fin = performance.now() + Math.min(2600, Math.max(900, texto.length * 55));
  let i = 0;
  hablaT = setInterval(() => {
    if (performance.now() > fin) { callar(); idle(); return; }
    ponerFoto(HABLA[i++ % HABLA.length]);
  }, 110);
}

/* ── Idle: respirar, pestañear y mirar arriba mientras no hace nada ── */
const azar = (a, b) => a + Math.random() * (b - a);
const puedeIdle = () => raiz && !raiz.hidden && !hablando && !document.hidden && !quieto() && !raiz.classList.contains("arrastrando");
function idle() {
  clearTimeout(idleT);
  if (!puedeIdle()) { if (dragon && !hablando) ponerFoto("cerrada"); respirando = false; return; }
  const ahora = performance.now();
  if (respirando) {   // soltar el aire antes de nada (pestañear o mirar se hace con el cuerpo abajo)
    respirando = false;
    ponerFoto("cerrada");
    idleT = setTimeout(idle, 1700);
  } else if (ahora >= proximaMirada) {
    proximaMirada = ahora + azar(10000, 20000);
    proximoParpadeo = Math.max(proximoParpadeo, ahora + 2500);
    secuencia([["arriba", 1500], ["parpado", 70], ["cerrados", 110], ["parpado", 70], ["cerrada", 600]]);
  } else if (ahora >= proximoParpadeo) {
    proximoParpadeo = ahora + azar(3000, 6000);
    const pasos = [["parpado", 60], ["cerrados", 110], ["parpado", 60]];
    if (Math.random() < 0.2) pasos.push(["cerrada", 140], ["parpado", 60], ["cerrados", 110], ["parpado", 60]);
    secuencia([...pasos, ["cerrada", 500]]);
  } else {
    respirando = true;
    ponerFoto("respira");
    idleT = setTimeout(idle, 1200);
  }
}
/* Varios fotogramas seguidos: [[fotograma, milisegundos], ...]; al terminar, vuelve al idle. */
function secuencia(pasos) {
  let i = 0;
  const paso = () => {
    if (!puedeIdle()) return idle();
    if (i >= pasos.length) return idle();
    const [f, ms] = pasos[i++];
    ponerFoto(f);
    idleT = setTimeout(paso, ms);
  };
  paso();
}

/* ── Dónde puede estar: entre la barra de arriba y la barra de tareas (o el teclado del móvil) ── */
function limites() {
  const vv = window.visualViewport;
  let arriba = $(".os-bar")?.getBoundingClientRect().bottom || 0;
  let abajo = vv ? vv.offsetTop + vv.height : innerHeight;
  const barra = $(".taskbar")?.getBoundingClientRect();
  if (barra && barra.height) {
    if (barra.top > innerHeight / 2) abajo = Math.min(abajo, barra.top);
    else arriba = Math.max(arriba, barra.bottom);
  }
  return { arriba: arriba + 4, abajo: abajo - 4 };
}

const limitar = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));

/* Coloca el dragón en (x, y) px, sin salirse; devuelve la posición en fracciones (0–1). */
function poner(x, y) {
  const w = raiz.offsetWidth, h = raiz.offsetHeight, l = limites();
  const minX = MARGEN, maxX = innerWidth - w - MARGEN, minY = l.arriba, maxY = l.abajo - h;
  x = limitar(x, minX, maxX);
  y = limitar(y, minY, maxY);
  raiz.style.left = `${Math.round(x)}px`;
  raiz.style.top = `${Math.round(y)}px`;
  raiz.classList.toggle("mira-izq", x + w / 2 > innerWidth / 2);
  return { fx: maxX > minX ? (x - minX) / (maxX - minX) : 1, fy: maxY > minY ? (y - minY) / (maxY - minY) : 1 };
}
function situar() {
  if (raiz.hidden) return;
  const w = raiz.offsetWidth, h = raiz.offsetHeight, l = limites();
  const fx = estado.x ?? 1, fy = estado.y ?? 1;   // por defecto, abajo a la derecha
  poner(MARGEN + fx * (innerWidth - w - 2 * MARGEN), l.arriba + fy * (l.abajo - h - l.arriba));
  requestAnimationFrame(() => raiz.classList.add("listo"));   // el giro solo se anima después de colocarlo la primera vez
  colocarGlobo();
}

/* ── El bocadillo: encima del dragón si cabe; si no, debajo; y siempre dentro de la pantalla ── */
function colocarGlobo() {
  if (!globo || globo.hidden) return;
  const r = dragon.getBoundingClientRect(), l = limites();
  const lista = globo.querySelector(".asis-res");
  if (lista) lista.style.maxHeight = "";
  const sitioArriba = r.top - 14 - l.arriba, sitioAbajo = l.abajo - r.bottom - 14;
  let alto = globo.offsetHeight;
  let encima = alto <= sitioArriba || (alto > sitioAbajo && sitioArriba >= sitioAbajo);
  const sitio = encima ? sitioArriba : sitioAbajo;
  if (alto > sitio && lista) {   // no cabe entero: se acorta la lista de resultados
    lista.style.maxHeight = `${Math.max(72, lista.offsetHeight - (alto - sitio))}px`;
    alto = globo.offsetHeight;
  }
  const ancho = globo.offsetWidth, centro = r.left + r.width / 2;
  const x = limitar(centro - ancho / 2, MARGEN, innerWidth - ancho - MARGEN);
  const y = encima ? r.top - 12 - alto : r.bottom + 12;
  globo.style.left = `${Math.round(x)}px`;
  globo.style.top = `${Math.round(limitar(y, l.arriba, l.abajo - alto))}px`;
  globo.style.setProperty("--cola", `${Math.round(limitar(centro - x, 18, ancho - 18))}px`);
  globo.classList.toggle("abajo", !encima);
}

function cerrarGlobo({ volver = false } = {}) {
  if (!modo) return;
  clearTimeout(cierreT);
  callar();
  modo = null;
  globo.hidden = true;
  globo.innerHTML = "";
  dragon.setAttribute("aria-expanded", "false");
  if (temporal) { temporal = false; raiz.hidden = true; }
  else if (volver) dragon.focus({ preventScroll: true });
  idle();
}

function abrirGlobo(tipo, html, texto) {
  clearTimeout(cierreT);
  modo = tipo;
  globo.className = "asis-globo " + tipo;
  globo.innerHTML = html;
  globo.hidden = false;
  dragon.setAttribute("aria-expanded", String(tipo === "ayuda"));
  colocarGlobo();
  hablar(texto);
}

/* ── Saludo: una vez al día, y solo si el dragón está a la vista ── */
/* ── Cambiar de personaje (desde Personalizar) ── */
export const personajeActual = () => estado.personaje;
function aplicarPersonaje() {
  if (!raiz) return;
  raiz.dataset.personaje = estado.personaje;
  raiz.querySelector(".asis-sprite").style.backgroundImage = `url("${PERSONAJES[estado.personaje].hoja}")`;
}
export function cambiarPersonaje(id) {
  if (!Object.hasOwn(PERSONAJES, id) || id === estado.personaje) return;
  estado.personaje = id;
  guardar();
  aplicarPersonaje();
  if (!raiz || raiz.hidden) return;
  cerrarGlobo();
  const texto = t("¡Hola! Ahora te ayudo yo.", "Hi! I'll be helping you now.");
  abrirGlobo("saludo", `<p class="asis-texto" role="status">${esc(texto)}</p>`, texto);
  cierreT = setTimeout(() => modo === "saludo" && cerrarGlobo(), 3500);
}

export function saludarSiToca() {
  if (!raiz || estado.oculto || modo || estado.saludo === hoyISO()) return;
  estado.saludo = hoyISO();
  guardar();
  const nombre = leerPerfil()?.nombre;
  const hola = `${saludoDeHora()}${nombre ? `, ${nombre}` : ""}!`;
  const texto = t("¡", "") + hola;
  abrirGlobo("saludo", `<p class="asis-texto" role="status">${esc(texto)}</p>
    <p class="asis-sub">${t("Si buscas algo, pulsa sobre mí.", "If you're looking for something, tap me.")}</p>`, texto);
  const programar = () => { clearTimeout(cierreT); cierreT = setTimeout(() => modo === "saludo" && cerrarGlobo(), 6500); };
  globo.onpointerenter = () => clearTimeout(cierreT);
  globo.onpointerleave = programar;
  programar();
}

/* ── Ayuda: «¿En qué te puedo ayudar?» y el buscador ── */
function abrirAyuda() {
  if (raiz.hidden) { temporal = true; raiz.hidden = false; situar(); }
  const pregunta = t("¿En qué te puedo ayudar?", "How can I help you?");
  abrirGlobo("ayuda", `<p class="asis-texto" id="asis-pregunta">${pregunta}</p>
    <div class="asis-buscar">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>
      <input type="search" id="asis-buscar" autocomplete="off" enterkeyhint="go" role="combobox" aria-expanded="true" aria-autocomplete="list"
        aria-controls="asis-res" aria-labelledby="asis-pregunta" placeholder="${t("Vídeos, juegos, ajustes…", "Videos, games, settings…")}">
    </div>
    <ul class="asis-res" id="asis-res" role="listbox" aria-label="${t("Resultados", "Results")}"></ul>`, pregunta);
  globo.onpointerenter = globo.onpointerleave = null;
  conectarBuscador();
}
const alternarAyuda = () => (modo === "ayuda" ? cerrarGlobo({ volver: true }) : abrirAyuda());

function conectarBuscador() {
  const input = globo.querySelector("#asis-buscar");
  const caja = globo.querySelector("#asis-res");
  let resultados = [];
  let sel = 0;
  const marcar = () => caja.querySelectorAll("li[data-i]").forEach((li, i) => {
    li.classList.toggle("is-sel", i === sel);
    li.setAttribute("aria-selected", String(i === sel));
    if (i === sel) { li.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", li.id); }
  });
  const pintar = () => {
    const q = sinAcentos(input.value).trim().split(/\s+/).filter(Boolean);
    resultados = indice().filter((r) => q.every((w) => r.k.includes(w))).slice(0, q.length ? 12 : 6);
    sel = 0;
    input.removeAttribute("aria-activedescendant");
    caja.innerHTML = resultados.length
      ? resultados.map((r, i) => `<li role="option" id="asis-op-${i}" data-i="${i}" aria-selected="false">
          <span class="ic">${ICONOS[r.icono] || ""}</span><span class="t">${esc(r.t)}</span><span class="k">${esc(r.tipo)}</span></li>`).join("")
      : `<li class="none">${t("No encuentro nada con eso. Prueba con otra palabra.", "I can't find anything for that. Try another word.")}</li>`;
    marcar();
    colocarGlobo();
  };
  const ir = (i) => { const r = resultados[i]; if (!r) return; cerrarGlobo(); r.ir(); };

  input.addEventListener("input", pintar);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, resultados.length - 1); marcar(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); marcar(); e.preventDefault(); }
    else if (e.key === "Enter") { ir(sel); e.preventDefault(); }
    else if (e.key === "Escape") { cerrarGlobo({ volver: true }); e.preventDefault(); e.stopPropagation(); }
  });
  caja.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-i]");
    if (li) ir(Number(li.dataset.i));
  });
  pintar();
  // En el móvil no se enfoca solo, para que el teclado no tape la pantalla nada más abrir.
  if (!matchMedia("(hover: none) and (pointer: coarse)").matches) input.focus({ preventScroll: true });
}

/* ── Arrastrar (y mover con las flechas) ── */
function conectarArrastre() {
  dragon.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const r = raiz.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY;
    let movido = false, pos = null;
    try { dragon.setPointerCapture(e.pointerId); } catch { /* eventos simulados */ }
    const mover = (ev) => {
      if (!movido && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!movido && modo === "saludo") cerrarGlobo();
      movido = true;
      if (!raiz.classList.contains("arrastrando")) { raiz.classList.add("arrastrando"); idle(); }
      pos = poner(ev.clientX - dx, ev.clientY - dy);
      colocarGlobo();
    };
    const soltar = () => {
      dragon.removeEventListener("pointermove", mover);
      dragon.removeEventListener("pointerup", soltar);
      dragon.removeEventListener("pointercancel", soltar);
      raiz.classList.remove("arrastrando");
      if (movido) idle();
      if (movido && pos) { estado.x = +pos.fx.toFixed(3); estado.y = +pos.fy.toFixed(3); if (!temporal) guardar(); arrastrado = performance.now(); }
    };
    dragon.addEventListener("pointermove", mover);
    dragon.addEventListener("pointerup", soltar);
    dragon.addEventListener("pointercancel", soltar);
  });
  dragon.addEventListener("click", () => { if (performance.now() - arrastrado > 250) alternarAyuda(); });
  dragon.addEventListener("contextmenu", (e) => e.preventDefault());
  dragon.addEventListener("keydown", (e) => {
    const paso = e.shiftKey ? 48 : 16;
    const d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
    if (!d) return;
    e.preventDefault();
    const r = raiz.getBoundingClientRect();
    const pos = poner(r.left + d[0], r.top + d[1]);
    estado.x = +pos.fx.toFixed(3); estado.y = +pos.fy.toFixed(3);
    if (!temporal) guardar();
    colocarGlobo();
  });
}

/* ── Esconder y enseñar (botón de la barra de tareas) ── */
function pintarBoton() {
  boton.classList.toggle("is-open", !estado.oculto);
  boton.setAttribute("aria-pressed", String(!estado.oculto));
}
function alternarVisible() {
  if (estado.oculto || temporal) {
    temporal = false;
    estado.oculto = false;
    raiz.hidden = false;
    situar();
    if (!modo) abrirAyuda();
  } else {
    cerrarGlobo();
    estado.oculto = true;
    raiz.hidden = true;
    idle();
  }
  guardar();
  pintarBoton();
}

/* indice(): la lista de cosas que se pueden buscar, la misma que usaba el buscador ({ t, k, tipo, icono, ir }). */
export function iniciarAsistente(opciones) {
  indice = opciones.indice;
  boton = $("#tb-asistente");
  raiz = document.createElement("div");
  raiz.className = "asis";
  raiz.id = "asistente";
  raiz.hidden = estado.oculto;
  raiz.innerHTML = `<button type="button" class="asis-dragon" aria-haspopup="dialog" aria-expanded="false" aria-controls="asis-globo"
      aria-label="${t("Asistente: pulsa para buscar en la guarida. Muévelo con las flechas.", "Assistant: press to search the den. Move it with the arrow keys.")}"
      title="${t("Pulsa para buscar · arrastra para moverlo", "Click to search · drag to move")}"><span class="asis-sprite"></span></button>`;
  globo = document.createElement("div");
  globo.className = "asis-globo";
  globo.id = "asis-globo";
  globo.hidden = true;
  document.body.append(raiz, globo);
  dragon = raiz.querySelector(".asis-dragon");
  aplicarPersonaje();
  ponerFoto("cerrada");
  conectarArrastre();
  situar();
  pintarBoton();
  boton.addEventListener("click", alternarVisible);
  proximoParpadeo = performance.now() + azar(2000, 4000);
  proximaMirada = performance.now() + azar(8000, 15000);
  idle();
  document.addEventListener("visibilitychange", () => idle());
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => idle());

  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (modo === "ayuda") globo.querySelector("#asis-buscar")?.focus();
      else abrirAyuda();
    } else if (e.key === "Escape" && modo) cerrarGlobo({ volver: modo === "ayuda" });
  });
  // Pulsar fuera del dragón y del bocadillo lo cierra.
  addEventListener("pointerdown", (e) => {
    if (modo && !globo.contains(e.target) && !raiz.contains(e.target) && !boton.contains(e.target)) cerrarGlobo();
  }, true);
  let espera = 0;
  const recolocar = () => { clearTimeout(espera); espera = setTimeout(situar, 80); };
  addEventListener("resize", recolocar);
  window.visualViewport?.addEventListener("resize", () => colocarGlobo());
}

/* ¿Está abierto el buscador del asistente? (para que Escape no cierre además otra cosa) */
export const buscando = () => modo === "ayuda";
