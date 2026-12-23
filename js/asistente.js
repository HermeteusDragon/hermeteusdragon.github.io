/* Asistente de GuaridaOS: el dragón de Hoardbreaker, que saluda y ayuda a encontrar las cosas.
   - Al abrir la Guarida saluda (una vez al día, según la hora y con tu nombre, si tienes perfil) y cuenta lo nuevo: vídeos sin ver
     y el próximo evento de la semana, con un botón para ir. Ese bocadillo se cierra solo.
   - Cada pocos minutos, y al abrir algunas ventanas, dice una frase de datos/asistente.json (según el día, la hora o la ventana).
   - En las fechas especiales (el mismo archivo) lleva un gorro. Con ?dia=MM-DD en la dirección se ve como si fuera ese día.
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
import { $, esc, sinAcentos, guardado, hoyISO, datos } from "./util.js";
import { t } from "./idioma.js";
import { leerPerfil } from "./perfil.js";
import { accion } from "./logros.js";
import { sonar, leerSonidos } from "./sonidos.js";
import { leerAjustes, pocoMovimiento, siCambianAjustes } from "./ajustes.js";

const CLAVE = "gos_asistente";
// Fotogramas de la hoja, de izquierda a derecha (el 1, boca cerrada, es el normal).
// Si se añaden fotogramas, cambia también background-size y el «/ 6» de .asis-sprite en guarida.css.
const FOTO = { abierta: 0, cerrada: 1, media: 2, parpado: 3, cerrados: 4, arriba: 5, respira: 6 };
const HABLA = ["media", "abierta", "media", "cerrada"];
const MARGEN = 8;
const quieto = pocoMovimiento;
const callado = () => leerAjustes().noMolestar;   // «No molestar» (Panel de control): solo habla si lo pulsas

/* Personajes: hoja de 7 fotogramas en fila (ver FOTO), mirando a la derecha. Los dibujos se crean con los scripts
   de PROYECTOS_TOOLS/GuaridaOS_Assets/asistente, fuera del repositorio (dragón: dragon_asistente.pxo; lobo: lobo.js, desde lobo_referencia.webp; goblin: goblin.js; slime: slime.js; polilla: polilla.js, desde polilla_referencia.webp).
   Las hojas PNG de img/asistente son las que usa la web: no se quitan.
   cabeza: dónde se apoya el gorro de las fechas especiales [x, y, ancho], en % del dibujo (gorros: gorros.js). */
export const PERSONAJES = {
  dragon: { nombre: ["Dragón", "Dragon"], hoja: "img/asistente/dragon.png", cabeza: [54, 21, 27] },
  lobo: { nombre: ["Lobo", "Wolf"], hoja: "img/asistente/lobo.png", cabeza: [57, 17, 27] },
  goblin: { nombre: ["Goblin", "Goblin"], hoja: "img/asistente/goblin.png", cabeza: [61, 15, 36] },
  slime: { nombre: ["Slime", "Slime"], hoja: "img/asistente/slime.png", cabeza: [51, 40, 34] },
  polilla: { nombre: ["Polilla", "Moth"], hoja: "img/asistente/polilla.png", cabeza: [54, 24, 27] },
};

const leer = () => {
  const g = guardado.leer(CLAVE, {}) || {};
  const num = (v) => (typeof v === "number" && v >= 0 && v <= 1 ? v : null);
  return { oculto: g.oculto === true, x: num(g.x), y: num(g.y), saludo: typeof g.saludo === "string" ? g.saludo : "",
    personaje: Object.hasOwn(PERSONAJES, g.personaje) ? g.personaje : "dragon" };
};
let estado = leer();
const guardar = () => guardado.escribir(CLAVE, estado);

