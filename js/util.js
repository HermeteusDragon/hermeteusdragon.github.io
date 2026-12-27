/* Utilidades y datos compartidos por todas las partes de GuaridaOS. */
import { t, LOCAL, localizar } from "./idioma.js";
import { leerCalendario } from "./calendario_md.js";

export const $ = (sel) => document.querySelector(sel);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const sinAcentos = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* Almacenamiento local del navegador (claves gos_*). Si el navegador no deja guardar, no pasa nada. */
export const guardado = {
  leer(k, porDefecto = null) { try { const v = localStorage.getItem(k); return v === null ? porDefecto : JSON.parse(v); } catch { return porDefecto; } },
  escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } },
};

/* Fechas en hora local, formato AAAA-MM-DD. */
export const isoLocal = (d) => d.toLocaleDateString("sv-SE");
export const hoyISO = () => isoLocal(new Date());
export const sumarDias = (iso, n) => { const [a, m, d] = iso.split("-").map(Number); return isoLocal(new Date(a, m - 1, d + n)); };

export const abrirFuera = (url) => { if (url) window.open(url, "_blank", "noopener"); };
export const ejemplo = (o) => (o?.ejemplo ? `<span class="example" title="${t("Dato de ejemplo: cámbialo en datos/", "Sample data: change it in datos/")}">${t("EJEMPLO", "SAMPLE")}</span>` : "");

export const NOMBRE_CANAL = { dragon: "Dragon", dreamforge: "Dreamforge" };
export const etiquetaCanal = (c) => (c ? `<span class="tag ${esc(c)}">${esc(NOMBRE_CANAL[c] || c)}</span>` : "");

/* «Hoy», «Mañana» o «Sáb 19» (en inglés, «Today», «Tomorrow» o «Sat 19»). */
export function diaCorto(iso) {
  if (iso === hoyISO()) return t("Hoy", "Today");
  if (iso === sumarDias(hoyISO(), 1)) return t("Mañana", "Tomorrow");
  const [a, m, d] = iso.split("-").map(Number);
  const dia = new Date(a, m - 1, d).toLocaleDateString(LOCAL, { weekday: "short", day: "numeric" });
  return dia.charAt(0).toUpperCase() + dia.slice(1);
}

/* «17 dic 2026» a partir de una fecha ISO con hora (la de YouTube). */
export const fechaLarga = (iso) => new Date(iso).toLocaleDateString(LOCAL, { day: "numeric", month: "short", year: "numeric" });

/* ── Datos: los archivos de datos/ (todos JSON, menos calendario.md, que se escribe a mano) ── */
export const datos = {
  canales: {},
  calendario: { eventos: [], errores: [] },   // sale de calendario.md (js/calendario_md.js)
  recursos: { juegos: [] },
  proyectos: { juegos: [] },
  zona: { juegos: [] },           // juegos de la ventana «Zona juegos»
  videos: { canales: {} },        // lo genera la tarea automática de GitHub (tools/actualizar_videos.py)
  avisos: {},
  fondos: { fondos: [] },         // fondos de pantalla predefinidos (ventana «Personalizar»)
  novedades: { novedades: [] },   // actualizaciones de la Guarida (ventana «Novedades»)
  asistente: { fechas: [], frases: [] },   // frases y fechas especiales del asistente (js/asistente.js)
  bazar: { articulos: [] },       // lo que se vende en el Bazar (js/bazar.js)
  preguntas: { grupos: [] },      // preguntas frecuentes (js/preguntas.js)
  logros: { logros: [] },         // logros (Perfil → Logros, js/logros.js)
  comunidad: {},                  // servidor de Discord (ventana «Discord»)                     // dirección del Worker y clave pública de los avisos (js/avisos.js)
};
export async function cargarDatos() {
  await Promise.all(Object.keys(datos).map(async (k) => {
    const archivo = `datos/${k}.${k === "calendario" ? "md" : "json"}`;
    try {
      const r = await fetch(archivo, { cache: "no-cache" });
      if (r.ok) datos[k] = localizar(k === "calendario" ? leerCalendario(await r.text()) : await r.json());
    } catch (e) { console.warn("No se ha podido leer " + archivo, e); }
  }));
}

/* Eventos del calendario ordenados por fecha y hora. */
export const eventosOrdenados = () => [...(datos.calendario.eventos || [])]
  .sort((a, b) => (a.fecha + (a.hora || "")).localeCompare(b.fecha + (b.hora || "")));
