/* Lector de datos/calendario.md: convierte el texto en la lista de eventos del calendario.
   Cada evento empieza con «## Título» y debajo van sus etiquetas, una por línea («fecha: 24/12/2026»), en cualquier orden.
   No se lee: lo que va antes del primer «## », lo que está entre <!-- y --> y los bloques entre ```.
   Lo que no se entiende no rompe nada: se apunta en «errores», con su línea (se ven en el calendario con ?revisar). */
const normal = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[*_`]/g, " ").replace(/\s+/g, " ").trim();

/* Nombres que valen para cada etiqueta (sin acentos ni mayúsculas; «_» cuenta como espacio). */
const ETIQUETAS = {
  fecha: "fecha", dia: "fecha",
  hora: "hora",
  canal: "canal",
  enlace: "url", url: "url", link: "url",
  nota: "nota", descripcion: "nota",
  ingles: "titulo_en", "titulo ingles": "titulo_en", "titulo en": "titulo_en",
  "nota ingles": "nota_en", "nota en": "nota_en",
};
const CANALES = { dragon: "dragon", hermeteusdragon: "dragon", dreamforge: "dreamforge", hermeteusdreamforge: "dreamforge", otro: "", otros: "" };

/* 24/12/2026, 24-12-2026 o 2026-12-24 → 2026-12-24. Si ese día no existe, null. */
function leerFecha(v) {
  let a, m, d, r;
  if ((r = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [, d, m, a] = r.map(Number);
  else if ((r = v.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/))) [, a, m, d] = r.map(Number);
  else return null;
  const f = new Date(a, m - 1, d);
  if (f.getFullYear() !== a || f.getMonth() !== m - 1 || f.getDate() !== d) return null;
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/* 18:00, 18.00, 9:30, 18h o 18 → 18:00. Si no es una hora, null. */
function leerHora(v) {
  const r = v.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*h?$/i);
  return r && r[1] < 24 && (r[2] || 0) < 60 ? `${r[1].padStart(2, "0")}:${r[2] || "00"}` : null;
}

const VALORES = {
  fecha: [leerFecha, "la fecha no vale (ejemplo: 24/12/2026)"],
  hora: [leerHora, "la hora no vale (ejemplo: 18:00)"],
  canal: [(v) => CANALES[normal(v).replace(/ /g, "")] ?? null, "el canal tiene que ser dragon, dreamforge u otro"],
  url: [(v) => { const u = v.replace(/^<|>$/g, ""); return /^https?:\/\/\S+$/i.test(u) ? u : null; }, "el enlace tiene que empezar por https://"],
};

export function leerCalendario(texto) {
  const eventos = [], errores = [];
  let e = null, bloque = false;
  const cerrar = () => {
    if (!e) return;
    const { linea, conFecha, ...evento } = e;
    if (evento.fecha && evento.titulo) eventos.push(evento);
    else if (!evento.titulo) errores.push({ linea, texto: "falta el título después de ##" });
    else if (!conFecha) errores.push({ linea, texto: `a «${evento.titulo}» le falta la fecha` });
    e = null;
  };
  // Los comentarios se vacían, pero dejando sus saltos de línea para que el número de línea de los errores sea el bueno.
  const limpio = texto.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?(-->|$)/g, (c) => c.replace(/[^\n]/g, ""));
  limpio.split("\n").forEach((l, i) => {
    const s = l.trim(), linea = i + 1;
    if (s.startsWith("```")) { bloque = !bloque; return; }
    if (bloque || !s) return;
    const cab = s.match(/^(#+)(.*)$/);
    if (cab) {
      cerrar();                                       // un «# Diciembre» suelto sirve para separar meses
      if (cab[1] === "##") e = { linea, titulo: cab[2].trim() };
      return;
    }
    if (!e || /^([-*_])\1{2,}$/.test(s)) return;      // antes del primer evento, o una raya «---»
    const par = s.replace(/^[-*+]\s+/, "").match(/^([^:]+):(.*)$/);
    const clave = par && ETIQUETAS[normal(par[1])];
    if (!clave) { errores.push({ linea, texto: `no conozco la etiqueta de «${s.slice(0, 40)}»` }); return; }
    const valor = par[2].replace(/^\*\*/, "").trim();
    if (clave === "fecha") e.conFecha = true;
    if (!valor) { if (clave === "fecha") errores.push({ linea, texto: "la fecha está vacía" }); return; }   // una etiqueta vacía es como no ponerla
    const [leer, aviso] = VALORES[clave] || [(v) => v];
    const v = leer(valor);
    if (v === null) errores.push({ linea, texto: aviso });
    else e[clave] = v;
  });
  cerrar();
  return { eventos, errores };
}
