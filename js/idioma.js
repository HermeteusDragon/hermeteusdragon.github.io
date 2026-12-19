/* Idioma de GuaridaOS: español o inglés.
   - Lo decide el principio de index.html: el que se haya elegido (clave gos_idioma) o, si no, el del navegador.
   - Textos del código: t("español", "inglés"), los dos juntos en el mismo sitio.
   - Textos de datos/*.json: el campo normal va en español y el mismo con «_en» en inglés (descripcion y descripcion_en).
     Si falta el inglés, sale el español.
   - Al cambiar de idioma se recarga la página. */
export const idioma = document.documentElement.lang === "en" ? "en" : "es";
export const t = (es, en) => (idioma === "en" ? en : es);
export const LOCAL = t("es-ES", "en-GB");        // formato de fechas y horas

/* Etiquetas de los juegos: en los datos se escriben en español. Una que no esté aquí se enseña tal cual. */
const ETIQUETAS_EN = {
  "Navegador": "Browser", "Plataformas": "Platformer", "Puzles": "Puzzle", "Simulación": "Simulation", "Aventura": "Adventure",
  "Acción": "Action", "Supervivencia": "Survival", "Terror": "Horror", "Estrategia": "Strategy", "Carreras": "Racing", "Rol": "RPG", "Deportes": "Sports", "Multijugador": "Multiplayer",
};
export const etiqueta = (e) => t(e, ETIQUETAS_EN[e] || e);

/* En inglés, cambia cada campo por su versión «_en» (en todos los niveles). */
export function localizar(o) {
  if (idioma === "es" || !o || typeof o !== "object") return o;
  if (Array.isArray(o)) return o.map(localizar);
  const r = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, localizar(v)]));
  for (const k of Object.keys(r)) if (k.endsWith("_en") && r[k]) r[k.slice(0, -3)] = r[k];
  return r;
}

/* Textos fijos de index.html: data-en (texto), data-en-label (aria-label) y data-en-ph (placeholder). */
export function traducirPagina() {
  if (idioma === "es") return;
  document.querySelectorAll("[data-en]").forEach((e) => { e.textContent = e.dataset.en; });
  document.querySelectorAll("[data-en-label]").forEach((e) => e.setAttribute("aria-label", e.dataset.enLabel));
  document.querySelectorAll("[data-en-ph]").forEach((e) => { e.placeholder = e.dataset.enPh; });
}

/* Selector Español / English (en la bienvenida y en la ventana «Idioma»). */
export const selectorIdioma = () => `<div class="seg" role="group" aria-label="Idioma / Language">
    <button type="button" lang="es" data-idioma="es" aria-pressed="${idioma === "es"}">Español</button>
    <button type="button" lang="en" data-idioma="en" aria-pressed="${idioma === "en"}">English</button>
  </div>`;
