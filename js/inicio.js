/* Lo primero que se ejecuta (index.html lo carga en la cabecera, antes de pintar). No es un módulo: así el navegador espera a que termine. */
/* Modo noche/día e idioma antes de pintar, para que no parpadee. */
(function () {
  var t = null;
  try { t = localStorage.getItem("gos_tema"); } catch (e) {}
  t = t && t.replace(/"/g, "");
  if (t === "auto") { var h = new Date().getHours(); t = h >= 8 && h < 20 ? "light" : "dark"; }   /* mismas horas que js/personalizar.js */
  if (t !== "dark" && t !== "light") t = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  /* Ajustes de accesibilidad (js/ajustes.js) */
  try {
    var a = JSON.parse(localStorage.getItem("gos_ajustes")) || {}, c = document.documentElement.classList;
    if (a.letra === 1 || a.letra === 2) c.add("letra-" + a.letra);
    if (a.contraste === true) c.add("contraste");
    if (a.calma === true) c.add("calma");
  } catch (e) {}
  /* Idioma: el elegido o, si no, el del navegador (inglés, salvo en español y las otras lenguas de España). */
  var l = null;
  try { l = localStorage.getItem("gos_idioma"); } catch (e) {}
  l = l && l.replace(/"/g, "");
  if (l !== "es" && l !== "en") l = /^(es|ca|gl|eu)\b/i.test(navigator.language || "es") ? "es" : "en";
  document.documentElement.lang = l;
  if (l === "en") document.title = "GuaridaOS · Hermeteus' den";
})();
