/* Carné de la Guarida: una tarjeta con el nombre, el avatar y los logros, que se puede descargar como imagen.
   Se abre con «perfil» en DragonCore. Se dibuja en este dispositivo: no se envía a ningún sitio. */
import * as V from "./ventanas.js";
import { t } from "./idioma.js";
import { sonar } from "./sonidos.js";
import { COLORES, dibujoDe, leerPerfil, siCambiaPerfil, ventanaPerfil } from "./perfil.js";
import { logrosConseguidos, totalLogros } from "./logros.js";
import { cargarPremios } from "./codigos.js";

const ANCHO = 1012, ALTO = 638;      // la proporción de un DNI

function hexagono(g, x, y, r) {      // punta arriba, como los del escritorio
  g.beginPath();
  for (let i = 0; i < 6; i++) g.lineTo(x + r * Math.sin(i * Math.PI / 3), y - r * Math.cos(i * Math.PI / 3));
  g.closePath();
}

function dibujar(g, pf) {
  const nombre = pf?.nombre || t("Visitante", "Visitor");
  g.clearRect(0, 0, ANCHO, ALTO);
  g.save();
  g.beginPath();
  g.roundRect(0, 0, ANCHO, ALTO, 40);
  g.clip();
  const fondo = g.createLinearGradient(0, 0, ANCHO, ALTO);
  fondo.addColorStop(0, "#1b2150");
  fondo.addColorStop(.55, "#11152b");
  fondo.addColorStop(1, "#2a1a5c");
  g.fillStyle = fondo;
  g.fillRect(0, 0, ANCHO, ALTO);
  g.strokeStyle = "rgb(154 132 255 / .13)";    // panal de fondo
  g.lineWidth = 2;
  for (let f = 0; f < 11; f++) for (let c = 0; c < 13; c++) { hexagono(g, c * 87 + (f % 2) * 43.5, f * 75, 48); g.stroke(); }

  // Cabecera
  g.fillStyle = "rgb(8 10 20 / .55)";
  g.fillRect(0, 0, ANCHO, 112);
  g.fillStyle = "#ffb02e";
  g.fillRect(0, 112, ANCHO, 5);
  hexagono(g, 76, 56, 32); g.strokeStyle = "#ffb02e"; g.lineWidth = 7; g.stroke();
  hexagono(g, 76, 56, 14); g.fillStyle = "#7c5cff"; g.fill();
  g.textBaseline = "alphabetic";
  g.fillStyle = "#fff";
  g.font = '400 40px "Days One", sans-serif';
  g.fillText("GUARIDA OS", 128, 71);
  g.textAlign = "right";
  g.fillStyle = "#c3caf2";
  g.font = '700 26px "Exo 2", sans-serif';
  g.fillText(t("CARNÉ DE LA GUARIDA", "DEN IDENTITY CARD"), ANCHO - 44, 66);

  // Avatar: los mismos colores y símbolo que en el perfil
  const x = 204, y = 318, r = 146;
  const tonos = (COLORES[pf?.color] || COLORES.morado).match(/#[0-9a-f]{6}(?: \d+%)?/g).map((s) => s.split(" "));
  const color = g.createLinearGradient(x - r * .5, y - r, x + r * .5, y + r);
  tonos.forEach(([c, p], i) => color.addColorStop(p ? parseInt(p, 10) / 100 : i / (tonos.length - 1), c));
  hexagono(g, x, y, r + 9); g.fillStyle = "rgb(255 255 255 / .16)"; g.fill();
  hexagono(g, x, y, r); g.fillStyle = color; g.fill();
  g.fillStyle = "#fff";
  const svg = pf?.simbolo && dibujoDe(pf.simbolo);
  if (svg) {
    const lado = 156;
    g.save();
    g.translate(x - lado / 2, y - lado / 2);
    g.scale(lado / 24, lado / 24);
    g.fill(new Path2D(svg.match(/ d="([^"]+)"/)[1]), svg.includes("evenodd") ? "evenodd" : "nonzero");
    g.restore();
  } else {
    g.textAlign = "center";
    g.font = '800 140px "Exo 2", sans-serif';
    g.fillText(Array.from(nombre)[0].toLocaleUpperCase(), x, y + 49);
  }

  // Datos
  const izq = 400, hueco = ANCHO - izq - 44;
  const rotulo = (texto, alto) => { g.fillStyle = "#9aa3d6"; g.font = '700 24px "Exo 2", sans-serif'; g.fillText(texto, izq, alto); };
  g.textAlign = "left";
  rotulo(t("NOMBRE", "NAME"), 190);
  g.fillStyle = "#fff";
  let letra = 64;
  do g.font = `400 ${letra}px "Days One", "Exo 2", sans-serif`; while (g.measureText(nombre).width > hueco && (letra -= 2) > 20);
  g.fillText(nombre, izq, 268);
  rotulo(t("LOGROS CONSEGUIDOS", "ACHIEVEMENTS UNLOCKED"), 354);
  const van = logrosConseguidos(), total = totalLogros();
  g.fillStyle = "#ffcb52";
  g.font = '400 64px "Days One", sans-serif';
  g.fillText(van, izq, 420);
  const w = g.measureText(van).width;
  g.fillStyle = "#c3caf2";
  g.font = '600 32px "Exo 2", sans-serif';
  g.fillText(t(`de ${total}`, `of ${total}`), izq + w + 14, 420);
  g.fillStyle = "rgb(255 255 255 / .14)";
  g.beginPath(); g.roundRect(izq, 446, hueco, 14, 7); g.fill();
  if (van && total) { g.fillStyle = "#ffcb52"; g.beginPath(); g.roundRect(izq, 446, Math.max(14, hueco * van / total), 14, 7); g.fill(); }

  // Las líneas de abajo de un DNI, de adorno
  g.fillStyle = "rgb(8 10 20 / .55)";
  g.fillRect(0, 510, ANCHO, 128);
  g.fillStyle = "#c3caf2";
  const plano = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "<");
  g.font = '600 42px Consolas, "Courier New", monospace';
  g.fillText(`IDGOS<<${plano}`.padEnd(36, "<").slice(0, 36), 44, 566, ANCHO - 88);
  g.fillText("HERMETEUSDRAGON.GITHUB.IO".padEnd(36, "<"), 44, 614, ANCHO - 88);
  g.restore();
}

export function ventanaCarne() {
  V.abrir({ id: "carne", titulo: t("Carné de la Guarida", "Den identity card"), icono: "perfil", ancho: 560, alto: 500, pintar: async (c) => {
    c.innerHTML = `<canvas class="carne" width="${ANCHO}" height="${ALTO}" role="img"></canvas>
      <p class="muted" id="carne-estado" role="status"></p>
      <div class="actions"><button type="button" class="btn" id="carne-bajar">${t("Descargar como imagen", "Download as image")}</button>
        <button type="button" class="btn ghost" id="carne-editar"></button></div>`;
    const lienzo = c.querySelector("canvas"), estado = c.querySelector("#carne-estado");
    const pintar = () => {
      const pf = leerPerfil(), hay = !!pf?.nombre;
      dibujar(lienzo.getContext("2d"), pf);
      lienzo.setAttribute("aria-label", t(`Carné de ${pf?.nombre || "visitante"}: ${logrosConseguidos()} de ${totalLogros()} logros conseguidos`, `Identity card of ${pf?.nombre || "visitor"}: ${logrosConseguidos()} of ${totalLogros()} achievements unlocked`));
      c.querySelector("#carne-editar").textContent = hay ? t("Editar perfil", "Edit profile") : t("Crear perfil", "Create profile");
      estado.textContent = hay ? "" : t("Crea tu perfil para poner tu nombre y tu icono.", "Create your profile to add your name and icon.");
    };
    repintar = () => (c.isConnected ? pintar() : (repintar = null));
    c.querySelector("#carne-editar").addEventListener("click", () => ventanaPerfil());
    c.querySelector("#carne-bajar").addEventListener("click", () => lienzo.toBlob((b) => {
      if (!b) { sonar("error"); estado.textContent = t("No he podido crear la imagen.", "I couldn't create the image."); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = t("carne-guarida.png", "den-card.png");
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      sonar("hecho");
      estado.textContent = t("Imagen descargada.", "Image downloaded.");
    }, "image/png"));
    pintar();
    // El lienzo no espera a las letras ni al icono de un código: se vuelve a dibujar al tenerlos.
    await Promise.allSettled([document.fonts.load('400 40px "Days One"'), document.fonts.load('700 26px "Exo 2"'), cargarPremios([leerPerfil()?.simbolo])]);
    repintar?.();
  } });
}
let repintar = null;   // si la ventana está abierta
siCambiaPerfil(() => setTimeout(() => repintar?.(), 0));   // después de apuntar el logro de crear el perfil
