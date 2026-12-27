/* GuaridaOS (web pública): escritorio, aplicaciones, barra de tareas, lo que se puede buscar y bienvenida.
   Todo funciona en el navegador, sin servidor: los contenidos salen de los archivos de datos/.
   Lo único que se guarda es en el almacenamiento local del navegador (claves gos_*), ver ventanaCookies(). */
import { ICONOS, BOTONES } from "./iconos.js";
import * as V from "./ventanas.js";
import { zoomEntraEnMarcos } from "./zoom_marco.js";
import { accion, alPulsarAviso } from "./logros.js";
import { barraSup } from "./ventanas.js";

import { $, esc, sinAcentos, guardado, hoyISO, sumarDias, abrirFuera, ejemplo, diaCorto, datos, cargarDatos, eventosOrdenados } from "./util.js";
import { ventanaCalendario } from "./calendario.js";
import { ventanaCanal, nuevos, videosDe, siCambianGlobos, videosNuevos } from "./canales.js";
import { t, idioma, LOCAL, etiqueta, traducirPagina, selectorIdioma } from "./idioma.js";
import { abrirTienda } from "./tienda.js";
import { bajaTotal, revisarEmergencia, suscrito } from "./avisos.js";
import { ventanaPerfil, leerPerfil, siCambiaPerfil, iconoBarra } from "./perfil.js";
import { abrirMenu, cerrarMenu, menuDe } from "./menu.js";
import { ventanaPersonalizar, aplicarFondo, leerFondo, cambiarTema, vigilarTema } from "./personalizar.js";
import { ventanaNovedades } from "./novedades.js";
import { ventanaPanel, conectarIdioma } from "./panel.js";
import { ventanaBazar } from "./bazar.js";
import { ventanaCodigos } from "./canjear.js";
import { cargarPremios } from "./codigos.js";
import { ventanaDragonCore } from "./dragoncore.js";
import { ventanaPreguntas, preguntas } from "./preguntas.js";
import { apuntarVisita, encontrar, encontrada, mirarTesoro, monedaEscondida } from "./monedas.js";
import { pocoMovimiento } from "./ajustes.js";
import { sonar } from "./sonidos.js";
import { iniciarAsistente, recibir, personajeActual, ventanaAbierta } from "./asistente.js";

/* ── Aplicaciones del escritorio ── */
const APPS = [
  { id: "dragon", nombre: "Hermeteus Dragon", sub: "YouTube", hex: "c-dragon", icono: "dragon", img: "img/escritorio/dragon-blanco.png", tam: "logo",
    abrir: () => ventanaCanal("dragon"), canal: true },
  { id: "dreamforge", nombre: "Hermeteus Dreamforge", sub: "YouTube", hex: "c-forge", icono: "dreamforge", img: "img/escritorio/dreamforge-blanco.png", tam: "logo",
    abrir: () => ventanaCanal("dreamforge"), canal: true },
  { id: "discord", nombre: "Discord", sub: t("Comunidad", "Community"), hex: "c-discord", icono: "discord", tam: "grande", abrir: () => ventanaDiscord() },
  { id: "proyectos", nombre: t("Proyectos", "Projects"), sub: "itch.io", hex: "c-proj", icono: "proyectos", img: "img/escritorio/proyectos.png", tam: "grande", abrir: () => ventanaProyectos() },
  { id: "recursos", nombre: t("Recursos", "Resources"), hex: "c-res", icono: "recursos", tam: "grande", abrir: () => ventanaRecursos() },
  { id: "calendario", nombre: t("Calendario", "Calendar"), hex: "c-week", icono: "semana", img: "img/escritorio/semana.png", tam: "grande", abrir: () => ventanaCalendario() },
  { id: "tienda", nombre: t("Zona juegos", "Game zone"), sub: t("Juegos web", "Web games"), hex: "c-tienda", icono: "tienda", tam: "grande", abrir: () => ventanaTienda() },
  { id: "bazar", nombre: t("Bazar", "Bazaar"), sub: t("Personalización", "Customisation"), hex: "c-bazar", icono: "bazar", img: "img/bazar/moneda-quieta.png", tam: "moneda-ic", abrir: () => ventanaBazar() },
  { id: "codigos", nombre: t("Códigos", "Codes"), sub: t("Premios", "Rewards"), hex: "c-codigos", icono: "codigos", tam: "grande", abrir: () => ventanaCodigos() },
];

/* ── Escritorio: iconos que se arrastran y recuerdan su sitio ── */
const CLAVE_ICONOS = "gos_iconos";

/* Sitio de partida del icono número i: en filas de tres, en el orden de APPS (en más columnas si no caben a lo alto). */
function sitioInicial(i) {
  const filas = Math.max(1, Math.floor((innerHeight - 64 - barraSup() - 24) / 160));
  const porFila = Math.max(3, Math.ceil(APPS.length / filas));
  return { x: 24 + (i % porFila) * 128, y: 24 + Math.floor(i / porFila) * 160 };
}

const sitioDe = (app, i, pos) => pos[app.id] || (app.id === "calendario" && pos.semana) || sitioInicial(i);

/* Al cambiar el tamaño o girar la pantalla, cada icono vuelve a su sitio sin quedarse fuera (en el móvil los coloca el CSS). */
function recolocar() {
  if (V.esMovil()) return;
  const pos = guardado.leer(CLAVE_ICONOS, {});
  APPS.forEach((app, i) => colocar($(`.desk-icon[data-app="${app.id}"]`), sitioDe(app, i, pos)));
}

/* En el móvil los iconos se deslizan: la flecha de abajo sale solo si quedan más por ver. */
function avisarMasIconos() {
  const d = $("#desktop");
  const mirar = () => d.classList.toggle("hay-mas", V.esMovil() && d.scrollHeight - d.clientHeight - d.scrollTop > 12);
  d.addEventListener("scroll", mirar, { passive: true });
  new ResizeObserver(mirar).observe(d);
  $("#mas-iconos").addEventListener("click", () => d.scrollBy({ top: d.clientHeight * 0.8, behavior: "smooth" }));
  mirar();
}

/* Botón «Ordenar iconos»: olvida los sitios guardados y devuelve cada icono al suyo. */
function ordenarIconos() {
  sonar("ordenar");
  guardado.escribir(CLAVE_ICONOS, {});
  const escritorio = $("#desktop");
  escritorio.classList.add("is-ordenando");
  APPS.forEach((app, i) => colocar(escritorio.querySelector(`[data-app="${app.id}"]`), sitioInicial(i)));
  setTimeout(() => escritorio.classList.remove("is-ordenando"), 350);
}

