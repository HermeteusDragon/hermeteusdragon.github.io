/* Utilidades y datos compartidos por todas las partes de GuaridaOS. */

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
export const ejemplo = (o) => (o?.ejemplo ? `<span class="example" title="Dato de ejemplo: cámbialo en datos/">EJEMPLO</span>` : "");

export const NOMBRE_CANAL = { dragon: "Dragon", dreamforge: "Dreamforge" };
export const etiquetaCanal = (c) => (c ? `<span class="tag ${esc(c)}">${esc(NOMBRE_CANAL[c] || c)}</span>` : "");

/* «Hoy», «Mañana» o «Sáb 19». */
export function diaCorto(iso) {
  if (iso === hoyISO()) return "Hoy";
  if (iso === sumarDias(hoyISO(), 1)) return "Mañana";
  const [a, m, d] = iso.split("-").map(Number);
  const t = new Date(a, m - 1, d).toLocaleDateString("es-ES", { weekday: "short", day: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* «17 dic 2026» a partir de una fecha ISO con hora (la de YouTube). */
export const fechaLarga = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });

/* ── Datos: los archivos JSON de datos/ ── */
export const datos = {
  canales: {},
  calendario: { eventos: [] },
  recursos: { juegos: [] },
  proyectos: { juegos: [] },
  zona: { juegos: [] },           // juegos de la ventana «Zona juegos»
  videos: { canales: {} },        // lo genera la tarea automática de GitHub (tools/actualizar_videos.py)
  avisos: {},
  comunidad: {},                  // servidor de Discord (ventana «Discord»)                     // dirección del Worker y clave pública de los avisos (js/avisos.js)
};
export async function cargarDatos() {
  await Promise.all(Object.keys(datos).map(async (k) => {
    try {
      const r = await fetch(`datos/${k}.json`, { cache: "no-cache" });
      if (r.ok) datos[k] = await r.json();
    } catch (e) { console.warn("No se ha podido leer datos/" + k + ".json", e); }
  }));
}

/* Eventos del calendario ordenados por fecha y hora. */
export const eventosOrdenados = () => [...(datos.calendario.eventos || [])]
  .sort((a, b) => (a.fecha + (a.hora || "")).localeCompare(b.fecha + (b.hora || "")));
