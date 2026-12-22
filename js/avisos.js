/* Avisos de vídeos nuevos (Web Push).
   El visitante pulsa «Avisarme» en la ventana de un canal → el navegador pide permiso y crea un «buzón» cifrado →
   se guarda en el Worker de Cloudflare (worker/avisos.js). La tarea de GitHub (tools/enviar_avisos.py) manda el aviso
   cuando sale un vídeo y el service worker (sw.js) lo enseña. Nunca se pide permiso sin que la persona pulse el botón. */
import { sonar } from "./sonidos.js";
import { esc, guardado, datos } from "./util.js";
import { t } from "./idioma.js";
import { accion } from "./logros.js";

const CLAVE = "gos_avisos";                     // { canales: ["dragon", ...] } en este dispositivo
const leer = () => guardado.leer(CLAVE, { canales: [] });
const nombre = (c) => datos.canales?.[c]?.nombre || c;

export const soportado = () =>
  isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window &&
  !!datos.avisos?.worker && !!datos.avisos?.clavePublica;

// En iPhone/iPad solo hay avisos con la Guarida instalada en la pantalla de inicio
const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const instalada = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export const suscrito = (canal) => leer().canales.includes(canal);
const emergencia = () => datos.avisos?.emergencia === true;

/* Interruptor de emergencia (datos/avisos.json → "emergencia": true): al abrir la Guarida, este dispositivo se da de baja solo. */
export async function revisarEmergencia() {
  if (!emergencia() || !soportado()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && (await reg.pushManager.getSubscription());
  if (sub || leer().canales.length) await bajaTotal();
}

function claveBytes(b64) {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function registro() {
  // El service worker puede tardar un poco en estar listo la primera vez
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, no) => setTimeout(() => no(new Error("sin service worker")), 8000)),
  ]);
}

async function llamar(ruta, cuerpo) {
  const r = await fetch(datos.avisos.worker.replace(/\/+$/, "") + ruta, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo),
  });
  if (!r.ok) throw new Error("El servicio de avisos ha respondido " + r.status);
}

async function buzon(crear) {
  const reg = await registro();
  let sub = await reg.pushManager.getSubscription();
  if (sub && crear) {
    // Si el buzón se creó con otra clave (claves cambiadas), se hace uno nuevo
    const k = sub.options?.applicationServerKey;
    const actual = claveBytes(datos.avisos.clavePublica);
    if (k && !new Uint8Array(k).every((b, i) => b === actual[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub && crear) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(datos.avisos.clavePublica) });
  return sub;
}

/* Error con un texto pensado para enseñárselo a la persona. */
const errorVisible = (texto) => Object.assign(new Error(texto), { visible: true });

async function activar(canal) {
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") throw errorVisible(permiso === "denied"
    ? t("Las notificaciones están bloqueadas para esta web. Puedes permitirlas en los ajustes del navegador (el candado junto a la dirección).", "Notifications are blocked for this site. You can allow them in your browser settings (the padlock next to the address).")
    : t("No se ha dado permiso para las notificaciones.", "Permission for notifications was not granted."));
  const sub = await buzon(true);
  const canales = [...new Set([...leer().canales, canal])];
  await llamar("/suscribir", { suscripcion: sub.toJSON(), canales });
  guardado.escribir(CLAVE, { canales });
}

async function desactivar(canal) {
  const canales = leer().canales.filter((c) => c !== canal);
  const sub = await buzon(false);
  if (sub && canales.length) await llamar("/suscribir", { suscripcion: sub.toJSON(), canales });
  if (!canales.length) await bajaTotal();
  else guardado.escribir(CLAVE, { canales });
}

/* Quita todas las suscripciones de este dispositivo (también lo usa «Borrar mis datos»). */
export async function bajaTotal() {
  try {
    const sub = soportado() ? await buzon(false) : null;
    if (sub) {
      await llamar("/baja", { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch { /* sin conexión o sin service worker: se borra igualmente lo local */ }
  try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
}

/* Bloque «🔔 Avisarme» para la ventana de un canal. Devuelve HTML; luego hay que llamar a conectarAvisos(). */
export function bloqueAvisos(canal) {
  if (!datos.avisos?.worker) return "";
  return `<div class="avisos" data-avisos="${esc(canal)}"></div>`;
}

export function conectarAvisos(contenedor, canal) {
  const caja = contenedor.querySelector(`[data-avisos="${canal}"]`);
  if (!caja) return;
  const pintar = (mensaje = "", ocupado = false) => {
    if (emergencia()) {
      caja.innerHTML = `<p class="muted">${t("🔕 Los avisos de vídeos están desactivados por seguridad. Volverán pronto.", "🔕 Video alerts are turned off for security reasons. They will be back soon.")}</p>`;
      return;
    }
    if (!soportado()) {
      caja.innerHTML = esIOS() && !instalada()
        ? `<p class="muted">${t("🔔 Para recibir avisos de vídeos nuevos en iPhone o iPad, instala la Guarida: botón Compartir → «Añadir a pantalla de inicio», y ábrela desde ahí.", "🔔 To get new video alerts on iPhone or iPad, install GuaridaOS: Share button → “Add to Home Screen”, then open it from there.")}</p>`
        : `<p class="muted">${t("🔔 Este navegador no permite avisos de vídeos nuevos.", "🔔 This browser doesn't support new video alerts.")}</p>`;
      return;
    }
    const si = suscrito(canal);
    caja.innerHTML = `<button type="button" class="btn ${si ? "ghost" : ""}" ${ocupado ? "disabled" : ""}>
        ${si ? t("🔕 Dejar de avisarme", "🔕 Stop alerts") : t("🔔 Avisarme de vídeos nuevos", "🔔 Notify me of new videos")}</button>
      <span class="muted">${esc(mensaje || (si ? t("Te llegará una notificación con cada vídeo nuevo de ", "You'll get a notification for every new video from ") + nombre(canal) + "." : t("Una notificación cuando salga un vídeo. Puedes quitarlo cuando quieras.", "A notification when a video comes out. You can turn it off whenever you like.")))}</span>`;
    caja.querySelector("button").addEventListener("click", async () => {
      pintar(t("Un momento…", "One moment…"), true);
      try {
        if (suscrito(canal)) { await desactivar(canal); pintar(t("Listo: ya no te llegarán avisos de este canal.", "Done: you won't get alerts from this channel any more.")); }
        else { await activar(canal); sonar("hecho"); accion(`avisos:${canal}`); pintar(t("¡Hecho! Te avisaremos de cada vídeo nuevo de ", "Done! We'll let you know about every new video from ") + nombre(canal) + "."); }
      } catch (e) {
        console.warn("Avisos:", e);
        sonar("error");
        pintar(e?.visible ? e.message : t("No se ha podido completar. Inténtalo de nuevo en un rato.", "Something went wrong. Please try again in a while."));
      }
    });
  };
  pintar();
}