let raiz, dragon, globo, boton, indice, novedades = () => [], puedeHablar = () => true;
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
const ponerFoto = (f) => { dragon.style.setProperty("--foto", FOTO[f]); dragon.classList.toggle("sube", f === "respira"); };   // «sube»: el gorro acompaña a la cabeza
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
  const d = dragon.getBoundingClientRect(), g = raiz.querySelector(".asis-gorro").getBoundingClientRect(), l = limites();
  const r = { left: d.left, width: d.width, bottom: d.bottom, top: g.height ? Math.min(d.top, g.top) : d.top };   // con el gorro, si lleva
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
  ultimoGlobo = performance.now();
  globo.onpointerenter = globo.onpointerleave = globo.onfocusin = globo.onfocusout = null;
  colocarGlobo();
  sonar("asistente");
  hablar(texto);
}
/* El bocadillo de saludo se cierra solo, salvo que tengas el ratón o el foco encima. */
function cerrarSolo(ms) {
  const parar = () => clearTimeout(cierreT);
  const programar = () => { parar(); cierreT = setTimeout(() => modo === "saludo" && cerrarGlobo(), ms); };
  globo.onpointerenter = globo.onfocusin = parar;
  globo.onpointerleave = globo.onfocusout = programar;
  programar();
}

/* ── Cambiar de personaje (desde Personalizar) ── */
export const personajeActual = () => estado.personaje;
function aplicarPersonaje() {
  if (!raiz) return;
  raiz.dataset.personaje = estado.personaje;
  raiz.querySelector(".asis-sprite").style.backgroundImage = `url("${PERSONAJES[estado.personaje].hoja}")`;
  const gorro = raiz.querySelector(".asis-gorro"), g = fechaEspecial()?.gorro;
  gorro.hidden = !GORROS.has(g);
  if (gorro.hidden) return;
  const [x, y, w] = PERSONAJES[estado.personaje].cabeza;
  gorro.style.cssText = `left:${x - w / 2}%;bottom:${100 - y - w * 0.1}%;width:${w}%;background-image:url("img/asistente/gorro_${g}.png")`;
}

/* ── Fechas especiales y frases (datos/asistente.json) ── */
const GORROS = new Set(["navidad", "halloween", "fiesta"]);
const DIA_PRUEBA = (new URLSearchParams(location.search).get("dia") || "").match(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)?.[0];
function fechaEspecial() {
  const hoy = DIA_PRUEBA || hoyISO().slice(5);
  return (datos.asistente?.fechas || []).find((f) => f.desde <= f.hasta ? hoy >= f.desde && hoy <= f.hasta : hoy >= f.desde || hoy <= f.hasta) || null;   // «12-20» a «01-06» pasa de año
}
const textoFecha = (f) => String(f.saludo || "").replace("{años}", new Date().getFullYear() - (Number(f.anio) || 0));

const SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const dichas = new Set();   // para no repetirse hasta haberlas dicho todas
let ultimoGlobo = 0;
function cumple(f, ventana) {
  if (f.ventana ? !ventana || (ventana !== f.ventana && !ventana.startsWith(f.ventana + "-")) : ventana) return false;
  const d = new Date();
  if (f.dias && !f.dias.some((x) => sinAcentos(x) === SEMANA[d.getDay()])) return false;
  if (f.fecha && f.fecha !== fechaEspecial()?.id) return false;
  const h = /^(\d{1,2})-(\d{1,2})$/.exec(f.horas || "");
  if (h) { const [a, b] = [+h[1], +h[2]], n = d.getHours(); if (a <= b ? n < a || n >= b : n < a && n >= b) return false; }
  return !!f.texto;
}
/* Dice una frase suelta (o una sobre la ventana que se acaba de abrir), si no molesta. */
function decirFrase(ventana = null) {
  const activo = document.activeElement;
  if (!raiz || raiz.hidden || modo || callado() || document.hidden || !puedeHablar() || activo?.matches?.("input, textarea, select")) return;
  const todas = (datos.asistente?.frases || []).filter((f) => cumple(f, ventana));
  let quedan = todas.filter((f) => !dichas.has(f));
  if (!quedan.length && !ventana) { todas.forEach((f) => dichas.delete(f)); quedan = todas; }
  if (!quedan.length) return;
  // Las que son de este día, hora o fecha tienen el doble de papeletas que las generales
  const bombo = quedan.flatMap((f) => (f.dias || f.horas || f.fecha ? [f, f] : [f]));
  const f = bombo[Math.floor(Math.random() * bombo.length)];
  dichas.add(f);
  abrirGlobo("saludo", `<p class="asis-texto" role="status">${esc(f.texto)}</p>`, f.texto);
  cerrarSolo(5500);
}
let fraseT = 0;
function programarFrase() { clearTimeout(fraseT); fraseT = setTimeout(() => { if (performance.now() - ultimoGlobo > 60000) decirFrase(); programarFrase(); }, azar(4, 7) * 60000); }

