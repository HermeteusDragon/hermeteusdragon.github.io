/* DragonCore: el terminal simulado de la Guarida (menú contextual del escritorio).
   No ejecuta código: solo entiende los comandos de COMANDOS y todo se escribe como texto. No guarda nada. */
import * as V from "./ventanas.js";
import { sinAcentos, datos, guardado, hoyISO, diaCorto, eventosOrdenados } from "./util.js";
import { t, LOCAL, idioma } from "./idioma.js";
import { leerPerfil } from "./perfil.js";
import { ponerTema, leerFondo, guardarFondo, misFondos, repintarPersonalizar } from "./personalizar.js";
import { videosDe, ventanaCanal } from "./canales.js";
import { ventanaCalendario } from "./calendario.js";
import { canjear, cargarPremios } from "./codigos.js";
import { MOTIVOS } from "./canjear.js";
import { PERSONAJES, personajeActual, cambiarPersonaje, rugir } from "./asistente.js";
import { ventanaCarne } from "./carne.js";
import { ESCENAS } from "./aventura.js";
import { pocoMovimiento } from "./ajustes.js";
import { saldo } from "./monedas.js";
import { logrosConseguidos, totalLogros } from "./logros.js";
import { sonar, leerSonidos } from "./sonidos.js";

const PROMPT = "GuaridaOS:\\>";
const TOPE = 400;      // líneas que se guardan en pantalla

const CLAVE_COLOR = "gos_dragoncore";
const COLORES = {   // [nombre, nombre en inglés, color]
  blanco: ["blanco", "white", "#d6dcf5"], verde: ["verde", "green", "#6ee7a0"], ambar: ["ambar", "amber", "#ffcb6b"],
  cian: ["cian", "cyan", "#6fd8ff"], rosa: ["rosa", "pink", "#ff9ad5"], morado: ["morado", "purple", "#bba6ff"],
};
const colorActual = () => { const k = guardado.leer(CLAVE_COLOR); return Object.hasOwn(COLORES, k) ? k : "blanco"; };
const azar = (n) => Math.floor(Math.random() * n);
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const canales = () => Object.keys(datos.canales).filter((c) => !c.startsWith("_"));   // sin la nota «_ayuda» del archivo
const nombre = (a) => sinAcentos(a.nombre);
/* Encuentra algo por su nombre: exacto, por el principio o por una parte. */
const porNombre = (lista, q) => { const b = sinAcentos(q); return lista.find((y) => y.id === b || nombre(y) === b) || lista.find((y) => nombre(y).startsWith(b)) || lista.find((y) => nombre(y).includes(b)); };
const asistentes = () => Object.entries(PERSONAJES).map(([id, p]) => ({ id, nombre: t(...p.nombre) }));

/* El número de versión de la Guarida: el de sw.js (VERSION), para no tenerlo escrito en dos sitios.
   Sin conexión, el de la copia guardada en el navegador. null si no se puede saber. */
async function version() {
  const numero = (s) => /gos-v(\d+)/.exec(s)?.[1] || null;
  try { const r = await fetch("sw.js", { cache: "no-cache" }), n = r.ok && numero(await r.text()); if (n) return n; } catch { /* sin conexión */ }
  try { return numero((await caches.keys()).join(" ")); } catch { return null; }
}

/* El dragón de dragonfetch: el dibujo del asistente (primer fotograma), pasado a letras de colores. */
async function dragonDeLetras() {
  const img = new Image();
  img.src = PERSONAJES.dragon.hoja;
  await img.decode();
  const N = 32, c = document.createElement("canvas"), pre = document.createElement("pre");
  c.width = c.height = N;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, img.height, img.height, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data;
  pre.className = "dc-dibujo";
  pre.setAttribute("aria-hidden", "true");
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4;
      if (d[k + 3] < 110) { pre.append(" "); continue; }
      const s = document.createElement("span"), luz = Math.max(d[k], d[k + 1], d[k + 2]), mas = Math.max(1, 90 / Math.max(luz, 1));   // lo casi negro se aclara para que se vea
      const rgb = [0, 1, 2].map((n) => Math.min(255, Math.round(d[k + n] * mas))).join(" ");
      s.style.cssText = `color:rgb(${rgb});background:rgb(${rgb} / .5)`;   // un poco de fondo, para que se reconozca el dibujo
      s.textContent = "GUARIDAOS"[(x + y) % 9];
      pre.append(s);
    }
    pre.append("\n");
  }
  return pre;
}

