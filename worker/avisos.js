/* GuaridaOS · Worker de avisos (Cloudflare Workers, plan gratuito)
   ───────────────────────────────────────────────────────────────
   1. GUARDA y ENTREGA las suscripciones a los avisos de vídeos nuevos. No envía nada:
      los avisos los manda la tarea de GitHub (tools/enviar_avisos.py).
   2. VIGILA los canales: cada 10 minutos lee el RSS de YouTube y, si hay un vídeo nuevo, lanza la tarea
      «Actualizar vídeos» de GitHub (que actualiza la web y manda los avisos). Las tareas programadas de GitHub
      se retrasan o se saltan; las de Cloudflare son puntuales.

   Necesita, en el panel de Cloudflare (Worker → Settings):
   - un enlace a KV llamado  AVISOS          (Bindings → KV namespace)
   - un secret llamado       AVISOS_TOKEN    (Variables and Secrets → Secret)
   - un secret llamado       GITHUB_TOKEN    (token de GitHub que solo puede lanzar tareas de este repositorio)
   - un Cron Trigger         cada 10 minutos (Settings → Triggers → Cron Triggers)

   Rutas:
     GET  /           → comprobar que funciona
     POST /suscribir  → la Guarida guarda { suscripcion, canales }      (solo desde la web)
     POST /baja       → la Guarida borra { endpoint }                   (solo desde la web)
     GET  /lista      → la tarea de GitHub lee todas                    (con contraseña)
     POST /borrar     → la tarea de GitHub quita buzones caducados { ids } (con contraseña)

   Cada suscripción se guarda como una clave de KV vacía con los datos en sus «metadatos»:
   así /lista lee 1.000 suscripciones con una sola operación de listado. */

const ORIGENES = ["https://hermeteusdragon.github.io"];   // desde el servidor local del PC no se puede activar ni quitar avisos
const CANALES = ["dragon", "dreamforge"];
// Servicios push de los navegadores (Chrome/Edge/Android, Firefox, Windows, Apple)
const SERVICIOS = [/^(fcm|android)\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];
const MAX_CUERPO = 2048;      // bytes por petición
const MAX_META = 1000;        // KV admite hasta 1024 bytes de metadatos
const B64URL = /^[A-Za-z0-9_-]+=*$/;

/* Límite de peticiones desde la web. La cabecera Origin se puede falsificar fuera de un navegador, así que no basta para
   frenar a quien quiera llenar la lista. Se cuenta en la memoria del Worker (no se guarda en ningún sitio, tampoco la IP):
   frena las avalanchas, pero Cloudflare puede tener varias copias a la vez y cada una lleva su cuenta. Si algún día se añade
   un enlace «Rate limiting» llamado LIMITE, también se usa. */
const MINUTO = 60_000, POR_IP = 10, POR_TODOS = 60;   // peticiones por minuto
let ventana = 0, cuentas = new Map(), total = 0;
async function demasiadas(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "?", ahora = Date.now();
  if (ahora - ventana > MINUTO) { ventana = ahora; cuentas = new Map(); total = 0; }
  const n = (cuentas.get(ip) || 0) + 1;
  cuentas.set(ip, n);
  if (n > POR_IP) return true;          // quien se pasa no gasta el cupo de los demás
  if (++total > POR_TODOS) return true;
  return env.LIMITE ? !(await env.LIMITE.limit({ key: ip })).success : false;
}

// Vigilancia de vídeos nuevos
const CANALES_YT = { dragon: "UCgxGUt2YM0Ej02HWGT9Ue2g", dreamforge: "UCeuW1RrjKGZMsWR4WCj0O2w" };
const TAREA = "https://api.github.com/repos/HermeteusDragon/hermeteusdragon.github.io/actions/workflows/videos.yml/dispatches";
const CLAVE_ULTIMOS = "_ultimos_videos";   // en el mismo KV; /lista la ignora (no tiene suscripción)

