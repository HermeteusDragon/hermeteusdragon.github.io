/* Códigos que salen en los vídeos y desbloquean premios: fondos de pantalla, bordes de la barra y símbolos de perfil.
   Los premios están cifrados en premios/*.bin y el propio código es la llave: aquí no hay ninguna lista de códigos ni de premios.
   Del código salen (PBKDF2) el nombre del archivo y la llave que lo abre (AES-GCM). Un código que no existe apunta a un archivo que no está.
   Los archivos los crea un programa aparte, que no está en este repositorio.
   Se guarda solo en este dispositivo (clave gos_codigos) y viaja al exportar el perfil: { archivo: "llave:premio-id" }.
   Cada premio tiene un archivo pequeño (nombre y miniatura) y los fondos, otro acabado en «-g» con las imágenes grandes. Al entrar solo se abren
   los premios que se están usando; el resto, al abrir una ventana que los enseña (cargarPremios). Así da igual tener 5 que 200. */
import { guardado } from "./util.js";
import { LOCAL } from "./idioma.js";

const CLAVE = "gos_codigos";
/* Si se cambia algo de aquí, dejan de funcionar todos los códigos ya publicados. */
const LETRAS = /^[A-HJKMNP-Z2-9]+$/, SAL = "GuaridaOS/codigos/v1", VUELTAS = 300000, MARCA = "GOSP1";
export const LARGO = 12;
const IMAGEN_OK = /^image\/(webp|png|jpeg)$/;
const COLOR = /^#[0-9a-f]{6}$/i, DEGRADADO = /^#[0-9a-f]{6}( \d{1,3}%)?(, #[0-9a-f]{6}( \d{1,3}%)?){1,6}$/i, DIBUJO = /^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]{5,4000}$/;
/* Así se llaman por dentro los premios: «premio-» y el nombre de su carpeta. */
export const esPremio = (id) => typeof id === "string" && /^premio-[a-z0-9-]{1,30}$/.test(id);

const hex = (b) => Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
const aBase64 = (b) => btoa(String.fromCharCode(...b));
const deBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/* Mayúsculas y sin guiones ni espacios. */
export const limpiarCodigo = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/* Grupos de cuatro: K7QM-X2RP-9TWD. */
export const conGuiones = (s) => (limpiarCodigo(s).slice(0, LARGO).match(/.{1,4}/g) || []).join("-");

/* ── Lo guardado ── */
export function limpiarCodigos(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return {};
  return Object.fromEntries(Object.entries(o).filter(([k, v]) => /^[0-9a-f]{32}$/.test(k) && typeof v === "string" && /^[A-Za-z0-9+/]{43}=(:premio-[a-z0-9-]{1,30})?$/.test(v)).slice(0, 1000));
}
export const leerCodigos = () => limpiarCodigos(guardado.leer(CLAVE));
export const cuantosPremios = () => Object.keys(leerCodigos()).length;
const llaveDe = (v) => v.split(":")[0], idDe = (v) => v.split(":")[1];

/* Quien quiera enterarse de los cambios (las ventanas abiertas y el escritorio). */
const oyentes = new Set();
export const siCambianCodigos = (f) => oyentes.add(f);
const avisar = () => oyentes.forEach((f) => f());

/* ── Abrir un premio ── */
const premios = new Map();   // archivo → { id, tipo, nombre, archivo, llave } y, según el tipo: mini, animado e imagenes (al usarlo); borde (como los de personalizar.js); o dibujo (SVG)

/* Los errores llevan .motivo: "no" (no existe), "red" (sin conexión) o "roto". */
const error = (motivo) => Object.assign(new Error(motivo), { motivo });

/* Descarga y descifra un archivo de premios/: { d: sus datos, imagenes: { nombre: dirección } }. */
async function descifrar(nombre, llave) {
  let r;
  try { r = await fetch(`premios/${nombre}.bin`); } catch { throw error("red"); }
  if (r.status === 404) throw error("no");
  if (!r.ok) throw error("red");
  const b = new Uint8Array(await r.arrayBuffer()), m = MARCA.length;
  if (new TextDecoder().decode(b.subarray(0, m)) !== MARCA) throw error("red");   // sin conexión, sw.js contesta con la página de inicio
  try {
    const k = await crypto.subtle.importKey("raw", llave, "AES-GCM", false, ["decrypt"]);
    const claro = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(m, m + 12) }, k, b.subarray(m + 12)));
    const largo = new DataView(claro.buffer).getUint32(0, true), d = JSON.parse(new TextDecoder().decode(claro.subarray(4, 4 + largo))), imagenes = {};
    let i = 4 + largo;
    for (const [cual, a] of Object.entries(d.archivos || {})) {
      if (IMAGEN_OK.test(a.tipo)) imagenes[cual] = URL.createObjectURL(new Blob([claro.subarray(i, i + a.bytes)], { type: a.tipo }));
      i += a.bytes;
    }
    return { d, imagenes };
  } catch { throw error("roto"); }
}

