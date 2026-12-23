/* Sonidos de la Guarida: apagados hasta que cada persona los active en el Panel de control (con su volumen).
   Los archivos están en sonidos/ y se llaman con el número de su situación. Salen de los originales de
   PROYECTOS_TOOLS/GuaridaOS_Assets/sonidos con convertir.py, que también iguala el volumen entre ellos.
   Para usar uno: sonar("abrir"). Con los sonidos apagados no se descarga ni suena nada.
   El navegador no deja sonar nada hasta que la persona pulsa algo: lo que toque antes se queda mudo.
   Se guarda en gos_sonidos: { activo, volumen } (volumen de 0 a 100). */
import { guardado } from "./util.js";

const CLAVE = "gos_sonidos";
const ARCHIVO = {
  abrir: "1", cerrar: "2", minimizar: "3", logro: "4", asistente: "5", activar: "6", maximizar: "7", elegir: "8",
  hecho: "9", error: "10", tema: "11_12", personaje: "11_12", soltar: "13", confeti: "14", ordenar: "15", moneda: "moneda", rugido: "rugido",
};

const leer = () => {
  const g = guardado.leer(CLAVE, {}) || {};
  return { activo: g.activo === true, volumen: Number.isFinite(g.volumen) ? Math.min(100, Math.max(0, Math.round(g.volumen))) : 60 };
};
let estado = leer();
export const leerSonidos = () => ({ ...estado });

let ctx = null, salida = null;
const bajados = new Map();    // archivo -> promesa con sus bytes
const listos = new Map();     // archivo -> promesa con el sonido ya preparado
const ultimo = { cuando: -1e9, archivo: "" };

const bajar = (a) => {
  if (!bajados.has(a)) bajados.set(a, fetch(`sonidos/${a}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch((e) => { bajados.delete(a); throw e; }));
  return bajados.get(a);
};
const bajarTodos = () => Object.values(ARCHIVO).forEach((a) => bajar(a).catch(() => {}));
const preparar = (a) => {
  if (!listos.has(a)) listos.set(a, bajar(a).then((b) => ctx.decodeAudioData(b.slice(0))).catch((e) => { listos.delete(a); throw e; }));
  return listos.get(a);
};
/* La curva al cuadrado hace que el control de volumen suene parejo de un extremo a otro. */
const nivel = () => (estado.volumen / 100) ** 2 * 1.6;

export async function sonar(nombre) {
  const a = ARCHIVO[nombre], ahora = performance.now();
  if (!a || !estado.activo || !estado.volumen || document.hidden || navigator.userActivation?.hasBeenActive === false) return;
  if (nombre === "asistente" && ahora - ultimo.cuando < 250) return;                // si ya suena otra cosa (cambiar de asistente), no habla encima
  if (a === ultimo.archivo && ahora - ultimo.cuando < 60) return;                   // el mismo, dos veces a la vez
  ultimo.cuando = ahora;
  ultimo.archivo = a;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      salida = ctx.createGain();
      salida.connect(ctx.destination);
    }
    if (ctx.state !== "running") await ctx.resume();
    const b = await preparar(a);
    if (performance.now() - ahora > 1200 || !estado.activo) return;                 // ha tardado demasiado: ya no viene a cuento
    salida.gain.value = nivel();
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(salida);
    s.start();
  } catch (e) { console.warn("Sonido:", nombre, e); }
}

export function cambiarSonidos(cambios) {
  estado = { ...estado, ...cambios };
  guardado.escribir(CLAVE, estado);
  if (salida) salida.gain.value = nivel();
  if (cambios.activo) { bajarTodos(); sonar("activar"); }
}

/* «Elegir algo» suena igual en todas las ventanas: fondos, colores, símbolos, filtros, pestañas y listas para ordenar. */
const ELEGIR = "[data-fondo], [data-barra], [data-color], [data-simbolo], [data-filtro], [data-tag], [data-tab], [data-orden], [data-letra], [data-ajuste], [data-seccion], #fondo-movimiento";
document.addEventListener("click", (e) => { if (e.isTrusted && e.target.closest?.(ELEGIR)) sonar("elegir"); }, true);
document.addEventListener("change", (e) => { if (e.isTrusted && e.target.matches?.("select")) sonar("elegir"); }, true);
if (estado.activo) bajarTodos();