function pintarEscritorio() {
  const escritorio = $("#desktop");
  const pos = guardado.leer(CLAVE_ICONOS, {});

  APPS.forEach((app, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "desk-icon";
    b.dataset.app = app.id;
    b.title = app.nombre;
    b.innerHTML = `
      <span class="hex ${app.hex} ${app.tam || ""}">${app.img ? `<img src="${app.img}" alt="" draggable="false">` : ICONOS[app.icono]}</span>
      ${app.canal ? `<span class="badge" hidden></span>` : ""}
      <span class="label">${esc(app.nombre)}${app.sub ? `<span class="sub">${esc(app.sub)}</span>` : ""}</span>`;
    colocar(b, sitioDe(app, i, pos));
    b.addEventListener("click", () => {
      if (b.dataset.arrastrado) { delete b.dataset.arrastrado; return; }
      app.abrir();
    });
    b.addEventListener("dragstart", (e) => e.preventDefault());   // que el navegador no arrastre la imagen
    arrastrarIcono(b);
    escritorio.append(b);
  });
}

/* Las aplicaciones del escritorio y las ventanas del sistema: lo que pueden abrir DragonCore y las preguntas frecuentes. */
const todasLasApps = () => [...APPS,
  { id: "personalizar", nombre: t("Personalizar", "Customise"), abrir: () => ventanaPersonalizar() },
  { id: "perfil", nombre: t("Perfil", "Profile"), abrir: () => ventanaPerfil() },
  { id: "logros", nombre: t("Logros", "Achievements"), abrir: () => ventanaPerfil("logros") },
  { id: "novedades", nombre: t("Novedades", "What's new"), abrir: ventanaNovedades },
  { id: "panel", nombre: t("Panel de control", "Control panel"), abrir: () => ventanaPanel() },
  { id: "idioma", nombre: t("Idioma", "Language"), abrir: () => ventanaPanel("idioma") },
  { id: "preguntas", nombre: t("Preguntas frecuentes", "FAQ"), abrir: () => abrirPreguntas() },
  { id: "cookies", nombre: "Cookies", abrir: ventanaCookies },
];
const abrirPreguntas = (cual) => ventanaPreguntas(todasLasApps(), cual);
/* DragonCore, el terminal (js/dragoncore.js). */
const abrirDragonCore = () => ventanaDragonCore(todasLasApps(), indice, () => juegosZona().map((j) => ({ nombre: j.nombre, abrir: () => ventanaJugar(j) })));

/* ── Menú del botón derecho en el escritorio (en lugar del del navegador) ──
   Sobre un icono: «Abrir» y debajo lo general. Con Mayúsculas + clic derecho sale el menú del navegador. */
function menuEscritorio(e) {
  if (e.shiftKey) return;
  e.preventDefault();
  // Android avisa él solo de la pulsación larga; si ya la hemos atendido (o la íbamos a atender), no se abre dos veces.
  clearTimeout(toque.espera);
  if (e.type === "contextmenu" && Date.now() - toque.abierto < 1000) return;
  const icono = e.target.closest(".desk-icon");
  const app = icono && APPS.find((a) => a.id === icono.dataset.app);
  // Con la tecla de menú o Mayúsculas+F10 no hay posición del ratón: se abre junto al icono con el foco.
  const teclado = !e.clientX && !e.clientY;
  const r = (icono || e.target).getBoundingClientRect();
  const x = teclado ? r.left + r.width / 2 : e.clientX;
  const y = teclado ? r.top + r.height / 2 : e.clientY;
  abrirMenu(x, y, [
    ...(app ? [{ texto: t(`Abrir ${app.nombre}`, `Open ${app.nombre}`), icono: app.icono, accion: app.abrir }, "-"] : []),
    ...(V.esMovil() ? [] : [{ texto: t("Ordenar iconos", "Tidy up icons"), icono: "ordenar", accion: ordenarIconos }, "-"]),
    { texto: t("Personalizar", "Customise"), icono: "personalizar", accion: ventanaPersonalizar },
    { texto: "DragonCore", icono: "terminal", accion: abrirDragonCore },
    { texto: t("Perfil", "Profile"), icono: "perfil", accion: ventanaPerfil },
    { texto: t("Idioma", "Language"), icono: "idioma", accion: () => ventanaPanel("idioma") },
    { texto: t("Cookies y datos guardados", "Cookies and stored data"), icono: "cookies", accion: ventanaCookies },
    "-",
    { texto: t("Recargar la Guarida", "Reload GuaridaOS"), icono: "recargar", accion: recargar },
  ], { teclado, etiqueta: app ? app.nombre : t("Escritorio", "Desktop") });
}

/* Mantener pulsado en el móvil abre el mismo menú. Android ya manda «contextmenu», pero el iPhone no:
   allí se mira a mano (dedo quieto 0,5 s). El toque que suelta después no cuenta como clic (no abre el icono). */
const toque = { espera: 0, abierto: 0 };
function pulsacionLarga(zona) {
  let inicio = null;
  const cancelar = () => { clearTimeout(toque.espera); inicio = null; };
  zona.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !e.isPrimary) return cancelar();
    inicio = { x: e.clientX, y: e.clientY, target: e.target };
    clearTimeout(toque.espera);
    toque.espera = setTimeout(() => {
      if (!inicio) return;
      const { x, y, target } = inicio;
      inicio = null;
      menuEscritorio({ type: "pulsacion", shiftKey: false, preventDefault() {}, target, clientX: x, clientY: y });
      toque.abierto = Date.now();
      navigator.vibrate?.(12);
      // El clic que llega al soltar el dedo no debe abrir el icono ni cerrar el menú.
      const tragar = (ev) => { if (Date.now() - toque.abierto < 1500) { ev.preventDefault(); ev.stopPropagation(); } removeEventListener("click", tragar, true); };
      addEventListener("click", tragar, true);
      setTimeout(() => removeEventListener("click", tragar, true), 1500);
    }, 500);
  });
  zona.addEventListener("pointermove", (e) => { if (inicio && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 10) cancelar(); });
  zona.addEventListener("pointerup", cancelar);
  zona.addEventListener("pointercancel", cancelar);
}

function recargar() {
  if (V.lista().some((v) => v.id.startsWith("jugar-"))
    && !confirm(t("Tienes un juego abierto y se cerrará al recargar. ¿Seguir?", "You have a game open and it will close when reloading. Continue?"))) return;
  location.reload();
}

/* Globo rojo con los vídeos nuevos de cada canal. */
function pintarGlobos() {
  document.querySelectorAll(".desk-icon .badge").forEach((g) => {
    const canal = g.closest(".desk-icon").dataset.app;
    const n = nuevos(canal);
    g.hidden = n === 0;
    g.textContent = n > 9 ? "9+" : n;
    g.closest(".desk-icon").setAttribute("aria-label", APPS.find((a) => a.id === canal).nombre + (n ? t(`, ${n} vídeo${n > 1 ? "s" : ""} nuevo${n > 1 ? "s" : ""}`, `, ${n} new video${n > 1 ? "s" : ""}`) : ""));
  });
}

function colocar(b, { x, y }) {
  b.style.left = Math.min(Math.max(0, x), Math.max(0, innerWidth - 110)) + "px";
  b.style.top = Math.min(Math.max(0, y), Math.max(0, innerHeight - 64 - barraSup() - 160)) + "px";
}