async function abrir(archivo, llave) {
  if (premios.has(archivo)) return premios.get(archivo);
  const { d, imagenes } = await descifrar(archivo, llave);
  const p = { id: `premio-${d.id}`, tipo: d.tipo, nombre: LOCAL.startsWith("en") ? d.nombre_en : d.nombre, archivo, llave };
  if (p.tipo === "fondo" && imagenes.mini) Object.assign(p, { mini: imagenes.mini, animado: d.animado === true });
  if (p.tipo === "borde" && COLOR.test(d.noche) && COLOR.test(d.dia) && DEGRADADO.test(d.degradado_noche) && DEGRADADO.test(d.degradado_dia)) p.borde = [d.nombre, d.nombre_en, d.noche, d.dia, d.degradado_noche, d.degradado_dia];
  if (p.tipo === "simbolo" && DIBUJO.test(d.dibujo)) p.dibujo = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d.dibujo}"/></svg>`;
  if (!esPremio(p.id) || !(p.mini || p.borde || p.dibujo)) throw error("roto");
  if (premios.has(archivo)) return premios.get(archivo);   // se ha abierto dos veces a la vez
  premios.set(archivo, p);
  return p;
}

/* Las imágenes grandes de un fondo, la primera vez que se usa. */
function abrirImagenes(p) {
  return p.pidiendo ||= descifrar(`${p.archivo}-g`, p.llave).then((x) => { if (x.imagenes.pc) p.imagenes = x.imagenes; else throw error("roto"); })
    .catch((e) => { p.fallo = true; console.warn("No se ha podido abrir un fondo:", e.motivo); }).finally(() => { p.pidiendo = null; });
}

/* Canjea un código. Devuelve { premio, repetido } o lanza un error con .motivo: "forma", "no", "red", "roto", "navegador" o "sitio". */
export async function canjear(texto) {
  const codigo = limpiarCodigo(texto);
  if (codigo.length !== LARGO || !LETRAS.test(codigo)) throw error("forma");
  if (!globalThis.crypto?.subtle) throw error("navegador");
  const te = new TextEncoder(), base = await crypto.subtle.importKey("raw", te.encode(codigo), "PBKDF2", false, ["deriveBits"]);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt: te.encode(SAL), iterations: VUELTAS }, base, 384));
  const archivo = hex(b.subarray(0, 16)), llave = b.subarray(16);
  const buena = aBase64(llave), repetido = llaveDe(leerCodigos()[archivo] || "") === buena, ganado = await abrir(archivo, llave);
  if (!repetido) {   // nuevo, o guardado con una llave estropeada (un perfil importado a medias)
    guardado.escribir(CLAVE, { ...leerCodigos(), [archivo]: `${buena}:${ganado.id}` });
    if (llaveDe(leerCodigos()[archivo] || "") !== buena) throw error("sitio");
    avisar();
  }
  return { premio: ganado, repetido };
}

/* Abre los premios ya canjeados: todos o, si se dan sus ids, solo esos (y las imágenes grandes del fondo).
   Los que fallen (sin conexión, por ejemplo) se quedan guardados para la próxima vez. */
export async function cargarPremios(ids = null) {
  if (!globalThis.crypto?.subtle) return;
  const cola = Object.entries(leerCodigos()).filter(([a, v]) => !premios.has(a) && (!ids || !idDe(v) || ids.includes(idDe(v))));
  const turno = async () => {
    for (let x; (x = cola.shift());) await abrir(x[0], deBase64(llaveDe(x[1]))).catch((e) => console.warn("No se ha podido abrir un premio:", e.motivo));
  };
  const habia = cola.length;
  await Promise.all(Array.from({ length: 8 }, turno));   // de ocho en ocho
  if (ids) await Promise.all(misPremios().filter((p) => p.mini && !p.imagenes && ids.includes(p.id)).map(abrirImagenes));
  if (habia) avisar();
}

/* Los premios de quien visita que ya están abiertos, en el orden en que los canjeó. */
export const misPremios = () => Object.keys(leerCodigos()).map((a) => premios.get(a)).filter(Boolean);

export const premio = (id) => (esPremio(id) && misPremios().find((p) => p.id === id)) || null;

/* Las imágenes de un fondo premiado, según el modo. Si es animado, con los cinco fotogramas de cada orientación.
   null: no se tiene o no se ha podido abrir. undefined: se está abriendo (al terminar avisa con siCambianCodigos). */
export function imagenesDe(id, dia) {
  const p = premio(id), i = p?.imagenes;
  if (!p?.mini) return null;
  if (!i) {
    if (p.fallo) { p.fallo = false; return null; }   // la próxima vez se intenta de nuevo
    abrirImagenes(p).then(avisar);
    return undefined;
  }
  if (i.pc_1) return { cuadros: { pc: [i.pc, i.pc_1, i.pc_2, i.pc_3, i.pc_4], movil: [i.movil, i.movil_1, i.movil_2, i.movil_3, i.movil_4] } };
  return { pc: (dia && i.pc_dia) || i.pc, movil: (dia && (i.movil_dia || i.pc_dia)) || i.movil || i.pc };
}

/* Une lo importado con lo de aquí: no se pierde ningún premio. */
export function unirCodigos(otros) {
  guardado.escribir(CLAVE, { ...limpiarCodigos(otros), ...leerCodigos() });
  avisar();
  return cargarPremios();
}
