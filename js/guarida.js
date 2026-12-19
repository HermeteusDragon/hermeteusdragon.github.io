/* GuaridaOS (web pública): escritorio, aplicaciones, barra de tareas, buscador y bienvenida.
   Todo funciona en el navegador, sin servidor: los contenidos salen de los archivos de datos/.
   Lo único que se guarda es en el almacenamiento local del navegador (claves gos_*), ver ventanaCookies(). */
import { ICONOS, BOTONES } from "./iconos.js";
import * as V from "./ventanas.js";
import { barraSup } from "./ventanas.js";

import { $, esc, sinAcentos, guardado, hoyISO, abrirFuera, ejemplo, diaCorto, datos, cargarDatos, eventosOrdenados } from "./util.js";
import { ventanaSemana, ventanaCalendario } from "./calendario.js";
import { ventanaCanal, nuevos, videosDe, siCambianGlobos } from "./canales.js";
import { abrirTienda } from "./tienda.js";
import { bajaTotal, revisarEmergencia } from "./avisos.js";

/* ── Aplicaciones del escritorio ── */
const APPS = [
  { id: "dragon", nombre: "Hermeteus Dragon", sub: "YouTube", hex: "c-dragon", icono: "dragon", img: "img/escritorio/dragon-blanco.png", tam: "logo",
    abrir: () => ventanaCanal("dragon"), canal: true },
  { id: "dreamforge", nombre: "Hermeteus Dreamforge", sub: "YouTube", hex: "c-forge", icono: "dreamforge", img: "img/escritorio/dreamforge-blanco.png", tam: "logo",
    abrir: () => ventanaCanal("dreamforge"), canal: true },
  { id: "discord", nombre: "Discord", sub: "Comunidad", hex: "c-discord", icono: "discord", tam: "grande", abrir: () => ventanaDiscord() },
  { id: "proyectos", nombre: "Proyectos", sub: "itch.io", hex: "c-proj", icono: "proyectos", img: "img/escritorio/proyectos.png", tam: "grande", abrir: () => ventanaProyectos() },
  { id: "recursos", nombre: "Recursos", hex: "c-res", icono: "recursos", tam: "grande", abrir: () => ventanaRecursos() },
  { id: "calendario", nombre: "Calendario", hex: "c-week", icono: "semana", img: "img/escritorio/semana.png", tam: "grande", abrir: () => ventanaCalendario() },
  { id: "tienda", nombre: "Zona juegos", sub: "Juegos web", hex: "c-tienda", icono: "tienda", tam: "grande", abrir: () => ventanaTienda() },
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

/* Globo rojo con los vídeos nuevos de cada canal. */
function pintarGlobos() {
  document.querySelectorAll(".desk-icon .badge").forEach((g) => {
    const canal = g.closest(".desk-icon").dataset.app;
    const n = nuevos(canal);
    g.hidden = n === 0;
    g.textContent = n > 9 ? "9+" : n;
    g.closest(".desk-icon").setAttribute("aria-label", APPS.find((a) => a.id === canal).nombre + (n ? `, ${n} vídeo${n > 1 ? "s" : ""} nuevo${n > 1 ? "s" : ""}` : ""));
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
  V.abrir({ id: "recursos", titulo: "Recursos", icono: "recursos", ancho: 560, alto: 400, pintar: (c) => {
    const juegos = datos.recursos.juegos || [];
    c.innerHTML = `<h2>Recursos</h2>
      <p class="muted">Mods que recomiendo, lugares de interés, modpacks… ordenados por juego.</p>
      ${juegos.length ? `<div class="cards">${juegos.map((j, i) => `
        <button type="button" class="card" data-i="${i}">
          ${iconoJuego(j)}
          <b>${esc(j.nombre)}</b><small>${esc(j.descripcion || "")}</small>
        </button>`).join("")}</div>`
      : `<div class="empty">Pronto habrá recursos aquí.</div>`}`;
    c.querySelectorAll(".card").forEach((b) => b.addEventListener("click", () => ventanaJuego(juegos[b.dataset.i])));
  } });
}

/* Icono de un juego de Recursos: su imagen (ya recortada, con fondo transparente) o el hexágono genérico. */
const iconoJuego = (j, clase = "") =>
  j.icono ? `<span class="game-ic ${clase}"><img src="${esc(j.icono)}" alt="" loading="lazy"></span>`
          : `<span class="hex md c-res ${clase}">${ICONOS.juego}</span>`;

function ventanaJuego(j) {
  if (!j) return;
  V.abrir({ id: "res-" + j.id, titulo: "Recursos · " + j.nombre, icono: "recursos", ancho: 520, alto: 480, pintar: (c) => {
    c.innerHTML = `<div class="game-head">${iconoJuego(j, "sm")}<div><h2>${esc(j.nombre)}</h2><p class="muted">${esc(j.descripcion || "")}</p></div></div>
      ${(j.secciones || []).map((s) => `
        <div class="res-group"><h3>${esc(s.titulo)}</h3><ul class="list">
          ${(s.items || []).map((it) => `<li>${it.url
            ? `<a class="row" href="${esc(it.url)}" target="_blank" rel="noopener"><span class="what"><b>${esc(it.nombre)}${ejemplo(it)}</b><small>${esc(it.descripcion || "")}</small></span><span class="go">↗</span></a>`
            : `<div class="row"><span class="what"><b>${esc(it.nombre)}${ejemplo(it)}</b><small>${esc(it.descripcion || "")}</small></span></div>`}</li>`).join("")}
        </ul></div>`).join("")}`;
  } });
}

/* ── Juegos de navegador: se juegan en una ventana, con el reproductor oficial de itch.io ──
   Hace falta la etiqueta «Navegador» y el campo jugar (número de upload de itch.io) en proyectos.json. */
const seJuegaAqui = (j) => /^\d+$/.test(String(j.jugar || "")) && (j.etiquetas || []).some((t) => sinAcentos(t).toLowerCase() === "navegador");

function ventanaJugar(j) {
  const id = "jugar-" + j.jugar;
  const el = V.abrir({ id, titulo: j.nombre, icono: "juego", ancho: 900, alto: 600, pintar: (c) => {
    c.classList.add("win-juego");
    c.innerHTML = `<div class="juego-marco">
        <iframe src="https://itch.io/embed-upload/${j.jugar}?color=0a0c18" title="${esc(j.nombre)}" allow="autoplay; fullscreen *; gamepad; cross-origin-isolated; xr-spatial-tracking; web-share"></iframe>
      </div>
      <div class="juego-pie">
        <span class="muted gira">Gira el móvil para jugar en grande.</span>
        <span class="muted fuente">Se juega con el reproductor de itch.io.</span>
        ${j.url ? `<a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">Ver en itch.io ↗</a>` : ""}
      </div>`;
    ajustarJuego(c.querySelector(".juego-marco"), j);
  } });
  if (el.classList.contains("win-jugando")) return;   // ya estaba abierta
  el.classList.add("win-jugando");
  botonPantallaCompleta(el);
}

/* Si el juego tiene tamaño fijo (campos ancho y alto), se encoge o se agranda hasta caber entero en la ventana.
   Al reproductor de itch.io se le suma lo suyo: 1 px de borde y 20 px de su barra de abajo. Sin tamaño, ocupa todo el hueco. */
function ajustarJuego(marco, j) {
  const w = Number(j.ancho) + 2, h = Number(j.alto) + 21;
  if (!(w > 2 && h > 21)) return;
  const f = marco.querySelector("iframe");
  f.classList.add("a-escala");
  f.style.width = w + "px";
  f.style.height = h + "px";
  new ResizeObserver(() => {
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
  b.title = "Pantalla completa";
  b.setAttribute("aria-label", "Pantalla completa");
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
        <div><h2>${esc(d.nombre || "Discord")}</h2><p class="muted">La comunidad en Discord</p></div>
      </div>
      <p>${esc(d.descripcion || "")}</p>
      ${d.invitacion
        ? `<div class="actions"><button type="button" class="btn btn-discord" id="unirme">Unirme al Discord ↗</button></div>
           <p class="muted small">Se abre en Discord, en otra pestaña. Allí se aplican las normas de privacidad de Discord.</p>`
        : `<div class="empty">La invitación estará disponible pronto.</div>`}`;
    c.querySelector("#unirme")?.addEventListener("click", () => abrirFuera(d.invitacion));
  } });
}

/* ── Ventana «Proyectos»: banners de los juegos en itch.io ──
   En proyectos.json van de más viejo a más nuevo; por defecto se enseñan al revés (lo último, arriba). */
function ventanaProyectos() {
  V.abrir({ id: "proyectos", titulo: "Proyectos · itch.io", icono: "proyectos", ancho: 620, alto: 560, pintar: (c) => {
    const juegos = datos.proyectos.juegos || [];
    let orden = "nuevos";
    c.innerHTML = `<h2>Mis juegos</h2>
      <p class="muted">Juegos que he creado. Los de navegador se juegan aquí mismo; el resto se abre en su página de itch.io.</p>
      ${juegos.length > 1 ? `<div class="seg" role="group" aria-label="Orden">
        <button type="button" data-orden="nuevos" aria-pressed="true">Más nuevos primero</button>
        <button type="button" data-orden="viejos" aria-pressed="false">Más antiguos primero</button>
      </div>` : ""}
      <div class="lista-juegos"></div>`;
    const lista = c.querySelector(".lista-juegos");
    const pintarLista = () => {
      const vista = orden === "nuevos" ? [...juegos].reverse() : juegos;
      lista.innerHTML = vista.length ? `<div class="banners">${vista.map((j) => {
        const dentro = `<span class="pic">${j.banner ? `<img src="${esc(j.banner)}" alt="" loading="lazy">` : `<span class="ph">${esc((j.nombre || "?").slice(0, 2).toUpperCase())}</span>`}</span>
          <span class="info"><b>${esc(j.nombre)}${ejemplo(j)}</b><small>${esc(j.descripcion || "")}</small>
            ${(j.etiquetas || []).length ? `<span class="tags">${j.etiquetas.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span>` : ""}</span>`;
        if (seJuegaAqui(j)) return `<button type="button" class="banner jugable" data-jugar="${juegos.indexOf(j)}" aria-label="Jugar a ${esc(j.nombre)} aquí">${dentro}<span class="jugar-aqui">▶ Jugar aquí</span></button>`;
        return j.url ? `<a class="banner" href="${esc(j.url)}" target="_blank" rel="noopener">${dentro}</a>` : `<div class="banner">${dentro}</div>`;
      }).join("")}</div>`
      : `<div class="empty">Pronto habrá juegos aquí.</div>`;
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
  ["gos_tema", "Si prefieres el modo noche o el modo día."],
  ["gos_iconos", "Dónde has colocado los iconos del escritorio."],
  ["gos_bienvenida", "Que ya has visto la ventana de bienvenida, para no enseñártela cada vez."],
  ["gos_arranque", "El día de tu última visita, para enseñar la animación de arranque solo una vez al día."],
  ["gos_vistos", "La fecha del último vídeo que has visto de cada canal, para el globo rojo de vídeos nuevos."],
  ["gos_avisos", "De qué canales has pedido avisos de vídeos nuevos (solo si lo has activado)."],
];
function ventanaCookies() {
  V.abrir({ id: "cookies", titulo: "Cookies y datos guardados", icono: "cookies", ancho: 560, alto: 520, pintar: (c) => {
    c.innerHTML = `<h2>Qué guardamos</h2>
      <p><b>GuaridaOS no usa cookies</b> ni guarda datos personales. No hay registro, publicidad ni estadísticas de visitas.</p>
      <p>Para que la web funcione, tu navegador guarda unas pocas preferencias <b>solo en tu dispositivo</b>
        (en su «almacenamiento local»). No salen de tu equipo y no las vemos nunca:</p>
      <table class="store-table"><thead><tr><th>Dato</th><th>Para qué</th></tr></thead><tbody>
        ${CLAVES.map(([k, d]) => `<tr><td><code>${k}</code></td><td>${esc(d)}</td></tr>`).join("")}
      </tbody></table>
      <p>Además, para que la Guarida abra aunque no tengas conexión, el navegador guarda una copia de la web (sus archivos, no tus datos).</p>
      <h3>Avisos de vídeos nuevos</h3>
      <p>Solo si pulsas «🔔 Avisarme» en un canal: tu navegador crea una dirección anónima para recibir notificaciones
        (sin nombre, correo ni IP) y se guarda en un servicio de Cloudflare, con los canales que has elegido. Solo se usa para avisarte de vídeos nuevos.
        Para dejar de recibirlos, pulsa «🔕 Dejar de avisarme» o «Borrar mis datos» aquí abajo: se borra también de Cloudflare.</p>
      <h3>Juegos de navegador</h3>
      <p>Los juegos de navegador (en Proyectos y en Zona juegos) se cargan desde itch.io solo cuando abres uno para jugar; itch.io puede usar sus propias cookies.</p>
      <h3>Vídeos de YouTube</h3>
      <p>Las miniaturas de los vídeos se cargan desde los servidores de imágenes de YouTube, sin cookies.
        Los vídeos no se reproducen dentro de la Guarida: al pulsar uno se abre en YouTube, en otra pestaña.</p>
      <p class="muted">Los enlaces a YouTube, itch.io y otras webs se abren en otra pestaña; allí se aplican sus propias normas de cookies.</p>
      <div class="actions">
        <button type="button" class="btn ghost" id="borrar-datos">Borrar mis datos de GuaridaOS</button>
        <button type="button" class="btn" id="cookies-ok">Entendido</button>
      </div>`;
    c.querySelector("#cookies-ok").addEventListener("click", () => V.cerrar("cookies"));
    c.querySelector("#borrar-datos").addEventListener("click", async () => {
      if (!confirm("Se borrarán tus preferencias de GuaridaOS en este dispositivo (y tus avisos de vídeos, si los tenías) y la página se recargará. ¿Seguir?")) return;
      await bajaTotal();
      try { Object.keys(localStorage).filter((k) => k.startsWith("gos_")).forEach((k) => localStorage.removeItem(k)); } catch { /* nada */ }
      if ("caches" in window) caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("gos-")).map((k) => caches.delete(k)))).finally(() => location.reload());
      else location.reload();
    });
  } });
}

/* ── Bienvenida: solo la primera vez, por encima de todo ── */
function ventanaBienvenida() {
  V.abrir({ id: "bienvenida", titulo: "Bienvenida", icono: "info", ancho: 480, alto: 400, modal: true,
    alCerrar: () => guardado.escribir("gos_bienvenida", hoyISO()),
    pintar: (c) => {
      c.innerHTML = `<h2>Bienvenido a GuaridaOS</h2>
        <p>Este es el rincón de <b>Hermeteus</b>: aquí tienes los vídeos de <b>HermeteusDragon</b> y
          <b>HermeteusDreamforge</b>, el calendario de lo que va a salir, recursos para tus juegos y los juegos que he creado.</p>
        <p>Abre los iconos, arrastra las ventanas y usa el buscador para encontrar lo que quieras.</p>
        <p class="muted">Antes de empezar, te recomiendo leer qué guardamos: solo preferencias para que la web funcione,
          ningún dato personal.</p>
        <div class="actions">
          <button type="button" class="btn ghost" id="bv-cookies">Ver qué guardamos</button>
          <button type="button" class="btn" id="bv-entrar">Entrar en la guarida</button>
        </div>`;
      c.querySelector("#bv-entrar").addEventListener("click", () => V.cerrar("bienvenida"));
      c.querySelector("#bv-cookies").addEventListener("click", () => { V.cerrar("bienvenida"); ventanaCookies(); });
    } });
}

/* ── Barra de tareas: ventanas abiertas, reloj y modo noche/día ── */
function pintarBarra() {
  const caja = $("#tb-wins");
  caja.innerHTML = "";
  for (const v of V.lista()) {
    if (v.velo) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tb-btn is-open" + (v.foco ? " is-focus" : "");
    b.setAttribute("aria-label", v.titulo);
    b.innerHTML = `${ICONOS[v.icono] || ""}<span class="tip"></span>`;
    b.querySelector(".tip").textContent = v.titulo;
    b.addEventListener("click", () => V.alternar(v.id));
    caja.append(b);
  }
}

function reloj() {
  const pintar = () => {
    const d = new Date();
    $("#tb-clock").textContent = d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }).replace(",", "")
      + " · " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  };
  pintar();
  setInterval(pintar, 15000);
}

function cambiarTema() {
  const html = document.documentElement;
  const nuevo = html.dataset.theme === "dark" ? "light" : "dark";
  html.classList.add("theme-anim");
  html.dataset.theme = nuevo;
  $('meta[name="theme-color"]').content = nuevo === "dark" ? "#0a0c18" : "#e9ecf5";
  guardado.escribir("gos_tema", nuevo);
  setTimeout(() => html.classList.remove("theme-anim"), 400);
}

/* ── Buscador: aplicaciones, juegos, recursos, proyectos y eventos ── */
function indice() {
  const r = [];
  const add = (t, k, tipo, icono, ir) => r.push({ t, k: sinAcentos(t + " " + k), tipo, icono, ir });
  APPS.forEach((a) => add(a.nombre, (a.sub || "") + " app" + (a.canal ? " canal videos" : ""), a.canal ? "Canal" : "App", a.icono, a.abrir));
  add("Esta semana", "proximos dias semana calendario", "App", "semana", ventanaSemana);
  if (datos.comunidad.discord) add("Discord · " + (datos.comunidad.discord.nombre || "comunidad"), "discord comunidad servidor server chat unirse invitacion", "Comunidad", "discord", ventanaDiscord);
  add("Cookies y datos guardados", "privacidad almacenamiento borrar", "App", "cookies", ventanaCookies);
  add("Modo noche / día", "tema oscuro claro", "Ajuste", "tema", cambiarTema);
  (datos.recursos.juegos || []).forEach((j) => {
    add("Recursos de " + j.nombre, j.descripcion, "Recursos", "recursos", () => ventanaJuego(j));
    (j.secciones || []).forEach((s) => (s.items || []).forEach((it) =>
      add(it.nombre, `${j.nombre} ${s.titulo} ${it.descripcion || ""}`, j.nombre, "juego", () => ventanaJuego(j))));
  });
  (datos.proyectos.juegos || []).forEach((j) => add(j.nombre, "juego itch.io proyecto " + (j.descripcion || "") + " " + (j.etiquetas || []).join(" "), "itch.io", "proyectos",
    () => (j.url ? abrirFuera(j.url) : ventanaProyectos())));
  juegosZona().forEach((j) => add(j.nombre, "juego web " + (j.descripcion || "") + " " + (j.etiquetas || []).join(" "), "Zona juegos", "tienda", ventanaTienda));
  eventosOrdenados().filter((e) => e.fecha >= hoyISO()).forEach((e) =>
    add(e.titulo, `${e.canal || ""} calendario evento ${e.fecha}`, diaCorto(e.fecha), "semana", () => ventanaCalendario(e.fecha)));
  ["dragon", "dreamforge"].forEach((canal) => videosDe(canal).forEach((v) =>
    add(v.titulo, `video ${canal} youtube`, "Vídeo", canal, () => ventanaCanal(canal, v.id))));
  return r;
}

function buscador() {
  const input = $("#search");
  const caja = $("#search-results");
  let resultados = [];
  let sel = 0;

  const pintar = () => {
    const q = sinAcentos(input.value).trim().split(/\s+/).filter(Boolean);
    resultados = indice().filter((r) => q.every((w) => r.k.includes(w))).slice(0, q.length ? 12 : 8);
    sel = 0;
    caja.innerHTML = resultados.length
      ? resultados.map((r, i) => `<li role="option" data-i="${i}"${i === 0 ? ' class="is-sel" aria-selected="true"' : ""}>
          <span class="ic">${ICONOS[r.icono] || ""}</span><span class="t">${esc(r.t)}</span><span class="k">${esc(r.tipo)}</span></li>`).join("")
      : `<li class="none">Nada encontrado</li>`;
    caja.hidden = false;
  };
  const marcar = () => caja.querySelectorAll("li[data-i]").forEach((li, i) => {
    li.classList.toggle("is-sel", i === sel);
    li.setAttribute("aria-selected", i === sel);
    if (i === sel) li.scrollIntoView({ block: "nearest" });
  });
  const cerrar = () => { caja.hidden = true; };
  const ir = (i) => { const r = resultados[i]; if (!r) return; cerrar(); input.value = ""; input.blur(); r.ir(); };

  input.addEventListener("focus", pintar);
  input.addEventListener("input", pintar);
  input.addEventListener("blur", () => setTimeout(cerrar, 120));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, resultados.length - 1); marcar(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); marcar(); e.preventDefault(); }
    else if (e.key === "Enter") { ir(sel); e.preventDefault(); }
    else if (e.key === "Escape") { cerrar(); input.blur(); }
  });
  caja.addEventListener("pointerdown", (e) => {
    const li = e.target.closest("li[data-i]");
    if (li) { e.preventDefault(); ir(Number(li.dataset.i)); }
  });
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.focus(); }
  });
}