function abrirJuego(j, x) { x.decir(t(`Abriendo ${j.nombre}…`, `Opening ${j.nombre}…`), "bien"); j.abrir(); }

/* Lluvia de runas encima del terminal, hasta que se pulsa una tecla o la pantalla. */
const RUNAS = Array.from("ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ");
const lluvia = (x) => new Promise((ok) => {
  const lienzo = document.createElement("canvas"), v = x.caja.closest(".win");
  lienzo.className = "dc-matrix";
  lienzo.setAttribute("aria-hidden", "true");
  v.append(lienzo);
  const g = lienzo.getContext("2d"), T = 18, gotas = [];
  /* Ocupa todo el terminal, también al maximizar o estirar la ventana. Cambiar el tamaño borra el lienzo: se copia lo que había. */
  const medir = () => {
    const w = x.caja.offsetWidth, h = x.caja.offsetHeight;
    if (!w || !h || (w === lienzo.width && h === lienzo.height)) return;   // minimizada, o sin cambios
    const antes = lienzo.width && lienzo.height ? g.getImageData(0, 0, lienzo.width, lienzo.height) : null;
    lienzo.style.top = x.caja.offsetTop + "px";
    lienzo.style.height = h + "px";
    lienzo.width = w;
    lienzo.height = h;
    if (antes) g.putImageData(antes, 0, 0);
    g.font = `${T - 2}px "Segoe UI Historic", "Noto Sans Runic", sans-serif`;
    gotas.length = Math.min(gotas.length, Math.ceil(w / T));
    while (gotas.length < Math.ceil(w / T)) gotas.push(-azar(30));
  };
  medir();
  const reloj = setInterval(() => {
    if (!lienzo.isConnected) return fin();
    medir();
    g.fillStyle = "rgb(8 10 20 / .16)";
    g.fillRect(0, 0, lienzo.width, lienzo.height);
    gotas.forEach((y, i) => {
      g.fillStyle = Math.random() < .08 ? "#fff" : "#5fe0b0";
      g.fillText(RUNAS[azar(RUNAS.length)], i * T, y * T);
      gotas[i] = y * T > lienzo.height && Math.random() > .95 ? 0 : y + 1;
    });
  }, 60);
  const tecla = (e) => { e.preventDefault(); e.stopPropagation(); fin(); };
  function fin() { clearInterval(reloj); removeEventListener("keydown", tecla, true); lienzo.remove(); ok(); }
  // En el siguiente turno: el Intro que ha escrito «matrix» no cuenta.
  setTimeout(() => addEventListener("keydown", tecla, true), 0);
  lienzo.addEventListener("click", (e) => { e.stopPropagation(); fin(); });
});

/* Un comando: { n: [nombre en español, en inglés, …otros], g, uso, que, secreto, args(x) para completar con Tab, hacer(texto, x) }.
   Los dos idiomas valen siempre. g: grupo de la ayuda; los secretos no salen en la ayuda ni con Tab.
   hacer devuelve false si algo va mal; puede ser async (mientras, no se aceptan más comandos). x trae:
   decir(texto, clase, segunda columna) · nodo(elemento) · limpiar() · cerrar() · apps · indice() · juegos() · caja ·
   opciones([funciones], [{ nombre, abrir }]): lo que hace escribir 1, 2, 3… o, si se dan, uno de esos nombres · jugar(f): lo que se escriba va a f hasta que devuelva true (o se escriba salir). */