/* La Guarida avisa de que se ha abierto una ventana: a veces hay algo que decir (una vez por ventana y sin agobiar). */
let comentarioT = 0;
export function ventanaAbierta(id) {
  clearTimeout(comentarioT);
  comentarioT = setTimeout(() => { if (performance.now() - ultimoGlobo > 40000) decirFrase(id); }, 1200);
}
export function cambiarPersonaje(id) {
  if (!Object.hasOwn(PERSONAJES, id) || id === estado.personaje) return;
  estado.personaje = id;
  guardar();
  sonar("personaje");
  accion("asistente:cambiar");
  aplicarPersonaje();
  if (!raiz || raiz.hidden) return;
  cerrarGlobo();
  if (callado()) return;
  const texto = t("¡Hola! Ahora te ayudo yo.", "Hi! I'll be helping you now.");
  abrirGlobo("saludo", `<p class="asis-texto" role="status">${esc(texto)}</p>`, texto);
  cerrarSolo(3500);
}

/* ── El rugido («rugir» en DragonCore): boca abierta y la Guarida tiembla. Los demás personajes no rugen: se asustan.
   Devuelve false si el asistente está escondido (el rugido se oye igual). */
export function rugir() {
  sonar("rugido");   // antes que el bocadillo, para que no suene el del asistente encima
  if (!quieto()) {
    const tiemblan = [$("#desktop"), ...document.querySelectorAll(".win")];
    tiemblan.forEach((x) => x.classList.add("tiembla"));
    setTimeout(() => tiemblan.forEach((x) => x.classList.remove("tiembla")), 3000);
  }
  if (!raiz || raiz.hidden) return false;
  cerrarGlobo();
  const esDragon = estado.personaje === "dragon";
  const texto = esDragon ? t("¡ROOOAAAR!", "ROOOAAAR!") : t("¡Eso no he sido yo! Ha sido el dragón…", "That wasn't me! It was the dragon…");
  abrirGlobo("saludo", `<p class="asis-texto" role="status">${esc(texto)}</p>`, texto);
  cerrarSolo(4500);
  if (!esDragon || quieto()) return true;
  clearInterval(hablaT);
  hablando = true;
  const fin = performance.now() + 3300;
  let i = 0;
  ponerFoto("abierta");
  hablaT = setInterval(() => {
    if (performance.now() > fin) { callar(); idle(); return; }
    ponerFoto(++i % 5 === 4 ? "media" : "abierta");
  }, 90);
  return true;
}

/* ── Al abrir la Guarida: saluda (una vez al día) y cuenta lo nuevo, solo si el asistente está a la vista ──
   novedades() devuelve [{ texto, boton, ir }]. Si ya ha saludado hoy y no hay nada nuevo, dice una frase. */