/* ── Arranque: animación una vez al día ── */
function arranque() {
  const hoy = hoyISO();
  if (guardado.leer("gos_arranque") === hoy || matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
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

/* ── Inicio ── */
async function iniciar() {
  await Promise.all([cargarDatos(), arranque()]);
  V.siCambia(pintarBarra);
  siCambianGlobos(pintarGlobos);
  $('meta[name="theme-color"]').content = document.documentElement.dataset.theme === "dark" ? "#0a0c18" : "#e9ecf5";
  pintarEscritorio();
  pintarGlobos();
  revisarEmergencia().catch((e) => console.warn("Avisos:", e));
  addEventListener("resize", recolocar);
  avisarMasIconos();
  reloj();
  buscador();
  $("#tb-home").addEventListener("click", ventanaSemana);
  $("#tb-ordenar").addEventListener("click", ordenarIconos);
  $("#tb-cookies").addEventListener("click", ventanaCookies);
  $("#tb-theme").addEventListener("click", cambiarTema);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && document.activeElement?.id !== "search") V.cerrarModal(); });

  ventanaSemana();
  if (!guardado.leer("gos_bienvenida")) ventanaBienvenida();
}

iniciar();

/* App instalable y sin conexión: el «service worker» guarda una copia de la web (ver sw.js). */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch((e) => console.warn("Sin modo sin conexión:", e)));
}
