/* El código de jugar.html: abre un juego de itch.io a toda la página. */
import { zoomEntraEnMarcos } from "./zoom_marco.js";
const AUMENTO = 2;   // la barra de itch.io pasa de 20 a 40 px
let l = null;
try { l = (localStorage.getItem("gos_idioma") || "").replace(/"/g, ""); } catch { /* sin almacenamiento */ }
if (l !== "es" && l !== "en") l = /^(es|ca|gl|eu)\b/i.test(navigator.language || "es") ? "es" : "en";
document.documentElement.lang = l;
const t = (es, en) => (l === "en" ? en : es);
const marco = document.getElementById("marco");
// Solo se abren los juegos de la Guarida, no cualquier número que venga en la dirección.
const id = new URLSearchParams(location.search).get("j") || "";
const leer = (f) => fetch(`datos/${f}.json`, { cache: "no-cache" }).then((r) => r.json()).then((d) => d.juegos || []).catch(() => []);
const juego = (await Promise.all([leer("zona"), leer("proyectos")])).flat().find((j) => /^\d+$/.test(id) && String(j.jugar) === id);
if (juego) {
  document.title = juego.nombre + " · GuaridaOS";
  const f = document.createElement("iframe");
  f.title = juego.nombre;
  f.allow = "autoplay; fullscreen *; gamepad; cross-origin-isolated; xr-spatial-tracking; web-share";
  f.src = `https://itch.io/embed-upload/${id}?color=0a0c18`;
  f.style.cssText = zoomEntraEnMarcos() ? `width:100%;height:100%;zoom:${AUMENTO}`
    : `width:${100 / AUMENTO}%;height:${100 / AUMENTO}%;transform:scale(${AUMENTO});transform-origin:0 0`;
  marco.append(f);
} else {
  const p = document.createElement("p");
  p.textContent = t("No he podido abrir ese juego.", "I couldn't open that game.");
  marco.append(p);
}