export function recibir() {
  if (!raiz || estado.oculto || modo || callado()) return;
  const primera = estado.saludo !== hoyISO() || !!DIA_PRUEBA, lista = novedades(), especial = primera ? fechaEspecial() : null;
  if (!primera && !lista.length) return decirFrase();
  const nombre = leerPerfil()?.nombre;
  const hola = primera ? t("¡", "") + `${saludoDeHora()}${nombre ? `, ${nombre}` : ""}!` : "";
  if (primera && !DIA_PRUEBA) { estado.saludo = hoyISO(); guardar(); }
  abrirGlobo("saludo", `<div role="status">${hola ? `<p class="asis-texto">${esc(hola)}</p>` : ""}
      ${especial?.saludo ? `<p class="asis-especial">${esc(textoFecha(especial))}</p>` : ""}
      ${lista.map((n) => `<p class="asis-nuevo">${esc(n.texto)}</p>`).join("")}
      ${lista.length ? "" : `<p class="asis-sub">${t("Si buscas algo, pulsa sobre mí.", "If you're looking for something, tap me.")}</p>`}</div>
    ${lista.length ? `<div class="asis-botones">${lista.map((n, i) => `<button type="button" class="btn${i ? " ghost" : ""}" data-n="${i}">${esc(n.boton)}</button>`).join("")}</div>` : ""}`,
    [hola, especial?.saludo, ...lista.map((n) => n.texto)].join(" "));
  globo.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => { const n = lista[b.dataset.n]; cerrarGlobo(); n.ir(); }));
  if (especial?.confeti) {
    confeti();
    // Al abrir la página el navegador aún no deja sonar nada: con los sonidos activados, la fiesta se repite en el primer clic.
    if (navigator.userActivation?.hasBeenActive === false && leerSonidos().activo) addEventListener("click", () => { sonar("confeti"); confeti(); }, { once: true });
    else sonar("confeti");
  }
  cerrarSolo(lista.length ? 14000 : 7000);
}

/* Lluvia de confeti sobre el asistente (aniversarios). */
function confeti() {
  if (quieto()) return;
  const caja = document.createElement("div");
  caja.className = "asis-confeti";
  caja.setAttribute("aria-hidden", "true");
  const col = ["#ff5b8e", "#ffd25e", "#4ad0ff", "#7ddc6a", "#9b84ff"];
  caja.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="background:${col[i % 5]};--x:${Math.round(azar(-170, 170))}px;--y:${Math.round(azar(-230, -60))}px;--g:${Math.round(azar(180, 900))}deg;animation-delay:${Math.round(azar(0, 350))}ms"></i>`).join("");
  const r = raiz.getBoundingClientRect();
  caja.style.left = `${r.left + r.width / 2}px`;
  caja.style.top = `${r.top + r.height / 3}px`;
  document.body.append(caja);
  setTimeout(() => caja.remove(), 3200);
}

/* ── Ayuda: «¿En qué te puedo ayudar?» y el buscador ── */
function abrirAyuda() {
  if (raiz.hidden) { temporal = true; raiz.hidden = false; situar(); }
  accion("asistente:hablar");
  const pregunta = t("¿En qué te puedo ayudar?", "How can I help you?");
  abrirGlobo("ayuda", `<p class="asis-texto" id="asis-pregunta">${pregunta}</p>
    <div class="asis-buscar">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>
      <input type="search" id="asis-buscar" autocomplete="off" enterkeyhint="go" role="combobox" aria-expanded="true" aria-autocomplete="list"
        aria-controls="asis-res" aria-labelledby="asis-pregunta" placeholder="${t("Vídeos, juegos, ajustes…", "Videos, games, settings…")}">
    </div>
    <ul class="asis-res" id="asis-res" role="listbox" aria-label="${t("Resultados", "Results")}"></ul>`, pregunta);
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
      if (movido) { sonar("soltar"); idle(); }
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
  novedades = opciones.novedades || novedades;
  puedeHablar = opciones.puedeHablar || puedeHablar;
  boton = $("#tb-asistente");
  raiz = document.createElement("div");
  raiz.className = "asis";
  raiz.id = "asistente";
  raiz.hidden = estado.oculto;
  raiz.innerHTML = `<button type="button" class="asis-dragon" aria-haspopup="dialog" aria-expanded="false" aria-controls="asis-globo"
      aria-label="${t("Asistente: pulsa para buscar en la guarida. Muévelo con las flechas.", "Assistant: press to search the den. Move it with the arrow keys.")}"
      title="${t("Pulsa para buscar · arrastra para moverlo", "Click to search · drag to move")}"><span class="asis-sprite"><span class="asis-gorro" hidden></span></span></button>`;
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
  programarFrase();
  document.addEventListener("visibilitychange", () => idle());
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => idle());
  siCambianAjustes(() => { if (callado() && modo === "saludo") cerrarGlobo(); else if (quieto()) { if (hablando) callar(); idle(); } else if (!hablando) idle(); });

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