export default {
  // Cron Trigger: mira si hay vídeo nuevo y, si lo hay, lanza la tarea de GitHub.
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(vigilar(env));
  },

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
        if (await demasiadas(req, env)) return responder(429, { error: "demasiadas peticiones" });
        const { suscripcion, canales } = await leerJSON(req);
        const sub = await validarSuscripcion(suscripcion);
        const lista = [...new Set(Array.isArray(canales) ? canales : [])].filter((c) => CANALES.includes(c));
        if (!sub || !lista.length) return responder(400, { error: "datos no válidos" });
        const meta = { s: sub, c: lista, f: new Date().toISOString().slice(0, 10) };
        if (JSON.stringify(meta).length > MAX_META) return responder(400, { error: "suscripción demasiado larga" });
        // Si ya está igual, no se vuelve a escribir: el plan gratuito tiene un tope de escrituras al día
        const id = await idDe(sub.endpoint), antes = (await env.AVISOS.getWithMetadata(id)).metadata;
        if (!antes || JSON.stringify([antes.s, antes.c]) !== JSON.stringify([meta.s, meta.c])) await env.AVISOS.put(id, "", { metadata: meta });
        return responder(200, { ok: true, canales: lista });
      }

      if (ruta === "POST /baja") {
        if (!desdeLaWeb) return responder(403, { error: "origen no permitido" });
        if (await demasiadas(req, env)) return responder(429, { error: "demasiadas peticiones" });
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

/* Lee el último vídeo de cada canal en el RSS de YouTube. Si alguno ha cambiado desde la última vez,
   lanza la tarea «Actualizar vídeos». Solo apunta los vídeos como vistos si GitHub acepta el encargo,
   así que si falla se vuelve a intentar a los 10 minutos. */
async function vigilar(env) {
  const ahora = {};
  for (const [canal, id] of Object.entries(CANALES_YT)) {
    try {
      const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { headers: { "User-Agent": "GuaridaOS" } });
      if (!r.ok) { console.log(`RSS de ${canal}: ${r.status}`); continue; }
      const m = (await r.text()).match(/<yt:videoId>([\w-]{6,20})<\/yt:videoId>/);
      if (m) ahora[canal] = m[1];
    } catch (e) { console.log(`RSS de ${canal}: ${e}`); }
  }
  if (!Object.keys(ahora).length) return;

  const antes = (await env.AVISOS.get(CLAVE_ULTIMOS, "json")) || {};
  const nuevos = Object.keys(ahora).filter((c) => ahora[c] !== antes[c]);
  if (!nuevos.length) return;

  // La primera vez (sin nada apuntado) solo se apunta: no hay forma de saber si es nuevo.
  if (Object.keys(antes).length && env.GITHUB_TOKEN) {
    const r = await fetch(TAREA, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "GuaridaOS-avisos",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: "main" }),
    });
    if (r.status !== 204) { console.log(`GitHub no ha lanzado la tarea: ${r.status} ${(await r.text()).slice(0, 200)}`); return; }
    console.log(`Vídeo nuevo en ${nuevos.join(", ")}: tarea lanzada.`);
  } else if (!env.GITHUB_TOKEN) {
    console.log("Falta el secret GITHUB_TOKEN: no se puede lanzar la tarea.");
    return;
  }
  await env.AVISOS.put(CLAVE_ULTIMOS, JSON.stringify({ ...antes, ...ahora }));
}

async function leerJSON(req) {
  if (Number(req.headers.get("Content-Length")) > MAX_CUERPO) throw new Error("demasiado grande");   // sin llegar a leerla
  const texto = await req.text();
  if (texto.length > MAX_CUERPO) throw new Error("demasiado grande");
  return JSON.parse(texto || "{}");
}

function endpointValido(endpoint) {
  if (typeof endpoint !== "string" || endpoint.length > 800) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && !u.password && SERVICIOS.some((r) => r.test(u.hostname));
  } catch { return false; }
}

// Solo guardamos lo que hace falta para enviar: dirección del buzón y sus dos claves.
async function validarSuscripcion(s) {
  if (!s || !endpointValido(s.endpoint)) return null;
  const p = s.keys?.p256dh, a = s.keys?.auth;
  if (typeof p !== "string" || typeof a !== "string" || !B64URL.test(p) || !B64URL.test(a)) return null;
  if (p.length < 80 || p.length > 100 || a.length < 16 || a.length > 32) return null;
  // La clave tiene que ser de verdad (un punto de la curva P-256), no letras al azar
  try {
    const bytes = Uint8Array.from(atob(p.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "")), (c) => c.charCodeAt(0));
    await crypto.subtle.importKey("raw", bytes, { name: "ECDH", namedCurve: "P-256" }, true, []);
  } catch { return null; }
  return { endpoint: new URL(s.endpoint).href, keys: { p256dh: p, auth: a } };
}

// Identificador = resumen SHA-256 del buzón (no se puede «adivinar» el buzón a partir de él)
async function idDe(endpoint) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(new URL(endpoint).href));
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
