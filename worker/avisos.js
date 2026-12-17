/* GuaridaOS · Worker de avisos (Cloudflare Workers, plan gratuito)
   ───────────────────────────────────────────────────────────────
   Solo GUARDA y ENTREGA las suscripciones a los avisos de vídeos nuevos. No envía nada:
   los avisos los manda la tarea de GitHub (tools/enviar_avisos.py).

   Necesita, en el panel de Cloudflare (Worker → Settings):
   - un enlace a KV llamado  AVISOS          (Bindings → KV namespace)
   - un secret llamado       AVISOS_TOKEN    (Variables and Secrets → Secret)

   Rutas:
     GET  /           → comprobar que funciona
     POST /suscribir  → la Guarida guarda { suscripcion, canales }      (solo desde la web)
     POST /baja       → la Guarida borra { endpoint }                   (solo desde la web)
     GET  /lista      → la tarea de GitHub lee todas                    (con contraseña)
     POST /borrar     → la tarea de GitHub quita buzones caducados { ids } (con contraseña)

   Cada suscripción se guarda como una clave de KV vacía con los datos en sus «metadatos»:
   así /lista lee 1.000 suscripciones con una sola operación de listado. */

const ORIGENES = ["https://hermeteusdragon.github.io", "http://127.0.0.1:8090", "http://localhost:8090"];
const CANALES = ["dragon", "dreamforge"];
// Servicios push de los navegadores (Chrome/Edge/Android, Firefox, Windows, Apple)
const SERVICIOS = [/(^|\.)googleapis\.com$/, /(^|\.)mozilla\.com$/, /(^|\.)mozaws\.net$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
const MAX_CUERPO = 2048;      // bytes por petición
const MAX_META = 1000;        // KV admite hasta 1024 bytes de metadatos
const B64URL = /^[A-Za-z0-9_-]+=*$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origen = req.headers.get("Origin") || "";
    const desdeLaWeb = ORIGENES.includes(origen);
    const cabeceras = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
    if (desdeLaWeb) Object.assign(cabeceras, {
      "Access-Control-Allow-Origin": origen,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    });
    const responder = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });

    if (req.method === "OPTIONS") return new Response(null, { status: desdeLaWeb ? 204 : 403, headers: cabeceras });

    try {
      const ruta = `${req.method} ${url.pathname.replace(/\/+$/, "") || "/"}`;

      if (ruta === "GET /") return responder(200, { ok: true, servicio: "GuaridaOS · avisos" });

      // ── Desde la web ──
      if (ruta === "POST /suscribir") {
        if (!desdeLaWeb) return responder(403, { error: "origen no permitido" });
        const { suscripcion, canales } = await leerJSON(req);
        const sub = validarSuscripcion(suscripcion);
        const lista = [...new Set(Array.isArray(canales) ? canales : [])].filter((c) => CANALES.includes(c));
        if (!sub || !lista.length) return responder(400, { error: "datos no válidos" });
        const meta = { s: sub, c: lista, f: new Date().toISOString().slice(0, 10) };
        if (JSON.stringify(meta).length > MAX_META) return responder(400, { error: "suscripción demasiado larga" });
        await env.AVISOS.put(await idDe(sub.endpoint), "", { metadata: meta });
        return responder(200, { ok: true, canales: lista });
      }

      if (ruta === "POST /baja") {
        if (!desdeLaWeb) return responder(403, { error: "origen no permitido" });
        const { endpoint } = await leerJSON(req);
        if (!endpointValido(endpoint)) return responder(400, { error: "datos no válidos" });
        await env.AVISOS.delete(await idDe(endpoint));
        return responder(200, { ok: true });
      }

      // ── Desde la tarea de GitHub (con contraseña) ──
      if (ruta === "GET /lista" || ruta === "POST /borrar") {
        if (!(await tokenCorrecto(req, env))) return responder(401, { error: "no autorizado" });

        if (ruta === "GET /lista") {
          const subs = [];
          let cursor;
          do {
            const pagina = await env.AVISOS.list({ cursor });
            for (const k of pagina.keys) if (k.metadata?.s) subs.push({ id: k.name, suscripcion: k.metadata.s, canales: k.metadata.c || [] });
            cursor = pagina.list_complete ? undefined : pagina.cursor;
          } while (cursor);
          return responder(200, { ok: true, total: subs.length, suscripciones: subs });
        }

        const { ids } = await leerJSON(req);
        const validos = (Array.isArray(ids) ? ids : []).filter((i) => typeof i === "string" && /^[0-9a-f]{64}$/.test(i)).slice(0, 500);
        await Promise.all(validos.map((i) => env.AVISOS.delete(i)));
        return responder(200, { ok: true, borradas: validos.length });
      }

      return responder(404, { error: "no existe" });
    } catch (e) {
      return responder(400, { error: "petición no válida" });
    }
  },
};

async function leerJSON(req) {
  const texto = await req.text();
  if (texto.length > MAX_CUERPO) throw new Error("demasiado grande");
  return JSON.parse(texto || "{}");
}

function endpointValido(endpoint) {
  if (typeof endpoint !== "string" || endpoint.length > 800) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && SERVICIOS.some((r) => r.test(u.hostname));
  } catch { return false; }
}

// Solo guardamos lo que hace falta para enviar: dirección del buzón y sus dos claves.
function validarSuscripcion(s) {
  if (!s || !endpointValido(s.endpoint)) return null;
  const p = s.keys?.p256dh, a = s.keys?.auth;
  if (typeof p !== "string" || typeof a !== "string" || !B64URL.test(p) || !B64URL.test(a)) return null;
  if (p.length < 80 || p.length > 100 || a.length < 16 || a.length > 32) return null;
  return { endpoint: s.endpoint, keys: { p256dh: p, auth: a } };
}

// Identificador = resumen SHA-256 del buzón (no se puede «adivinar» el buzón a partir de él)
async function idDe(endpoint) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Comparación en tiempo constante, para no dar pistas sobre la contraseña
async function tokenCorrecto(req, env) {
  const esperado = env.AVISOS_TOKEN;
  const recibido = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!esperado || !recibido) return false;
  const [a, b] = await Promise.all([esperado, recibido].map((t) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))));
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let dif = 0; for (let i = 0; i < x.length; i++) dif |= x[i] ^ y[i];
  return dif === 0;
}
