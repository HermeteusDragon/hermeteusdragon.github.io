/* Ajustes del Panel de control que cambian toda la Guarida: tamaño de letra, contraste, menos animaciones y «No molestar».
   Se guardan solo en este dispositivo (clave gos_ajustes) y se aplican como clases en <html> (ver «Accesibilidad» en css/guarida.css).
   El principio de index.html pone las mismas clases antes de pintar, para que no parpadee: si cambias una aquí, cámbiala allí. */
import { guardado } from "./util.js";

const CLAVE = "gos_ajustes";
const leer = () => {
  const g = guardado.leer(CLAVE, {}) || {};
  return { letra: [0, 1, 2].includes(g.letra) ? g.letra : 0, contraste: g.contraste === true, calma: g.calma === true, noMolestar: g.noMolestar === true };
};
let ajustes = leer();
export const leerAjustes = () => ({ ...ajustes });

const oyentes = new Set();
export const siCambianAjustes = (f) => oyentes.add(f);

export function cambiarAjustes(cambios) {
  ajustes = { ...ajustes, ...cambios };
  guardado.escribir(CLAVE, ajustes);
  const c = document.documentElement.classList;
  c.toggle("letra-1", ajustes.letra === 1);
  c.toggle("letra-2", ajustes.letra === 2);
  c.toggle("contraste", ajustes.contraste);
  c.toggle("calma", ajustes.calma);
  oyentes.forEach((f) => f());
}

/* ¿Hay que evitar las animaciones? (por el ajuste de la Guarida o por el del sistema) */
export const pocoMovimiento = () => ajustes.calma || matchMedia("(prefers-reduced-motion: reduce)").matches;
