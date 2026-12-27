/* GuaridaOS · modo sin conexión.
   Siempre pide primero a internet, sin usar la caché normal del navegador (así nunca se ve una versión vieja),
   y guarda una copia;
   si no hay conexión, usa la copia. Solo guarda archivos de la propia web, nunca nada de YouTube ni de otras webs.
   Si cambias la lista de BASE, sube el número de VERSION. */
const VERSION = "gos-v54";
const BASE = [
  "./", "index.html", "manifest.webmanifest",
  "css/guarida.css",
  "js/inicio.js", "js/guarida.js", "js/ventanas.js", "js/iconos.js", "js/util.js", "js/zoom_marco.js", "js/idioma.js", "js/calendario.js", "js/calendario_md.js", "js/canales.js", "js/avisos.js", "js/tienda.js", "js/perfil.js", "js/menu.js", "js/personalizar.js", "js/novedades.js", "js/logros.js", "js/sonidos.js", "js/panel.js", "js/ajustes.js", "js/monedas.js", "js/bazar.js", "js/codigos.js", "js/canjear.js", "js/coleccion.js", "js/dragoncore.js", "js/carne.js", "js/preguntas.js", "js/aventura.js", "js/asistente.js",
  "datos/canales.json", "datos/calendario.md", "datos/recursos.json", "datos/proyectos.json", "datos/zona.json", "datos/videos.json", "datos/avisos.json", "datos/comunidad.json", "datos/fondos.json", "datos/novedades.json", "datos/logros.json", "datos/preguntas.json", "datos/bazar.json", "datos/asistente.json",
  "fuentes/days-one-latin.woff2", "fuentes/exo2-latin.woff2", "fuentes/exo2-latin-ext.woff2",
  "img/favicon.svg", "img/app/icono-192.png", "img/asistente/dragon.png", "img/asistente/lobo.png", "img/asistente/goblin.png", "img/asistente/slime.png", "img/asistente/polilla.png", "img/asistente/gorro_navidad.png", "img/asistente/gorro_halloween.png", "img/asistente/gorro_fiesta.png",
  "img/logros/calendario_bronce.png", "img/logros/calendario_plata.png", "img/logros/calendario_oro.png", "img/logros/hablar_bronce.png", "img/logros/hablar_plata.png", "img/logros/hablar_oro.png", "img/logros/hoardbreaker_bronce.png", "img/logros/hoardbreaker_plata.png", "img/logros/hoardbreaker_oro.png", "img/logros/asistente_bronce.png", "img/logros/asistente_plata.png", "img/logros/asistente_oro.png", "img/logros/videos-dragon.png", "img/logros/videos-dragon_gris.png", "img/logros/videos-dreamforge.png", "img/logros/videos-dreamforge_gris.png", "img/logros/tesoro.png", "img/logros/tesoro_gris.png", "img/logros/perfil.png", "img/logros/perfil_gris.png", "img/logros/fondo.png", "img/logros/fondo_gris.png", "img/logros/hablar.png", "img/logros/hablar_gris.png", "img/logros/asistente.png", "img/logros/asistente_gris.png", "img/logros/app.png", "img/logros/app_gris.png", "img/logros/dragon.png", "img/logros/dragon_gris.png", "img/logros/dreamforge.png", "img/logros/dreamforge_gris.png", "img/logros/discord.png", "img/logros/discord_gris.png", "img/logros/calendario.png", "img/logros/calendario_gris.png", "img/logros/subnautica.png", "img/logros/subnautica_gris.png", "img/logros/minecraft.png", "img/logros/minecraft_gris.png", "img/logros/hoardbreaker.png", "img/logros/hoardbreaker_gris.png", "img/logros/capricho.png", "img/logros/capricho_gris.png",
  "sonidos/1.mp3", "sonidos/2.mp3", "sonidos/3.mp3", "sonidos/4.mp3", "sonidos/5.mp3", "sonidos/6.mp3", "sonidos/7.mp3", "sonidos/8.mp3", "sonidos/9.mp3", "sonidos/10.mp3", "sonidos/11_12.mp3", "sonidos/13.mp3", "sonidos/14.mp3", "sonidos/15.mp3", "sonidos/moneda.mp3", "sonidos/rugido.mp3",
  "img/escritorio/dragon-blanco.png", "img/escritorio/dreamforge-blanco.png", "img/escritorio/semana.png", "img/escritorio/proyectos.png",
  "img/bazar/moneda.png", "img/bazar/moneda-quieta.png", "img/bazar/guarida-noche-mini.webp", "img/bazar/guarida-dia-mini.webp", "img/bazar/abismo-noche-mini.webp", "img/bazar/abismo-dia-mini.webp", "img/bazar/bosque-noche-mini.webp", "img/bazar/bosque-dia-mini.webp",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("gos-") && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // YouTube, itch.io…: ni se tocan
  // «no-cache»: el navegador pregunta siempre al servidor si hay una versión nueva (si no la hay, la respuesta es mínima).
  const pedir = e.request.mode === "navigate" ? fetch(e.request) : fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" });
  e.respondWith(
    pedir
      .then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
  );
});

