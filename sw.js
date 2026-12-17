/* GuaridaOS · modo sin conexión.
   Siempre pide primero a internet, sin usar la caché normal del navegador (así nunca se ve una versión vieja),
   y guarda una copia;
   si no hay conexión, usa la copia. Solo guarda archivos de la propia web, nunca nada de YouTube ni de otras webs.
   Si cambias la lista de BASE, sube el número de VERSION. */
const VERSION = "gos-v2";
const BASE = [
  "./", "index.html", "manifest.webmanifest",
  "css/guarida.css",
  "js/guarida.js", "js/ventanas.js", "js/iconos.js", "js/util.js", "js/calendario.js", "js/canales.js",
  "datos/canales.json", "datos/calendario.json", "datos/recursos.json", "datos/proyectos.json", "datos/videos.json",
  "fuentes/days-one-latin.woff2", "fuentes/exo2-latin.woff2", "fuentes/exo2-latin-ext.woff2",
  "img/favicon.svg", "img/app/icono-192.png",
  "img/escritorio/dragon.png", "img/escritorio/dreamforge.png", "img/escritorio/semana.png", "img/escritorio/proyectos.png",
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
