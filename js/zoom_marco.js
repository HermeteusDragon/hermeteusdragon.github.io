/* ¿El «zoom» de CSS puesto a un iframe amplía también lo de dentro? (Chrome y Edge, sí.)
   Con él se agranda la barra de itch.io (20 px, con su botón de pantalla completa) sin que el juego pierda nitidez:
   dentro hay menos píxeles CSS, pero más densos, y el juego se dibuja con los mismos de siempre. */
let sabe = null;
export function zoomEntraEnMarcos() {
  if (sabe !== null) return sabe;
  const f = document.createElement("iframe");
  f.style.cssText = "position:absolute;visibility:hidden;width:100px;height:100px;border:0;zoom:2";
  document.body.append(f);
  f.offsetWidth;   // obliga a colocarlo ya: hasta entonces no se nota el zoom
  try { sabe = Math.abs(f.contentWindow.devicePixelRatio / window.devicePixelRatio - 2) < 0.1; } catch { sabe = false; }
  f.remove();
  return sabe;
}