const GRUPOS = { guarida: t("La Guarida", "The den"), ajustes: t("Ajustes", "Settings"), diversion: t("Diversión", "Fun"), terminal: "DragonCore" };
const COMANDOS = [
  { g: "terminal", n: ["ayuda", "help", "?"], que: t("Enseña esta lista", "Shows this list"), hacer: (_, x) => {
    for (const [g, titulo] of Object.entries(GRUPOS)) {
      x.decir(titulo, "grupo");
      COMANDOS.filter((c) => c.g === g && !c.secreto).forEach((c) => x.decir(`${t(c.n[0], c.n[1])} ${c.uso || ""}`.trim(), "fila", c.que));
    }
    x.decir(t("Tab completa la palabra y las flechas ↑ ↓ repiten lo que ya has escrito.", "Tab completes the word and the ↑ ↓ arrows bring back what you've typed."), "tenue");
  } },
  { g: "guarida", n: ["dir", "ls"], que: t("Lista las aplicaciones", "Lists the apps"), hacer: (_, x) => {
    x.decir(t(" Contenido de GuaridaOS:\\", " Contents of GuaridaOS:\\"), "tenue");
    x.apps.forEach((a) => x.decir(`  <APP>  ${a.nombre}`));
    x.decir(t(`  ${x.apps.length} aplicaciones`, `  ${x.apps.length} apps`), "tenue");
  } },
  { g: "guarida", n: ["abrir", "open", "start"], uso: "<app>", que: t("Abre una aplicación", "Opens an app"), args: (x) => x.apps.map(nombre), hacer: (q, x) => {
    if (!q) { x.decir(t("¿Qué abro? Por ejemplo: abrir bazar", "Open what? For example: open bazaar"), "mal"); return false; }
    const a = porNombre(x.apps, q);
    if (!a) { x.decir(t(`No encuentro «${q}». Escribe dir para ver las aplicaciones.`, `Can't find “${q}”. Type dir to see the apps.`), "mal"); return false; }
    x.decir(t(`Abriendo ${a.nombre}…`, `Opening ${a.nombre}…`), "bien");
    a.abrir();
  } },
  { g: "guarida", n: ["videos", "videos"], uso: canales, que: t("Los últimos vídeos", "The latest videos"), args: canales, hacer: (q, x) => {
    const b = sinAcentos(q), van = b ? canales().filter((c) => c === b) : canales();
    if (!van.length) { x.decir(t(`No conozco ese canal. Prueba: ${canales().join(" o ")}`, `I don't know that channel. Try: ${canales().join(" or ")}`), "mal"); return false; }
    van.forEach((c) => {
      x.decir(datos.canales[c].nombre || c, "bien");
      const v = videosDe(c).slice(0, 5);
      v.forEach((y) => x.decir(`  ${new Date(y.fecha).toLocaleDateString(LOCAL, { day: "2-digit", month: "2-digit", year: "2-digit" })}  ${y.titulo}`));
      if (!v.length) x.decir(t("  Sin vídeos por ahora.", "  No videos for now."), "tenue");
    });
  } },
  { g: "guarida", n: ["quien", "whoami"], que: t("Quién eres", "Who you are"), hacer: (_, x) => {
    const p = leerPerfil();
    x.decir(p?.nombre || t("Visitante sin nombre. Crea tu perfil con: abrir perfil", "Nameless visitor. Create your profile with: open profile"));
  } },
  { g: "guarida", n: ["monedas", "coins"], que: t("Tus monedas y logros", "Your coins and achievements"), hacer: (_, x) => {
    x.decir(t(`Monedas: ${saldo()}`, `Coins: ${saldo()}`));
    x.decir(t(`Logros:  ${logrosConseguidos()} de ${totalLogros()}`, `Achievements: ${logrosConseguidos()} of ${totalLogros()}`));
  } },
  { g: "ajustes", n: ["tema", "theme"], uso: () => t(["noche", "dia", "auto"], ["night", "day", "auto"]), que: t("Cambia el modo", "Changes the mode"), args: () => t(["noche", "dia", "auto"], ["night", "day", "auto"]), hacer: (q, x) => {
    const m = { noche: "dark", night: "dark", dia: "light", day: "light", auto: "auto" }, k = sinAcentos(q);
    if (!Object.hasOwn(m, k)) { x.decir(t("Escribe: tema noche, tema dia o tema auto", "Type: theme night, theme day or theme auto"), "mal"); return false; }
    ponerTema(m[k]);
    x.decir(t("Hecho.", "Done."), "bien");
  } },
  { g: "guarida", n: ["perfil", "profile"], que: t("Tu carné, para verlo o descargarlo", "Your identity card, to see or download"), hacer: (_, x) => { x.decir(t("Abriendo tu carné…", "Opening your card…"), "bien"); ventanaCarne(); } },
  { g: "guarida", n: ["buscar", "search", "find"], uso: t("<texto>", "<text>"), que: t("Busca en toda la Guarida", "Searches the whole den"), hacer: (q, x) => {
    const palabras = sinAcentos(q).split(/\s+/).filter(Boolean);
    if (!palabras.length) { x.decir(t("¿Qué busco? Por ejemplo: buscar minecraft", "Search for what? For example: search minecraft"), "mal"); return false; }
    const van = x.indice().filter((r) => palabras.every((p) => r.k.includes(p))), ver = van.slice(0, 9);
    if (!ver.length) { x.decir(t("No encuentro nada con eso.", "I can't find anything for that."), "mal"); return false; }
    ver.forEach((r, i) => x.decir(`  ${i + 1}  ${r.t}  [${r.tipo}]`));
    x.decir((van.length > ver.length ? t(`Y ${van.length - ver.length} más. `, `And ${van.length - ver.length} more. `) : "") + t("Escribe el número para abrirlo.", "Type the number to open it."), "tenue");
    x.opciones(ver.map((r) => r.ir));
  } },
  { g: "guarida", n: ["proximo", "next"], que: t("El siguiente evento del calendario", "The next calendar event"), hacer: (_, x) => {
    const e = eventosOrdenados().find((y) => y.fecha >= hoyISO());
    if (!e) return x.decir(t("No hay nada apuntado por ahora.", "Nothing scheduled for now."), "tenue");
    x.decir(`${diaCorto(e.fecha)}${e.hora ? ` · ${e.hora}` : ""} · ${e.titulo}`, "bien");
    x.decir(t("Escribe 1 para verlo en el calendario.", "Type 1 to see it in the calendar."), "tenue");
    x.opciones([() => ventanaCalendario(e.fecha)]);
  } },
  { g: "guarida", n: ["sorpresa", "surprise"], que: t("Un vídeo al azar", "A random video"), hacer: (_, x) => {
    const todos = canales().flatMap((canal) => videosDe(canal).map((v) => ({ ...v, canal })));
    if (!todos.length) { x.decir(t("Ahora no tengo vídeos que proponerte.", "I have no videos to suggest right now."), "mal"); return false; }
    const v = todos[azar(todos.length)];
    x.decir(v.titulo, "bien");
    x.decir(t(`${datos.canales[v.canal].nombre}. Escribe 1 para abrirlo, o sorpresa para otro.`, `${datos.canales[v.canal].nombre}. Type 1 to open it, or surprise for another.`), "tenue");
    x.opciones([() => ventanaCanal(v.canal, v.id)]);
  } },
  { g: "guarida", n: ["canjear", "redeem"], uso: t("<codigo>", "<code>"), que: t("Canjea un código de un vídeo", "Redeems a code from a video"), hacer: async (q, x) => {
    if (!q) { x.decir(t("Escribe el código detrás: canjear XXXX-XXXX-XXXX", "Type the code after it: redeem XXXX-XXXX-XXXX"), "mal"); return false; }
    x.decir(t("Comprobando…", "Checking…"), "tenue");
    try {
      const { premio, repetido } = await canjear(q);
      if (!repetido) sonar("logro");
      x.decir(repetido ? t(`Ese código ya lo tenías: «${premio.nombre}».`, `You already had that code: “${premio.nombre}”.`) : t(`¡Premio desbloqueado! «${premio.nombre}» ya es tuyo.`, `Reward unlocked! “${premio.nombre}” is yours.`), "bien");
      x.decir(t("Lo tienes en: abrir codigos", "Find it with: open codes"), "tenue");
    } catch (e) { x.decir(MOTIVOS[e.motivo] || MOTIVOS.red, "mal"); return false; }
  } },
  { g: "ajustes", n: ["fondo", "wallpaper"], uso: t("<nombre>", "<name>"), que: t("Cambia el fondo de pantalla", "Changes the wallpaper"), args: () => misFondos().map(nombre), hacer: async (q, x) => {
    await cargarPremios();
    const todos = misFondos();
    if (!q) { x.decir(t("Tus fondos:", "Your wallpapers:"), "tenue"); todos.forEach((f) => x.decir(`  ${f.id === leerFondo().elegido ? "*" : " "} ${f.nombre}`)); return; }
    const f = porNombre(todos, q);
    if (!f) { x.decir(t(`No tienes ningún fondo «${q}». Escribe fondo para ver los tuyos.`, `You have no “${q}” wallpaper. Type wallpaper to see yours.`), "mal"); return false; }
    if (!guardarFondo({ ...leerFondo(), elegido: f.id })) { x.decir(MOTIVOS.sitio, "mal"); return false; }
    sonar("elegir");
    repintarPersonalizar();
    x.decir(t(`Fondo: ${f.nombre}.`, `Wallpaper: ${f.nombre}.`), "bien");
  } },
  { g: "ajustes", n: ["asistente", "assistant"], uso: t("<nombre>", "<name>"), que: t("Cambia de asistente", "Changes your assistant"), args: () => asistentes().map(nombre), hacer: (q, x) => {
    const a = q && porNombre(asistentes(), q);
    if (!a) { x.decir(t("Puedes elegir: ", "You can choose: ") + asistentes().map(nombre).join(", "), q ? "mal" : ""); return q ? false : undefined; }
    if (a.id === personajeActual()) return x.decir(t(`${a.nombre} ya te está ayudando.`, `${a.nombre} is already helping you.`));
    cambiarPersonaje(a.id);
    repintarPersonalizar();
    x.decir(t(`Ahora te ayuda: ${a.nombre}.`, `Now helping you: ${a.nombre}.`), "bien");
  } },
  { g: "ajustes", n: ["color", "color", "colour"], uso: () => Object.values(COLORES).map((c) => t(c[0], c[1])), que: t("Cambia el color de las letras", "Changes the text colour"), args: () => Object.values(COLORES).map((c) => t(c[0], c[1])), hacer: (q, x) => {
    const k = Object.keys(COLORES).find((y) => COLORES[y].slice(0, 2).includes(sinAcentos(q)));
    if (!k) { x.decir(t("Puedes elegir: ", "You can choose: ") + Object.values(COLORES).map((c) => t(c[0], c[1])).join(", "), q ? "mal" : ""); return q ? false : undefined; }
    guardado.escribir(CLAVE_COLOR, k);
    x.caja.style.setProperty("--dc", COLORES[k][2]);
    x.decir(t("Así se ve ahora.", "This is how it looks now."));
  } },
  { g: "diversion", n: ["juegos", "games", "jugar", "play"], uso: t("<nombre>", "<name>"), que: t("Los juegos de Zona juegos, para jugar", "The Game zone games, ready to play"), args: (x) => x.juegos().map(nombre), hacer: (q, x) => {
    const todos = x.juegos();
    if (q) {
      const j = porNombre(todos, q);
      if (!j) { x.decir(t(`No encuentro el juego «${q}». Escribe juegos para ver la lista.`, `Can't find the game “${q}”. Type games to see the list.`), "mal"); return false; }
      return abrirJuego(j, x);
    }
    if (!todos.length) return x.decir(t("Ahora mismo no hay juegos.", "There are no games right now."), "tenue");
    todos.forEach((j, i) => x.decir(`  ${String(i + 1).padStart(2)}  ${j.nombre}`));
    x.decir(t("Escribe el nombre del juego, o su número, para jugar.", "Type the game's name, or its number, to play."), "tenue");
    x.opciones(todos.map((j) => () => abrirJuego(j, x)), todos);
  } },
  { g: "diversion", n: ["dragonfetch", "dragonfetch"], que: t("Un dragón de letras y tus datos", "A dragon made of letters and your details"), hacer: async (_, x) => {
    await cargarPremios([leerFondo().elegido]);
    const v = await version(), caja = document.createElement("div"), dl = document.createElement("dl");
    caja.className = "dc-fetch";
    [[t("Nombre", "Name"), leerPerfil()?.nombre || t("Visitante", "Visitor")], [t("Sistema", "System"), "GuaridaOS" + (v ? ` v${v}` : "")], [t("Monedas", "Coins"), saldo()],
      [t("Logros", "Achievements"), t(`${logrosConseguidos()} de ${totalLogros()}`, `${logrosConseguidos()} of ${totalLogros()}`)],
      [t("Fondo", "Wallpaper"), misFondos().find((f) => f.id === leerFondo().elegido)?.nombre || "?"],
      [t("Asistente", "Assistant"), t(...PERSONAJES[personajeActual()].nombre)],
      [t("Modo", "Mode"), document.documentElement.dataset.theme === "light" ? t("Día", "Day") : t("Noche", "Night")], [t("Idioma", "Language"), idioma === "en" ? "English" : "Español"],
    ].forEach(([a, b]) => { const dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = a; dd.textContent = b; dl.append(dt, dd); });
    const dragon = await dragonDeLetras().catch(() => null);
    if (dragon) caja.append(dragon);
    caja.append(dl);
    x.nodo(caja);
  } },
  { g: "diversion", n: ["escanear", "scan"], que: t("Busca intrusos en la guarida", "Looks for intruders in the den"), hacer: async (_, x) => {
    x.decir(t("Buscando intrusos…", "Looking for intruders…"), "tenue");
    for (const a of x.apps.slice(0, 9)) { await espera(260); x.decir(`  ${a.nombre}`, "fila", t("limpio", "clean")); }
    await espera(700);
    x.decir([t("1 goblin encontrado. Dice que solo estaba mirando.", "1 goblin found. He says he was just looking."), t("1 slime encontrado debajo de la barra de tareas. Se queda.", "1 slime found under the taskbar. It's staying."),
      t("1 polilla encontrada junto a la luz del modo día.", "1 moth found near the day mode light."), t("0 intrusos. El dragón está casi decepcionado.", "0 intruders. The dragon is almost disappointed.")][azar(4)], "bien");
  } },
  { g: "diversion", n: ["matrix", "matrix"], que: t("Lluvia de runas", "Rune rain"), hacer: async (_, x) => {
    if (pocoMovimiento()) return x.decir(t("Tienes las animaciones reducidas, así que hoy no llueven runas.", "You have animations reduced, so no rune rain today."), "tenue");
    await lluvia(x);
    x.decir(t("Ha escampado.", "The rain has stopped."), "tenue");
  } },
  { g: "diversion", n: ["dado", "dice", "roll"], uso: t("<caras>", "<sides>"), que: t("Tira un dado (de 6 si no dices nada)", "Rolls a die (6 sides by default)"), hacer: (q, x) => {
    const n = q ? Number(q.replace(/^d/i, "")) : 6;
    if (!Number.isInteger(n) || n < 2 || n > 1000) { x.decir(t("Dime un número de caras entre 2 y 1000.", "Give me a number of sides between 2 and 1000."), "mal"); return false; }
    const r = 1 + azar(n);
    x.decir(`d${n}: ${r}${r === n ? t("  ¡El máximo!", "  Maximum!") : r === 1 ? t("  Uy.", "  Ouch.") : ""}`, "bien");
  } },
  { g: "diversion", n: ["adivina", "guess"], que: t("Adivina el número del dragón", "Guess the dragon's number"), hacer: (_, x) => {
    const n = 1 + azar(100);
    let van = 0;
    x.decir(t("He pensado un número del 1 al 100. ¿Cuál es? (salir para dejarlo)", "I'm thinking of a number from 1 to 100. Which one? (exit to quit)"), "bien");
    x.jugar((q) => {
      const p = Number(q);
      if (!Number.isInteger(p) || p < 1 || p > 100) { x.decir(t("Escribe un número del 1 al 100.", "Type a number from 1 to 100."), "mal"); return false; }
      van++;
      if (p !== n) { x.decir(p < n ? t("Más alto.", "Higher.") : t("Más bajo.", "Lower.")); return false; }
      sonar("hecho");
      x.decir(van === 1 ? t("¡A la primera! ¿Seguro que no eres un dragón?", "First try! Are you sure you're not a dragon?") : t(`¡Eso es! Era el ${n}. Lo has sacado en ${van} intentos.`, `That's it! It was ${n}. You got it in ${van} tries.`), "bien");
      return true;
    });
  } },
  { g: "diversion", n: ["aventura", "adventure"], que: t("Una mini aventura de texto", "A tiny text adventure"), hacer: (_, x) => {
    let e;
    const ir = (id) => {
      e = ESCENAS[id];
      x.decir(" ");
      x.decir(e.texto);
      e.salidas?.forEach(([texto], i) => x.decir(`  ${i + 1}  ${texto}`, "bien"));
      if (!e.salidas) x.decir(t("Escribe aventura para probar otro camino.", "Type adventure to try another path."), "tenue");
      return !e.salidas;
    };
    ir("inicio");
    x.decir(t("Escribe el número de lo que haces (salir para dejarlo).", "Type the number of what you do (exit to quit)."), "tenue");
    x.jugar((q) => {
      const s = /^\d$/.test(q) && e.salidas[q - 1];
      if (!s) { x.decir(t(`Elige un número del 1 al ${e.salidas.length}.`, `Choose a number from 1 to ${e.salidas.length}.`), "mal"); return false; }
      return ir(s[1]);
    });
  } },
  { secreto: true, n: ["sudo", "sudo"], hacer: (_, x) => { x.decir(t("Aquí solo manda el dragón.", "Only the dragon gives orders here."), "mal"); return false; } },
  { secreto: true, n: ["rugir", "roar"], hacer: (_, x) => {
    const { activo, volumen } = leerSonidos();
    x.decir(rugir() ? t("Has despertado al dragón.", "You've woken the dragon.") : t("Se oye un rugido a lo lejos. Tu asistente está escondido.", "A roar echoes in the distance. Your assistant is hidden."), "bien");
    if (!activo || !volumen) x.decir(t("Para oírlo, activa los sonidos: abrir panel", "To hear it, turn sounds on: open control panel"), "tenue");
  } },
  // De broma: no borra nada.
  { secreto: true, n: ["format", "formatear"], hacer: async (_, x) => {
    x.decir(t("Borrando la Guarida…", "Erasing the den…"), "mal");
    for (const [p, que] of [[12, t("escondiendo las monedas", "hiding the coins")], [38, t("despidiendo al goblin", "firing the goblin")], [71, t("apagando el fuego", "putting out the fire")], [99, t("despertando al dragón", "waking the dragon")]]) { await espera(650); x.decir(`  ${String(p).padStart(3)} %  ${que}`); }
    await espera(1300);
    x.decir(t("El dragón se ha despertado y ha dicho que no. No se ha borrado nada.", "The dragon woke up and said no. Nothing was erased."), "bien");
  } },
  { g: "terminal", n: ["version", "version", "ver"], que: t("La versión de GuaridaOS", "The GuaridaOS version"), hacer: async (_, x) => {
    const v = await version();
    if (!v) { x.decir(t("Ahora no puedo saber la versión. Mira tu conexión.", "I can't tell the version right now. Check your connection."), "mal"); return false; }
    x.decir(t(`GuaridaOS, versión ${v}`, `GuaridaOS, version ${v}`), "bien");
  } },
  { g: "terminal", n: ["fecha", "date", "hora", "time"], que: t("La fecha y la hora", "The date and time"), hacer: (_, x) => x.decir(new Date().toLocaleString(LOCAL, { dateStyle: "full", timeStyle: "short" })) },
  { g: "terminal", n: ["eco", "echo"], uso: t("<texto>", "<text>"), que: t("Repite lo que escribas", "Repeats what you type"), hacer: (q, x) => x.decir(q || " ") },
  { g: "terminal", n: ["limpiar", "clear", "cls"], que: t("Borra la pantalla", "Clears the screen"), hacer: (_, x) => x.limpiar() },
  { g: "terminal", n: ["salir", "exit"], que: t("Cierra DragonCore", "Closes DragonCore"), hacer: (_, x) => x.cerrar() },
];
/* «uso» puede ser una lista (o una función que la da): se enseña como [a|b]. */
for (const c of COMANDOS) if (typeof c.uso === "function") { const f = c.uso; Object.defineProperty(c, "uso", { get: () => `[${f().join("|")}]` }); }
const buscar = (palabra) => COMANDOS.find((c) => c.n.includes(sinAcentos(palabra)));