function arrastrarIcono(b) {
  b.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || V.esMovil()) return;
    const x0 = e.clientX, y0 = e.clientY;
    const l0 = b.offsetLeft, t0 = b.offsetTop;
    let moviendo = false;
    const mover = (ev) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!moviendo && Math.hypot(dx, dy) < 6) return;   // un clic normal no mueve el icono
      if (!moviendo) { moviendo = true; b.setPointerCapture(ev.pointerId); b.classList.add("is-dragging"); }
      colocar(b, { x: l0 + dx, y: t0 + dy });
    };
    const soltar = () => {
      removeEventListener("pointermove", mover);
      removeEventListener("pointerup", soltar);
      removeEventListener("pointercancel", soltar);
      if (!moviendo) return;
      b.classList.remove("is-dragging");
      sonar("soltar");
      b.dataset.arrastrado = "1";
      // Encaja en una rejilla de 12 px y lo recuerda.
      const p = { x: Math.round(b.offsetLeft / 12) * 12, y: Math.round(b.offsetTop / 12) * 12 };
      colocar(b, p);
      const pos = guardado.leer(CLAVE_ICONOS, {});
      pos[b.dataset.app] = p;
      guardado.escribir(CLAVE_ICONOS, pos);
      setTimeout(() => delete b.dataset.arrastrado, 0);
    };
    addEventListener("pointermove", mover);
    addEventListener("pointerup", soltar);
    addEventListener("pointercancel", soltar);
  });
}

/* ── Ventana «Recursos»: una carpeta por juego ── */
function ventanaRecursos() {
  V.abrir({ id: "recursos", titulo: t("Recursos", "Resources"), icono: "recursos", ancho: 560, alto: 400, pintar: (c) => {
    const juegos = datos.recursos.juegos || [];
    c.innerHTML = `<h2>${t("Recursos", "Resources")}</h2>
      <p class="muted">${t("Mods que recomiendo, lugares de interés, modpacks… ordenados por juego.", "Mods I recommend, places of interest, modpacks… sorted by game.")}</p>
      ${juegos.length ? `<div class="cards">${juegos.map((j, i) => `
        <button type="button" class="card" data-i="${i}">
          ${iconoJuego(j)}
          <b>${esc(j.nombre)}</b><small>${esc(j.descripcion || "")}</small>
        </button>`).join("")}</div>`
      : `<div class="empty">${t("Pronto habrá recursos aquí.", "Resources coming soon.")}</div>`}`;
    c.querySelectorAll(".card").forEach((b) => b.addEventListener("click", () => ventanaJuego(juegos[b.dataset.i])));
  } });
}

/* Icono de un juego de Recursos: su imagen (ya recortada, con fondo transparente) o el hexágono genérico. */
const iconoJuego = (j, clase = "") =>
  j.icono ? `<span class="game-ic ${clase}"><img src="${esc(j.icono)}" alt="" loading="lazy"></span>`
          : `<span class="hex md c-res ${clase}">${ICONOS.juego}</span>`;

function ventanaJuego(j) {
  if (!j) return;
  accion(`recursos:${j.id}`);
  V.abrir({ id: "res-" + j.id, titulo: t("Recursos", "Resources") + " · " + j.nombre, icono: "recursos", ancho: 520, alto: 480, pintar: (c) => {
    c.innerHTML = `<div class="game-head">${iconoJuego(j, "sm")}<div><h2>${esc(j.nombre)}</h2><p class="muted">${esc(j.descripcion || "")}</p></div></div>
      ${(j.secciones || []).map((s) => `
        <div class="res-group"><h3>${esc(s.titulo)}</h3><ul class="list">
          ${(s.items || []).map((it) => `<li>${it.url
            ? `<a class="row" href="${esc(it.url)}" target="_blank" rel="noopener"><span class="what"><b>${esc(it.nombre)}${ejemplo(it)}</b><small>${esc(it.descripcion || "")}</small></span><span class="go">↗</span></a>`
            : `<div class="row"><span class="what"><b>${esc(it.nombre)}${ejemplo(it)}</b><small>${esc(it.descripcion || "")}</small></span></div>`}</li>`).join("")}
        </ul></div>`).join("")}${j.id === "minecraft" ? monedaEscondida("recursos") : ""}`;
  } });
}

/* ── Juegos de navegador: se juegan en una ventana, con el reproductor oficial de itch.io ──
   Hace falta la etiqueta «Navegador» y el campo jugar (número de upload de itch.io) en proyectos.json. */
const seJuegaAqui = (j) => /^\d+$/.test(String(j.jugar || "")) && (j.etiquetas || []).some((t) => sinAcentos(t).toLowerCase() === "navegador");

/* En móvil y tableta, los juegos que se adaptan solos (sin ancho y alto) se abren en otra pestaña, a toda la página:
   dentro de una ventana, el iPhone se queda sin memoria al sacar el teclado. Los de tamaño fijo siguen en su ventana.
   Esa pestaña es jugar.html, con la barra de itch.io más grande. En el iPhone, que no tiene pantalla completa, se abre itch.io directamente. */
const reproductor = (j) => `https://itch.io/embed-upload/${j.jugar}?color=0a0c18`;
const esTactil = () => matchMedia("(hover: none) and (pointer: coarse)").matches;