/* ── Avisos de vídeos nuevos (los manda tools/enviar_avisos.py desde GitHub) ──
   El aviso trae { titulo, cuerpo, url, icono, etiqueta } y, para quien usa la web en inglés, titulo_en y cuerpo_en. Al pulsarlo se abre el vídeo en YouTube.
   Seguridad:
   - Solo se abren enlaces de YouTube o de la propia Guarida; cualquier otro enlace se cambia por la Guarida.
   - Interruptor de emergencia: si datos/avisos.json tiene "emergencia": true (o la web está despublicada),
     no se enseña lo que manda el remitente, se avisa de que los avisos están desactivados y este navegador
     se da de baja él solo. Ver «GuaridaOS - Plan de emergencia.md». */
const ENLACES_OK = [/^https:\/\/(www\.|m\.)?youtube\.com\//, /^https:\/\/youtu\.be\//];
const EN = new URL(self.location.href).searchParams.get("l") === "en";   // la web registra sw.js?l=en cuando está en inglés
const limpiar = (t, max) => String(t ?? "").replace(/[\u0000-\u001f]/g, " ").slice(0, max);

async function hayEmergencia() {
  const url = new URL("datos/avisos.json", self.registration.scope).href;
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (r.status === 404 || r.status === 410) return true;                 // web despublicada
    if (r.ok) return (await r.json()).emergencia === true;
  } catch { /* sin red: se mira la copia guardada */ }
  try {
    const copia = await caches.match(url, { ignoreSearch: true });
    if (copia) return (await copia.json()).emergencia === true;
  } catch { /* nada */ }
  return false;
}

async function avisar(e) {
  const base = self.registration.scope;
  if (await hayEmergencia()) {
    const sub = await self.registration.pushManager.getSubscription();
    if (sub) await sub.unsubscribe().catch(() => {});
    return self.registration.showNotification(EN ? "GuaridaOS: alerts turned off" : "GuaridaOS: avisos desactivados", {
      body: EN ? "For security reasons, video alerts are turned off and you have been unsubscribed. You don't need to do anything."
        : "Por seguridad, los avisos de vídeos están desactivados y te hemos dado de baja. No hace falta que hagas nada.",
      icon: new URL("img/app/icono-192.png", base).href,
      tag: "guarida-emergencia",
      data: { url: base },
    });
  }
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = {}; }
  const enlace = typeof d.url === "string" && (ENLACES_OK.some((r) => r.test(d.url)) || d.url.startsWith(base)) ? d.url : base;
  const icono = typeof d.icono === "string" && /^img\/[\w/-]+\.png$/.test(d.icono) ? d.icono : "img/app/icono-192.png";   // solo iconos de la Guarida
  return self.registration.showNotification(limpiar((EN && d.titulo_en) || d.titulo, 80) || "GuaridaOS", {
    body: limpiar((EN && d.cuerpo_en) || d.cuerpo, 200),
    icon: new URL(icono, base).href,
    badge: new URL("img/app/icono-192.png", base).href,
    tag: limpiar(d.etiqueta, 64) || undefined,
    data: { url: enlace },
  });
}

self.addEventListener("push", (e) => e.waitUntil(avisar(e)));

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || self.registration.scope;
  e.waitUntil(self.clients.openWindow(url));
});