/* apps: [{ id, nombre, abrir }], todo lo que se puede abrir. indice(): lo que se puede buscar. juegos(): los de Zona juegos, [{ nombre, abrir }] (todo, de js/guarida.js). */
export function ventanaDragonCore(apps, indice, juegos) {
  const el = V.abrir({ id: "dragoncore", titulo: "DragonCore", icono: "terminal", ancho: 680, alto: 440, pintar: (c) => {
    c.classList.add("dragoncore");
    c.innerHTML = `<div class="dc-salida" role="log" aria-label="${t("Respuestas de DragonCore", "DragonCore output")}"></div>
      <form class="dc-linea"><label for="dc-texto"></label><input id="dc-texto" type="text" maxlength="200" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="${t("Escribe un comando", "Type a command")}"></form>`;
    const salida = c.querySelector(".dc-salida"), campo = c.querySelector("input");
    c.querySelector("label").textContent = PROMPT;
    const historial = [];
    let sitio = 0, borrador = "", ocupado = false, juego = null, opciones = [], conNombre = [];
    c.style.setProperty("--dc", COLORES[colorActual()][2]);

    const x = {
      apps, indice, juegos, caja: c,
      opciones: (l, nombres = []) => { opciones = l; conNombre = nombres; },
      jugar: (f) => { juego = f; },
      nodo: (el) => { salida.append(el); abajo(); },
      decir: (texto, clase = "", detalle = "") => {
        const p = document.createElement("div");
        p.className = clase;
        p.textContent = texto;
        if (detalle) { const s = document.createElement("span"); s.textContent = detalle; p.append(" ", s); }
        salida.append(p);
        while (salida.children.length > TOPE) salida.firstChild.remove();
        if (ocupado) abajo();
      },
      limpiar: () => { salida.textContent = ""; },
      cerrar: () => V.cerrar("dragoncore"),
    };
    const poner = (s) => { campo.value = s; campo.setSelectionRange(s.length, s.length); };
    const abajo = () => { c.scrollTop = c.scrollHeight; };

    x.decir("DragonCore [GuaridaOS]", "bien");
    x.decir(t("Escribe ayuda para ver los comandos.", "Type help to see the commands."), "tenue");
    x.decir(" ");

    /* Lo que hace una línea. Devuelve false si algo va mal. */
    const hacer = (linea) => {
      const [palabra] = linea.split(/\s+/, 1), cmd = buscar(palabra);
      if (juego) {
        if (cmd?.n[0] === "salir") { juego = null; x.decir(t("Lo dejamos aquí.", "Let's leave it here."), "tenue"); }
        else if (juego(linea)) juego = null;
        return true;
      }
      if (/^\d{1,2}$/.test(linea) && opciones[linea - 1]) { opciones[linea - 1](); return true; }
      const elegido = !cmd && linea.length > 1 && (porNombre(conNombre, linea) || juegos().find((j) => nombre(j) === sinAcentos(linea)));   // el nombre entero de un juego vale siempre
      if (elegido) { abrirJuego(elegido, x); return true; }
      if (!cmd) { x.decir(t(`«${palabra}» no es un comando de DragonCore. Escribe ayuda.`, `“${palabra}” is not a DragonCore command. Type help.`), "mal"); return false; }
      opciones = conNombre = [];
      return cmd.hacer(linea.slice(palabra.length).trim(), x);
    };
    c.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (ocupado) return;
      const linea = campo.value.trim();
      campo.value = "";
      x.decir(`${PROMPT} ${linea}`, "orden");
      if (linea) {
        if (historial.at(-1) !== linea) historial.push(linea);
        sitio = historial.length;
        borrador = "";
        let r = hacer(linea);
        if (r instanceof Promise) {
          ocupado = true;
          abajo();
          try { r = await r; } catch (err) { console.warn("DragonCore:", err); x.decir(t("Algo ha fallado. Prueba otra vez.", "Something went wrong. Try again."), "mal"); r = false; }
          ocupado = false;
        }
        if (r === false) sonar("error");
      }
      abajo();
    });

    /* Tab: completa el comando o lo que va detrás. Si hay varias opciones, las enseña. Con el campo vacío, Tab pasa al botón siguiente, como siempre. */
    const completar = () => {
      const corte = campo.value.search(/\s/), enComando = corte < 0;
      const trozo = sinAcentos(enComando ? campo.value : campo.value.slice(corte).trimStart());
      const antes = enComando ? "" : campo.value.slice(0, corte) + " ";
      const todas = enComando ? COMANDOS.filter((k) => !k.secreto).map((k) => t(k.n[0], k.n[1])) : buscar(campo.value.slice(0, corte))?.args?.(x) || [];
      const van = todas.filter((o) => o.startsWith(trozo));
      if (!van.length) return;
      if (van.length === 1) return poner(antes + van[0] + (enComando ? " " : ""));
      let comun = van[0];
      while (!van.every((o) => o.startsWith(comun))) comun = comun.slice(0, -1);
      if (comun.length > trozo.length) return poner(antes + comun);
      x.decir(van.join("   "), "tenue");
      abajo();
    };
    campo.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Tab" && !e.shiftKey && campo.value.trim()) { e.preventDefault(); if (!juego && !ocupado) completar(); }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        if (sitio === historial.length) borrador = campo.value;
        sitio = Math.min(historial.length, Math.max(0, sitio + (e.key === "ArrowUp" ? -1 : 1)));
        poner(sitio === historial.length ? borrador : historial[sitio]);
      } else if (e.key.toLowerCase() === "l" && e.ctrlKey) { e.preventDefault(); x.limpiar(); }
    });
    // Un clic en cualquier parte lleva a escribir, salvo si se está seleccionando texto para copiarlo.
    c.addEventListener("click", () => { if (!String(getSelection())) campo.focus({ preventScroll: true }); });
  } });
  el.querySelector("#dc-texto").focus({ preventScroll: true });
}