function ventanaJugar(j) {
  accion(`jugar:${sinAcentos(j.nombre)}`);
  if (esTactil() && !(j.ancho && j.alto)) return abrirFuera(document.fullscreenEnabled ? `jugar.html?j=${j.jugar}` : reproductor(j));
  const id = "jugar-" + j.jugar;
  const el = V.abrir({ id, titulo: j.nombre, icono: "juego", ancho: 900, alto: 600, pintar: (c) => {
    c.classList.add("win-juego");
    c.innerHTML = `<div class="juego-marco">
        <iframe src="${reproductor(j)}" title="${esc(j.nombre)}" allow="autoplay; fullscreen *; gamepad; cross-origin-isolated; xr-spatial-tracking; web-share"></iframe>
      </div>
      <div class="juego-pie">
        <span class="muted gira">${t("Gira el móvil para jugar en grande.", "Turn your phone sideways to play bigger.")}</span>
        <span class="muted fuente">${t("Se juega con el reproductor de itch.io.", "Played with the itch.io player.")}</span>
        ${j.url ? `<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">${t("Ver en itch.io ↗", "View on itch.io ↗")}</a>` : ""}
      </div>`;
    ajustarJuego(c.querySelector(".juego-marco"), j);
  } });
  if (el.classList.contains("win-jugando")) return;   // ya estaba abierta
  el.classList.add("win-jugando");
  botonPantallaCompleta(el);
}

/* Si el juego tiene tamaño fijo (campos ancho y alto), se encoge o se agranda hasta caber entero en la ventana.
   Al reproductor de itch.io se le suma lo suyo: 1 px de borde y 20 px de su barra de abajo. Sin tamaño, ocupa todo el hueco.
   Donde el zoom llega a lo de dentro (js/zoom_marco.js), la barra se ve siempre a su tamaño, y en el móvil al doble. */
function ajustarJuego(marco, j) {
  const w = Number(j.ancho) + 2, h = Number(j.alto) + 21;
  if (!(w > 2 && h > 21)) return;
  const f = marco.querySelector("iframe");
  f.classList.add("a-escala");
  f.style.width = w + "px";
  f.style.height = h + "px";
  const conZoom = zoomEntraEnMarcos();
  new ResizeObserver(() => {
    if (conZoom) {
      // El juego mide ancho × alto en píxeles de la pantalla: en píxeles CSS, eso entre la densidad.
      const barra = V.esMovil() ? 2 : 1, d = window.devicePixelRatio || 1;
      const jw = j.ancho / d, jh = j.alto / d;
      const s = Math.min((marco.clientWidth - 2 * barra) / jw, (marco.clientHeight - 21 * barra) / jh);
      if (!(s > 0)) return;
      const z = barra / s;
      f.style.zoom = z;
      f.style.width = jw / z + 2 + "px";      // estas medidas se multiplican por el zoom
      f.style.height = jh / z + 21 + "px";
      f.style.transform = `translate(-50%, -50%) scale(${s})`;
      return;
    }
    const escala = Math.min(marco.clientWidth / w, marco.clientHeight / h);
    if (escala > 0) f.style.transform = `translate(-50%, -50%) scale(${escala})`;
  }).observe(marco);
}

/* Botón de pantalla completa en la barra de la ventana. En Android, además, pone la pantalla de lado.
   El iPhone no lo permite: allí no sale el botón. */
function botonPantallaCompleta(el) {
  if (!document.fullscreenEnabled) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "win-btn full";
  b.title = t("Pantalla completa", "Full screen");
  b.setAttribute("aria-label", b.title);
  b.innerHTML = BOTONES.full;
  el.querySelector(".win-btn.min").before(b);
  b.addEventListener("click", async () => {
    try {
      await el.querySelector(".juego-marco").requestFullscreen({ navigationUI: "hide" });
      await screen.orientation?.lock?.("landscape");
    } catch { /* en el ordenador no se puede girar la pantalla: no pasa nada */ }
  });
}

/* ── Ventana «Zona juegos» (js/tienda.js): los juegos de datos/zona.json ── */
const juegosZona = () => (datos.zona.juegos || []).filter((j) => /^\d+$/.test(String(j.jugar || "")));
const ventanaTienda = () => abrirTienda(juegosZona(), ventanaJugar);

/* ── Ventana «Discord»: invitación al servidor de la comunidad ──
   Solo un botón que abre la invitación en otra pestaña: no se carga nada de Discord dentro de la Guarida. */
function ventanaDiscord() {
  const d = datos.comunidad.discord || {};
  V.abrir({ id: "discord", titulo: "Discord", icono: "discord", ancho: 460, alto: 360, pintar: (c) => {
    c.innerHTML = `<div class="discord-head">
        <span class="hex c-discord md">${ICONOS.discord}</span>
        <div><h2>${esc(d.nombre || "Discord")}</h2><p class="muted">${t("La comunidad en Discord", "The community on Discord")}</p></div>
      </div>
      <p>${esc(d.descripcion || "")}</p>
      ${d.invitacion
        ? `<div class="actions"><button type="button" class="btn btn-discord" id="unirme">${t("Unirme al Discord ↗", "Join the Discord ↗")}</button></div>
           <p class="muted small">${t("Se abre en Discord, en otra pestaña. Allí se aplican las normas de privacidad de Discord.", "Opens on Discord in another tab, where Discord's privacy policy applies.")}</p>`
        : `<div class="empty">${t("La invitación estará disponible pronto.", "The invite will be available soon.")}</div>`}`;
    c.querySelector("#unirme")?.addEventListener("click", () => { abrirFuera(d.invitacion); accion("discord"); });
  } });
}

/* ── Ventana «Proyectos»: banners de los juegos en itch.io ──
   En proyectos.json van de más viejo a más nuevo; por defecto se enseñan al revés (lo último, arriba). */
function ventanaProyectos() {
  V.abrir({ id: "proyectos", titulo: t("Proyectos · itch.io", "Projects · itch.io"), icono: "proyectos", ancho: 620, alto: 560, pintar: (c) => {
    const juegos = datos.proyectos.juegos || [];
    let orden = "nuevos";
    c.innerHTML = `<h2>${t("Mis juegos", "My games")}</h2>
      <p class="muted">${t("Juegos que he creado. Los de navegador se juegan aquí mismo; el resto se abre en su página de itch.io.", "Games I've made. Browser games play right here; the rest open on their itch.io page.")}</p>
      ${juegos.length > 1 ? `<div class="seg" role="group" aria-label="${t("Orden", "Order")}">
        <button type="button" data-orden="nuevos" aria-pressed="true">${t("Más nuevos primero", "Newest first")}</button>
        <button type="button" data-orden="viejos" aria-pressed="false">${t("Más antiguos primero", "Oldest first")}</button>
      </div>` : ""}
      <div class="lista-juegos"></div>`;
    const lista = c.querySelector(".lista-juegos");
    const pintarLista = () => {
      const vista = orden === "nuevos" ? [...juegos].reverse() : juegos;
      lista.innerHTML = vista.length ? `<div class="banners">${vista.map((j) => {
        const dentro = `<span class="pic">${j.banner ? `<img src="${esc(j.banner)}" alt="" loading="lazy">` : `<span class="ph">${esc((j.nombre || "?").slice(0, 2).toUpperCase())}</span>`}</span>
          <span class="info"><b>${esc(j.nombre)}${ejemplo(j)}</b><small>${esc(j.descripcion || "")}</small>
            ${(j.etiquetas || []).length ? `<span class="tags">${j.etiquetas.map((e) => `<span class="tag">${esc(etiqueta(e))}</span>`).join("")}</span>` : ""}</span>`;
        if (seJuegaAqui(j)) return `<button type="button" class="banner jugable" data-jugar="${juegos.indexOf(j)}" aria-label="${t("Jugar aquí a", "Play here:")} ${esc(j.nombre)}">${dentro}<span class="jugar-aqui">${t("▶ Jugar aquí", "▶ Play here")}</span></button>`;
        return j.url ? `<a class="banner" href="${esc(j.url)}" target="_blank" rel="noopener">${dentro}</a>` : `<div class="banner">${dentro}</div>`;
      }).join("")}</div>`
      : `<div class="empty">${t("Pronto habrá juegos aquí.", "Games coming soon.")}</div>`;
      lista.querySelectorAll("[data-jugar]").forEach((b) => b.addEventListener("click", () => ventanaJugar(juegos[+b.dataset.jugar])));
    };
    c.querySelectorAll("[data-orden]").forEach((b) => b.addEventListener("click", () => {
      orden = b.dataset.orden;
      c.querySelectorAll("[data-orden]").forEach((o) => o.setAttribute("aria-pressed", o === b));
      pintarLista();
      c.scrollTop = 0;
    }));
    pintarLista();
  } });
}

/* ── Ventana «Cookies»: qué se guarda y botón para borrarlo ── */
const CLAVES = [
  ["gos_tema", t("Si prefieres el modo noche, el modo día o el automático.", "Whether you prefer night, day or automatic mode.")],
  ["gos_ajustes", t("Tus ajustes del Panel de control: tamaño de letra, contraste, animaciones y «No molestar».", "Your Control panel settings: text size, contrast, animations and “Do not disturb”.")],
  ["gos_idioma", t("El idioma que has elegido: español o inglés.", "The language you chose: Spanish or English.")],
  ["gos_semana", t("En qué día empieza la semana en el calendario: lunes o domingo.", "Which day the calendar week starts on: Monday or Sunday.")],
  ["gos_perfil", t("Tu nombre y avatar, solo si creas un perfil. Puedes exportarlo para llevarlo a otro dispositivo.", "Your name and avatar, only if you create a profile. You can export it to take it to another device.")],
  ["gos_logros", t("Los logros que has conseguido y cuántas veces has hecho lo que hace falta para cada uno, como los vídeos que has abierto desde la Guarida.", "The achievements you've unlocked and how many times you've done what each one needs, such as the videos you've opened from GuaridaOS.")],
  ["gos_logros_vista", t("Si prefieres ver los logros en tarjetas o en línea.", "Whether you prefer to see achievements as cards or as a list.")],
  ["gos_fondo", t("El fondo de pantalla y el color de la barra de tareas que has elegido. Si subes una imagen tuya, se guarda aquí, reducida, y no se envía a ningún sitio.", "The wallpaper and taskbar colour you chose. If you upload your own image, it is stored here, resized, and isn't sent anywhere.")],
  ["gos_bazar", t("Lo que has comprado en el Bazar, cuántos días has entrado y qué monedas escondidas has encontrado, para calcular tus monedas.", "What you've bought at the Bazaar, how many days you've dropped by and which hidden coins you've found, to work out your coins.")],
  ["gos_asistente", t("Qué personaje has elegido de asistente, si lo tienes a la vista o escondido, dónde lo has dejado y el día en que te saludó por última vez, para saludarte solo una vez al día.", "Which assistant character you chose, whether it is shown or hidden, where you left it and the day it last greeted you, so it only greets you once a day.")],
  ["gos_codigos", t("Los premios que has desbloqueado con los códigos de los vídeos.", "The rewards you've unlocked with codes from the videos.")],
  ["gos_codigos_vista", t("Si prefieres ver los premios de los códigos en tarjetas o en línea.", "Whether you prefer to see code rewards as cards or as a list.")],
  ["gos_personalizar_vista", t("Si prefieres ver los fondos, colores y asistentes de Personalizar en tarjetas o en línea.", "Whether you prefer to see wallpapers, colours and assistants in Customise as cards or as a list.")],
  ["gos_dragoncore", t("El color de las letras que has elegido en el terminal DragonCore.", "The text colour you chose in the DragonCore terminal.")],
  ["gos_iconos", t("Dónde has colocado los iconos del escritorio.", "Where you've placed the desktop icons.")],
  ["gos_bienvenida", t("Que ya has visto la ventana de bienvenida, para no enseñártela cada vez.", "That you've already seen the welcome window, so we don't show it every time.")],
  ["gos_arranque", t("El día de tu última visita, para enseñar la animación de arranque solo una vez al día.", "The day of your last visit, so the start-up animation only shows once a day.")],
  ["gos_vistos", t("La fecha del último vídeo que has visto de cada canal, para el globo rojo de vídeos nuevos.", "The date of the last video you've seen from each channel, for the red new-video badge.")],
  ["gos_sonidos", t("Si has activado los sonidos y a qué volumen.", "Whether you turned sounds on, and how loud.")],
  ["gos_avisos", t("De qué canales has pedido avisos de vídeos nuevos (solo si lo has activado).", "Which channels you asked for new video alerts from (only if you turned them on).")],
];
function ventanaCookies() {
  V.abrir({ id: "cookies", titulo: t("Cookies y datos guardados", "Cookies and stored data"), icono: "cookies", ancho: 560, alto: 520, pintar: (c) => {
    const filas = CLAVES.map(([k, d]) => `<tr><td><code>${k}</code></td><td>${esc(d)}</td></tr>`).join("");
    c.innerHTML = t(`<h2>Qué guardamos</h2>
      <p><b>GuaridaOS no usa cookies</b> ni recoge datos personales. No hay registro, publicidad ni estadísticas de visitas.</p>
      <p>Para que la web funcione, tu navegador guarda unas pocas preferencias <b>solo en tu dispositivo</b>
        (en su «almacenamiento local»). No salen de tu equipo y no las vemos nunca:</p>
      <table class="store-table"><thead><tr><th>Dato</th><th>Para qué</th></tr></thead><tbody>
        ${filas}
      </tbody></table>
      <p>Además, para que la Guarida abra aunque no tengas conexión, el navegador guarda una copia de la web (sus archivos, no tus datos).</p>
      <h3>Avisos de vídeos nuevos</h3>
      <p>Solo si pulsas «🔔 Avisarme» en un canal: tu navegador crea una dirección anónima para recibir notificaciones
        (sin nombre, correo ni IP) y se guarda en un servicio de Cloudflare, con los canales que has elegido. Solo se usa para avisarte de vídeos nuevos.
        Para dejar de recibirlos, pulsa «🔕 Dejar de avisarme» o «Borrar mis datos» aquí abajo: se borra también de Cloudflare.</p>
      <h3>Juegos de navegador</h3>
      <p>Los juegos de navegador (en Proyectos y en Zona juegos) se cargan desde itch.io solo cuando abres uno para jugar; itch.io puede usar sus propias cookies.</p>
      <h3>Documentos de diseño (GDD)</h3>
      <p>El GDD de un juego se carga con el visor de Google Drive solo cuando pulsas «Ver GDD»; Google puede usar sus propias cookies.</p>
      <h3>Vídeos de YouTube</h3>
      <p>Las miniaturas de los vídeos se cargan desde los servidores de imágenes de YouTube, sin cookies.
        Los vídeos no se reproducen dentro de la Guarida: al pulsar uno se abre en YouTube, en otra pestaña.</p>
      <p class="muted">Los enlaces a YouTube, itch.io y otras webs se abren en otra pestaña; allí se aplican sus propias normas de cookies.</p>`, `<h2>What we store</h2>
      <p><b>GuaridaOS doesn't use cookies</b> or collect personal data. There is no sign-up, no advertising and no visitor statistics.</p>
      <p>To make the site work, your browser keeps a few preferences <b>on your device only</b>
        (in its “local storage”). They never leave your device and we never see them:</p>
      <table class="store-table"><thead><tr><th>Item</th><th>What for</th></tr></thead><tbody>
        ${filas}
      </tbody></table>
      <p>Also, so that GuaridaOS opens even when you're offline, your browser keeps a copy of the site (its files, not your data).</p>
      <h3>New video alerts</h3>
      <p>Only if you press “🔔 Notify me” on a channel: your browser creates an anonymous address to receive notifications
        (no name, email or IP) and it is stored in a Cloudflare service, along with the channels you chose. It is only used to tell you about new videos.
        To stop receiving them, press “🔕 Stop alerts” or “Delete my data” below: it is deleted from Cloudflare too.</p>
      <h3>Browser games</h3>
      <p>Browser games (in Projects and in Game zone) load from itch.io only when you open one to play; itch.io may use its own cookies.</p>
      <h3>Game design documents (GDD)</h3>
      <p>A game's GDD loads with the Google Drive viewer only when you press “View GDD”; Google may use its own cookies.</p>
      <h3>YouTube videos</h3>
      <p>Video thumbnails load from YouTube's image servers, without cookies.
        Videos don't play inside GuaridaOS: when you press one, it opens on YouTube in another tab.</p>
      <p class="muted">Links to YouTube, itch.io and other sites open in another tab, where their own cookie policies apply.</p>`) + `
      <div class="actions">
        <button type="button" class="btn ghost" id="borrar-datos">${t("Borrar mis datos de GuaridaOS", "Delete my GuaridaOS data")}</button>
        <button type="button" class="btn" id="cookies-ok">${t("Entendido", "Got it")}</button>
      </div>${monedaEscondida("cookies")}`;
    c.querySelector("#cookies-ok").addEventListener("click", () => V.cerrar("cookies"));
    c.querySelector("#borrar-datos").addEventListener("click", async () => {
      if (!confirm(t("Se borrarán tus preferencias de GuaridaOS en este dispositivo (y tus avisos de vídeos, si los tenías) y la página se recargará. ¿Seguir?", "Your GuaridaOS preferences on this device will be deleted (and your video alerts, if you had any) and the page will reload. Continue?"))) return;
      await bajaTotal();
      try { Object.keys(localStorage).filter((k) => k.startsWith("gos_")).forEach((k) => localStorage.removeItem(k)); } catch { /* nada */ }
      if ("caches" in window) caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("gos-")).map((k) => caches.delete(k)))).finally(() => location.reload());
      else location.reload();
    });
  } });
}

/* ── Bienvenida: solo la primera vez, por encima de todo ── */
function ventanaBienvenida() {
  V.abrir({ id: "bienvenida", titulo: t("Bienvenida", "Welcome"), icono: "info", ancho: 480, alto: 460, modal: true,
    alCerrar: () => { guardado.escribir("gos_bienvenida", hoyISO()); setTimeout(recibir, 500); },
    pintar: (c) => {
      c.innerHTML = `<div class="bv-idioma"><span class="muted">Idioma / Language</span>${selectorIdioma()}</div>` + t(`<h2>Bienvenido a GuaridaOS</h2>
        <p>Este es el rincón de <b>Hermeteus</b>: aquí tienes los vídeos de <b>HermeteusDragon</b> y
          <b>HermeteusDreamforge</b>, el calendario de lo que va a salir, recursos para tus juegos y los juegos que he creado.</p>
        <p>Abre los iconos, arrastra las ventanas y, si buscas algo, pulsa el dragón asistente (o Ctrl+K).</p>
        <p class="muted">Antes de empezar, te recomiendo leer qué guardamos: solo preferencias para que la web funcione,
          ningún dato personal.</p>`, `<h2>Welcome to GuaridaOS</h2>
        <p>This is the den of <b>Hermeteus</b>: here you'll find videos from <b>HermeteusDragon</b> and
          <b>HermeteusDreamforge</b>, a calendar of what's coming, resources for your games and the games I've made.</p>
        <p>Open the icons, drag the windows around and, if you're looking for something, tap the dragon assistant (or Ctrl+K).</p>
        <p class="muted">Before you start, I recommend reading what we store: only preferences to make the site work,
          no personal data.</p>`) + `
        <div class="actions">
          <button type="button" class="btn ghost" id="bv-cookies">${t("Ver qué guardamos", "See what we store")}</button>
          <button type="button" class="btn" id="bv-entrar">${t("Entrar en la guarida", "Enter the den")}</button>
        </div>`;
      conectarIdioma(c);
      c.querySelector("#bv-entrar").addEventListener("click", () => V.cerrar("bienvenida"));
      c.querySelector("#bv-cookies").addEventListener("click", () => { V.cerrar("bienvenida", true); ventanaCookies(); });
    } });
}

/* ── Barra de tareas: ventanas abiertas, reloj y modo noche/día ── */
/* Ventanas que ya tienen su propio botón fijo en la barra: al abrirlas se marca ese botón
   (punto debajo) en vez de añadir otro icono igual. */
const FIJOS = { panel: "#tb-panel", preguntas: "#tb-preguntas", cookies: "#tb-cookies", novedades: "#tb-novedades", perfil: "#tb-perfil" };
/* Botón fijo: si su ventana no está abierta, la abre; si lo está, la minimiza o la recupera (como los demás iconos). */
const botonFijo = (id, abrir) => () => (V.lista().some((v) => v.id === id) ? V.alternar(id) : abrir());

function pintarBarra() {
  const caja = $("#tb-wins");
  caja.innerHTML = "";
  const abiertas = V.lista();
  for (const [id, sel] of Object.entries(FIJOS)) {
    const v = abiertas.find((x) => x.id === id);
    $(sel)?.classList.toggle("is-open", !!v);
    $(sel)?.classList.toggle("is-focus", !!v?.foco);
  }
  for (const v of abiertas) {
    if (v.velo || FIJOS[v.id]) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tb-btn is-open" + (v.foco ? " is-focus" : "");
    b.setAttribute("aria-label", v.titulo);
    b.innerHTML = `${ICONOS[v.icono] || ""}<span class="tip"></span>`;
    b.querySelector(".tip").textContent = v.titulo;
    b.addEventListener("click", () => V.alternar(v.id));
    caja.append(b);
  }
  $("#tb-cerrar").hidden = !abiertas.some((v) => !v.velo);
}

/* Menú del logo de la barra de tareas: todo lo que hay en la barra, con su nombre. Así se llega a todo aunque en el móvil no quepan los botones. */
function menuInicio(e) {
  const boton = $("#tb-home");
  if (menuDe(boton)) return cerrarMenu();
  abrirMenu(0, 0, [
    { texto: t("Panel de control", "Control panel"), icono: "panel", accion: () => ventanaPanel() },
    ...(V.esMovil() ? [] : [{ texto: t("Ordenar iconos", "Tidy up icons"), icono: "ordenar", accion: ordenarIconos }]),
    "-",
    { texto: $("#tb-asistente").getAttribute("aria-pressed") === "true" ? t("Esconder el asistente", "Hide the assistant") : t("Enseñar el asistente", "Show the assistant"), icono: "asistente", accion: () => $("#tb-asistente").click() },
    { texto: t("Preguntas frecuentes", "FAQ"), icono: "preguntas", accion: () => abrirPreguntas() },
    { texto: "Cookies", icono: "cookies", accion: ventanaCookies },
    { texto: t("Novedades", "What's new"), icono: "novedades", accion: ventanaNovedades },
    { texto: t("Perfil", "Profile"), icono: "perfil", accion: () => ventanaPerfil() },
    ...($("#tb-cerrar").hidden ? [] : ["-", { texto: t("Cerrar todas las ventanas", "Close all windows"), icono: "cerrarTodo", accion: cerrarTodo }]),
  ], { teclado: e.detail === 0, etiqueta: t("Menú de la Guarida", "Den menu"), boton });
}

/* Botón «Cerrar todo»: solo sale si hay ventanas abiertas (también las minimizadas). Con un juego abierto, pregunta antes. */
function cerrarTodo() {
  if (V.lista().some((v) => v.id.startsWith("jugar-"))
    && !confirm(t("Tienes un juego abierto y también se cerrará. ¿Seguir?", "You have a game open and it will close too. Continue?"))) return;
  V.cerrarTodas();
  $("#tb-home").focus({ preventScroll: true });   // este botón se esconde: que el teclado no pierda el sitio
}

/* Botón «Perfil», a la derecha del todo: el avatar y el nombre, o una silueta si aún no hay perfil. */
function pintarPerfil(pf) {
  const b = $("#tb-perfil");
  b.querySelector(".tb-perfil-ic").innerHTML = iconoBarra(pf);
  b.querySelector(".tip").textContent = pf ? pf.nombre : t("Perfil", "Profile");
  b.setAttribute("aria-label", pf ? t(`Perfil: ${pf.nombre}`, `Profile: ${pf.nombre}`) : t("Perfil", "Profile"));
}

function reloj() {
  const pintar = () => {
    const d = new Date();
    $("#tb-clock").textContent = d.toLocaleDateString(LOCAL, { weekday: "short", day: "numeric", month: "short" }).replace(",", "")
      + " · " + d.toLocaleTimeString(LOCAL, { hour: "2-digit", minute: "2-digit" });
  };
  pintar();
  setInterval(pintar, 15000);
}

/* ── Lo que se puede buscar (con el asistente, ver asistente.js): aplicaciones, juegos, recursos, proyectos y eventos ── */
function indice() {
  const r = [];
  const add = (texto, k, tipo, icono, ir) => r.push({ t: texto, k: sinAcentos(texto + " " + k), tipo, icono, ir });
  APPS.forEach((a) => add(a.nombre, (a.sub || "") + " app" + (a.canal ? " canal videos channel" : "") + (a.id === "codigos" ? " codigo canjear premio regalo redeem code reward gift" : "") + (a.id === "calendario" ? " semana proximos dias eventos week events" : ""), a.canal ? t("Canal", "Channel") : "App", a.icono, a.abrir));
  if (datos.comunidad.discord) add("Discord · " + (datos.comunidad.discord.nombre || t("comunidad", "community")), "discord comunidad servidor server chat unirse invitacion community join", t("Comunidad", "Community"), "discord", ventanaDiscord);
  add(t("Perfil", "Profile"), "perfil nombre avatar exportar importar profile name export import", t("Ajuste", "Setting"), "perfil", ventanaPerfil);
  add(t("Logros", "Achievements"), "logros medallas trofeos conseguir achievements medals trophies badges", t("Perfil", "Profile"), "perfil", () => ventanaPerfil("logros"));
  add(t("Personalizar", "Customise"), "personalizar fondo de pantalla imagen barra de tareas color modo noche dia tema wallpaper background image taskbar colour color night day mode theme customise customize asistente personaje lobo goblin slime polilla dragon assistant character wolf moth", t("Ajuste", "Setting"), "personalizar", ventanaPersonalizar);
  add(t("Novedades", "What's new"), "novedades actualizaciones cambios noticias updates news changelog what's new", "App", "novedades", ventanaNovedades);
  add(t("Panel de control", "Control panel"), "panel de control ajustes configuracion opciones sistema settings options system", t("Ajuste", "Setting"), "panel", () => ventanaPanel());
  add(t("Sonido", "Sound"), "sonidos volumen silencio efectos audio sounds volume mute effects", t("Ajuste", "Setting"), "panel", () => ventanaPanel("sonido"));
  add(t("Accesibilidad", "Accessibility"), "accesibilidad letra grande tamaño contraste animaciones text size large contrast animations", t("Ajuste", "Setting"), "panel", () => ventanaPanel("accesibilidad"));
  add(t("No molestar", "Do not disturb"), "asistente callar silencio assistant quiet", t("Ajuste", "Setting"), "panel", () => ventanaPanel("asistente"));
  add(t("Idioma", "Language"), "idioma language español ingles english spanish", t("Ajuste", "Setting"), "idioma", () => ventanaPanel("idioma"));
  add(t("Preguntas frecuentes", "FAQ"), "preguntas frecuentes ayuda dudas faq help questions", "App", "preguntas", () => abrirPreguntas());
  add(t("Cookies y datos guardados", "Cookies and stored data"), "privacidad almacenamiento borrar privacy storage delete", "App", "cookies", ventanaCookies);
  add(t("Modo noche / día", "Night / day mode"), "tema oscuro claro theme dark light", t("Ajuste", "Setting"), "tema", cambiarTema);
  (datos.recursos.juegos || []).forEach((j) => {
    add(t("Recursos de ", "Resources for ") + j.nombre, j.descripcion, t("Recursos", "Resources"), "recursos", () => ventanaJuego(j));
    (j.secciones || []).forEach((s) => (s.items || []).forEach((it) =>
      add(it.nombre, `${j.nombre} ${s.titulo} ${it.descripcion || ""}`, j.nombre, "juego", () => ventanaJuego(j))));
  });
  (datos.proyectos.juegos || []).forEach((j) => add(j.nombre, "juego itch.io proyecto game project " + (j.descripcion || "") + " " + (j.etiquetas || []).flatMap((e) => [e, etiqueta(e)]).join(" "), "itch.io", "proyectos",
    () => (j.url ? abrirFuera(j.url) : ventanaProyectos())));
  juegosZona().forEach((j) => add(j.nombre, "juego web game " + (j.descripcion || "") + " " + (j.etiquetas || []).flatMap((e) => [e, etiqueta(e)]).join(" "), t("Zona juegos", "Game zone"), "tienda", ventanaTienda));
  eventosOrdenados().filter((e) => e.fecha >= hoyISO()).forEach((e) =>
    add(e.titulo, `${e.canal || ""} calendario evento ${e.fecha}`, diaCorto(e.fecha), "semana", () => ventanaCalendario(e.fecha)));
  ["dragon", "dreamforge"].forEach((canal) => videosDe(canal).forEach((v) =>
    add(v.titulo, `video ${canal} youtube`, t("Vídeo", "Video"), canal, () => ventanaCanal(canal, v.id))));
  preguntas().forEach((p) => add(p.pregunta, "pregunta duda ayuda question help", t("Pregunta", "Question"), "preguntas", () => abrirPreguntas(p.pregunta)));
  if (!encontrada("buscador")) add(t("Una moneda escondida", "A hidden coin"), "moneda monedas tesoro oro dorada coin coins treasure gold", "???", "bazar", () => encontrar("buscador"));
  return r;
}

/* ── Arranque: animación una vez al día ── */
function arranque() {
  const hoy = hoyISO();
  if (guardado.leer("gos_arranque") === hoy || pocoMovimiento()) return Promise.resolve();
  guardado.escribir("gos_arranque", hoy);
  const boot = $("#boot");
  boot.hidden = false;
  return new Promise((ok) => {
    let hecho = false;
    const fin = () => {
      if (hecho) return;
      hecho = true;
      boot.classList.add("out");
      setTimeout(() => { boot.hidden = true; ok(); }, 350);
      removeEventListener("keydown", fin);
    };
    boot.addEventListener("click", fin);
    addEventListener("keydown", fin);
    setTimeout(fin, 1900);
  });
}

/* ── Lo que cuenta el asistente al abrir la Guarida: vídeos sin ver y el próximo evento de la semana ── */
function loNuevo() {
  const r = [], v = videosNuevos(), e = eventosOrdenados().find((x) => x.fecha >= hoyISO() && x.fecha <= sumarDias(hoyISO(), 7));
  if (v.length) {
    const canal = datos.canales[v[0].canal]?.nombre || v[0].canal;
    r.push({
      texto: v.length === 1 ? t(`Hay un vídeo nuevo de ${canal}: «${v[0].titulo}». ¿Lo vemos?`, `There's a new ${canal} video: “${v[0].titulo}”. Shall we watch it?`)
        : t(`Hay ${v.length} vídeos nuevos. El último es de ${canal}: «${v[0].titulo}». ¿Lo vemos?`, `There are ${v.length} new videos. The latest is from ${canal}: “${v[0].titulo}”. Shall we watch it?`),
      boton: t("Ver el vídeo", "Watch the video"), ir: () => ventanaCanal(v[0].canal, v[0].id),
    });
  }
  if (e) r.push({ texto: `${diaCorto(e.fecha)}${e.hora ? t(` a las ${e.hora}`, ` at ${e.hora}`) : ""}: ${e.titulo}.`, boton: t("Ver el calendario", "Open the calendar"), ir: () => ventanaCalendario(e.fecha) });
  return r;
}
/* El asistente no interrumpe con un juego o una ventana de aviso delante, al ajustar el fondo ni, en el móvil, con una ventana abierta. */
const puedeHablar = () => !document.body.classList.contains("encuadrando") && $("#boot").hidden
  && !V.lista().some((v) => !v.min && (v.velo || (v.foco && (v.id.startsWith("jugar-") || V.esMovil()))));
