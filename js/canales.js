/* Canales de YouTube dentro de GuaridaOS: ventana del canal y globo rojo de vídeos nuevos.
   Los vídeos salen de datos/videos.json, que actualiza la tarea automática de GitHub (tools/actualizar_videos.py).
   No hay reproductor dentro de la web: cada vídeo es su miniatura y se abre en YouTube, en una pestaña nueva. */
import { monedaEscondida } from "./monedas.js";
import * as V from "./ventanas.js";
import { esc, guardado, abrirFuera, datos, fechaLarga } from "./util.js";
import { t } from "./idioma.js";
import { visitaCanal } from "./logros.js";
import { bloqueAvisos, conectarAvisos } from "./avisos.js";

const CLAVE_VISTOS = "gos_vistos";       // { dragon: "fecha del último vídeo visto", ... }
const DIAS_PRIMERA_VEZ = 7;              // la primera vez, el último vídeo cuenta como nuevo si es de la última semana
let alCambiarGlobos = () => {};
export function siCambianGlobos(fn) { alCambiarGlobos = fn; }

export const videosDe = (canal) => datos.videos?.canales?.[canal] || [];

/* Desde cuándo un vídeo cuenta como nuevo para este canal. */
function desde(canal) {
  const v = guardado.leer(CLAVE_VISTOS, {});
  if (v[canal]) return v[canal];
  return new Date(Date.now() - DIAS_PRIMERA_VEZ * 864e5).toISOString();
}

/* El vídeo nuevo del canal, o null. Solo puede serlo el último publicado: los anteriores no se marcan aunque no se hayan visto. */
function videoNuevo(canal) {
  const v = videosDe(canal)[0];
  return v && new Date(v.fecha) > new Date(desde(canal)) ? v : null;
}

/* Cuántos vídeos nuevos tiene el canal: 0 o 1 (el número del globo rojo). */
export const nuevos = (canal) => (videoNuevo(canal) ? 1 : 0);

/* El vídeo nuevo de cada canal, del más nuevo al más viejo: [{ canal, ...vídeo }] (lo cuenta el asistente). */
export const videosNuevos = () => Object.keys(datos.canales).flatMap((canal) => { const v = videoNuevo(canal); return v ? [{ ...v, canal }] : []; })
  .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

function marcarVisto(canal) {
  const lista = videosDe(canal);
  const v = guardado.leer(CLAVE_VISTOS, {});
  v[canal] = lista.length ? lista[0].fecha : new Date().toISOString();
  guardado.escribir(CLAVE_VISTOS, v);
  alCambiarGlobos();
}

const urlVideo = (v) => `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;

/* Ventana de un canal: el vídeo elegido en grande y la lista de los anteriores. Todo se abre en YouTube. */
export function ventanaCanal(canal, idVideo = null) {
  const info = datos.canales[canal] || {};
  const lista = videosDe(canal);
  const elNuevo = videoNuevo(canal);               // se guarda antes de poner el globo a cero
  const id = "canal-" + canal;
  const ya = V.lista().find((w) => w.id === id);
  if (ya) V.cerrar(id, true);                      // si se pide otro vídeo, la ventana se vuelve a pintar
  const irAlCanal = () => { abrirFuera(info.url); visitaCanal(canal); };

  V.abrir({ id, titulo: info.nombre || canal, icono: canal, ancho: 680, alto: 640, pintar: (c) => {
    if (!lista.length) {
      c.innerHTML = `<h2>${esc(info.nombre || canal)}</h2>
        <p class="muted">${esc(info.descripcion || "")}</p>
        <div class="empty">${t("Aún no se han cargado los vídeos de este canal.<br>Mientras tanto, puedes verlos en YouTube.", "This channel's videos haven't loaded yet.<br>You can watch them on YouTube in the meantime.")}</div>
        <div class="actions"><button type="button" class="btn" id="ir-canal">${t("Ir al canal", "Go to channel")} ↗</button></div>`;
      c.querySelector("#ir-canal").addEventListener("click", irAlCanal);
      return;
    }

    const actual = Math.max(0, lista.findIndex((x) => x.id === idVideo));
    const v = lista[actual];
    const resto = lista.filter((_, i) => i !== actual).slice(0, 5);
    const nuevo = (x) => (x === elNuevo ? ` <span class="nuevo">${t("NUEVO", "NEW")}</span>` : "");
    c.innerHTML = `<div class="canal-head">
        <div><h2>${esc(info.nombre || canal)}</h2><p class="muted">${esc(info.descripcion || "")}</p></div>
        <button type="button" class="btn ghost" id="ir-canal">${t("Ir al canal", "Go to channel")} ↗</button>
      </div>
      ${bloqueAvisos(canal)}
      <a class="player" data-video="${esc(v.id)}" href="${esc(urlVideo(v))}" target="_blank" rel="noopener" aria-label="${t("Ver en YouTube:", "Watch on YouTube:")} ${esc(v.titulo)}">
        <img src="${esc(v.miniatura)}" alt="" loading="lazy">
        <span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        <span class="player-aviso">${t("Se abre en YouTube ↗", "Opens on YouTube ↗")}</span>
      </a>
      <div class="video-info">
        <b>${esc(v.titulo)}${nuevo(v)}</b>
        <span class="muted">${esc(fechaLarga(v.fecha))}</span>
      </div>
      ${resto.length ? `<h3>${t("Más vídeos", "More videos")}</h3><ul class="list videos">${resto.map((x) => `
        <li><a class="row video-row" data-video="${esc(x.id)}" href="${esc(urlVideo(x))}" target="_blank" rel="noopener">
          <img src="${esc(x.miniatura)}" alt="" loading="lazy">
          <span class="what"><b>${esc(x.titulo)}${nuevo(x)}</b><small>${esc(fechaLarga(x.fecha))}</small></span>
          <span class="go">↗</span>
        </a></li>`).join("")}</ul>` : ""}${canal === "dreamforge" ? monedaEscondida("canal") : ""}`;
    c.querySelector("#ir-canal").addEventListener("click", irAlCanal);
    // Cuenta para el logro especial del canal (también con el botón central del ratón)
    const abrir = (e) => { const a = e.target.closest("a[data-video]"); if (a && e.button < 2) visitaCanal(canal, a.dataset.video); };
    c.querySelectorAll("a[data-video]").forEach((a) => { a.addEventListener("click", abrir); a.addEventListener("auxclick", abrir); });
    conectarAvisos(c, canal);
  } });
  marcarVisto(canal);
}