/* Avisa al asistente de cada ventana que se abre. */
let abiertas = new Set();
function mirarVentanas() {
  const ahora = new Set(V.lista().map((v) => v.id));
  const nueva = [...ahora].find((id) => !abiertas.has(id));
  abiertas = ahora;
  if (nueva) ventanaAbierta(nueva);
}
/* Logros por cosas hechas antes de que existieran, y el de tener la Guarida instalada. */
function logrosDeAntes() {
  Object.keys(datos.canales).filter(suscrito).forEach((canal) => accion(`avisos:${canal}`));
  if (leerPerfil()) accion("perfil:crear");
  mirarTesoro();
  if (leerFondo().imagen) accion("fondo:propio");
  if (personajeActual() !== "dragon") accion("asistente:cambiar", true);
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone === true) accion("app:instalada");
  addEventListener("appinstalled", () => accion("app:instalada"));
}

/* ── Inicio ── */
async function iniciar() {
  traducirPagina();
  aplicarFondo();   // la imagen propia ya, antes de cargar los datos
  // Los premios de los códigos que se están usando, a la vez; si la conexión va lenta no se esperan: el fondo se pone al llegar (js/personalizar.js).
  await Promise.all([cargarDatos(), arranque(), Promise.race([cargarPremios([leerFondo().elegido, leerFondo().barra, leerPerfil()?.simbolo]), new Promise((ok) => setTimeout(ok, 1500))])]);
  aplicarFondo();   // y los fondos predefinidos, que salen de datos/fondos.json
  V.siCambia(() => { pintarBarra(); mirarVentanas(); });
  siCambianGlobos(pintarGlobos);
  $('meta[name="theme-color"]').content = document.documentElement.dataset.theme === "dark" ? "#0a0c18" : "#e9ecf5";
  pintarEscritorio();
  $("#desktop").insertAdjacentHTML("beforeend", monedaEscondida("escritorio"));
  $(".os-bar").insertAdjacentHTML("afterend", monedaEscondida("barra"));
  apuntarVisita();
  document.addEventListener("click", (e) => { if (e.target.closest?.("[data-abrir-bazar]")) ventanaBazar(); });
  pintarGlobos();
  revisarEmergencia().catch((e) => console.warn("Avisos:", e));
  addEventListener("resize", recolocar);
  avisarMasIconos();
  reloj();
  vigilarTema();
  iniciarAsistente({ indice, novedades: loNuevo, puedeHablar });
  $("#tb-home").addEventListener("click", menuInicio);
  $("#tb-panel").addEventListener("click", botonFijo("panel", () => ventanaPanel()));
  $("#tb-ordenar").addEventListener("click", ordenarIconos);
  $("#tb-cerrar").addEventListener("click", cerrarTodo);
  $("#tb-preguntas").addEventListener("click", botonFijo("preguntas", () => abrirPreguntas()));
  $("#tb-cookies").addEventListener("click", botonFijo("cookies", ventanaCookies));
  $("#tb-novedades").addEventListener("click", botonFijo("novedades", ventanaNovedades));
  $("#tb-perfil").addEventListener("click", botonFijo("perfil", ventanaPerfil));
  $("#desktop").addEventListener("contextmenu", menuEscritorio);
  pulsacionLarga($("#desktop"));
  pintarPerfil(leerPerfil());
  siCambiaPerfil(pintarPerfil);
  alPulsarAviso(() => ventanaPerfil("logros"));
  logrosDeAntes();
  addEventListener("keydown", (e) => { if (e.key === "Escape" && document.activeElement?.id !== "asis-buscar") V.cerrarModal(); });

  if (!guardado.leer("gos_bienvenida")) ventanaBienvenida();
  else setTimeout(recibir, 700);
}

iniciar();

/* App instalable y sin conexión: el «service worker» guarda una copia de la web (ver sw.js). */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  addEventListener("load", () => navigator.serviceWorker.register(t("sw.js", "sw.js?l=en"), { updateViaCache: "none" }).catch((e) => console.warn("Sin modo sin conexión:", e)));
}
