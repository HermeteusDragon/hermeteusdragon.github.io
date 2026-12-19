/* Calendario de GuaridaOS: la ventana del mes y la ventana «Esta semana».
   Las dos leen datos/calendario.json (una sola lista de eventos). */
import * as V from "./ventanas.js";
import { esc, hoyISO, sumarDias, isoLocal, abrirFuera, ejemplo, etiquetaCanal, diaCorto, datos, eventosOrdenados } from "./util.js";
import { t, LOCAL } from "./idioma.js";

const MESES = t(
  ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"],
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);
const DIAS = t(["L", "M", "X", "J", "V", "S", "D"], ["M", "T", "W", "T", "F", "S", "S"]);

/* Una fila de evento (la misma en el mes y en la semana). */
function filaEvento(e, i, conDia = true) {
  const tag = e.url ? 'button type="button"' : "div";
  return `<li><${tag} class="row" data-i="${i}">
      <span class="when">${conDia ? esc(diaCorto(e.fecha)) : esc(e.hora || "—")}${conDia ? `<small>${esc(e.hora || "")}</small>` : ""}</span>
      <span class="what"><b>${esc(e.titulo)}${ejemplo(e)}</b><small>${etiquetaCanal(e.canal)}</small></span>
      ${e.url ? `<span class="go">↗</span>` : ""}
    </${e.url ? "button" : "div"}></li>`;
}
const enlazarFilas = (caja, lista) =>
  caja.querySelectorAll("button.row").forEach((b) => b.addEventListener("click", () => abrirFuera(lista[b.dataset.i].url)));

/* ── «Esta semana»: los próximos 7 días ── */
export function ventanaSemana() {
  V.abrir({ id: "semana", titulo: t("Esta semana", "This week"), icono: "semana", ancho: 460, alto: 430, pintar: (c) => {
    const hoy = hoyISO(), fin = sumarDias(hoy, 7);
    const eventos = eventosOrdenados().filter((e) => e.fecha >= hoy && e.fecha <= fin);
    c.innerHTML = `<h2>${t("Esta semana en la guarida", "This week in the den")}</h2>
      <p class="muted">${t("Vídeos, directos y eventos de los próximos 7 días.", "Videos, streams and events for the next 7 days.")}</p>
      ${eventos.length ? `<ul class="list">${eventos.map((e, i) => filaEvento(e, i)).join("")}</ul>`
        : `<div class="empty">${t("Esta semana no hay nada anunciado todavía.<br>Pásate por los canales mientras tanto.", "Nothing announced for this week yet.<br>Check out the channels in the meantime.")}</div>`}
      <div class="actions">
        <button type="button" class="btn ghost" id="sem-cal">${t("Ver el calendario", "Open the calendar")}</button>
      </div>`;
    enlazarFilas(c, eventos);
    c.querySelector("#sem-cal").addEventListener("click", () => ventanaCalendario());
  } });
}

/* ── Calendario: un mes en cuadrícula y la lista del día elegido ── */
export function ventanaCalendario(diaInicial = hoyISO()) {
  V.abrir({ id: "calendario", titulo: t("Calendario", "Calendar"), icono: "semana", ancho: 560, alto: 620, pintar: (c) => {
    let [anio, mes] = diaInicial.split("-").map(Number); mes -= 1;
    let elegido = diaInicial;

    const pintar = () => {
      const eventos = eventosOrdenados();
      const porDia = {};
      eventos.forEach((e) => (porDia[e.fecha] ||= []).push(e));

      // Rejilla de lunes a domingo, con los días del mes anterior y siguiente en gris.
      const primero = new Date(anio, mes, 1);
      const desfase = (primero.getDay() + 6) % 7;
      const inicio = new Date(anio, mes, 1 - desfase);
      const celdas = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
        if (i >= 35 && d.getMonth() !== mes) break;         // sin una sexta fila vacía
        const iso = isoLocal(d);
        const evs = porDia[iso] || [];
        const canales = [...new Set(evs.map((e) => e.canal || "otro"))];
        celdas.push(`<button type="button" class="cal-day${d.getMonth() !== mes ? " fuera" : ""}${iso === hoyISO() ? " hoy" : ""}${iso === elegido ? " sel" : ""}" data-dia="${iso}"
            aria-label="${d.getDate()}${t(" de ", " ")}${MESES[d.getMonth()]}${evs.length ? `, ${evs.length} ${t("evento", "event")}${evs.length > 1 ? "s" : ""}` : ""}">
          <span class="n">${d.getDate()}</span>
          <span class="dots">${canales.map((k) => `<i class="dot ${esc(k)}"></i>`).join("")}</span>
        </button>`);
      }

      const delDia = porDia[elegido] || [];
      const proximos = eventos.filter((e) => e.fecha >= hoyISO()).slice(0, 5);
      const [ea, em, ed] = elegido.split("-").map(Number);
      const tituloDia = new Date(ea, em - 1, ed).toLocaleDateString(LOCAL, { weekday: "long", day: "numeric", month: "long" });

      c.innerHTML = `<div class="cal-head">
          <button type="button" class="win-btn cal-nav" data-mov="-1" aria-label="${t("Mes anterior", "Previous month")}">‹</button>
          <h2>${MESES[mes]} ${anio}</h2>
          <button type="button" class="win-btn cal-nav" data-mov="1" aria-label="${t("Mes siguiente", "Next month")}">›</button>
          <button type="button" class="btn ghost cal-hoy">${t("Hoy", "Today")}</button>
        </div>
        <div class="cal-grid" role="grid">${DIAS.map((d) => `<span class="cal-wd">${d}</span>`).join("")}${celdas.join("")}</div>
        <div class="cal-leyenda"><span><i class="dot dragon"></i>Dragon</span><span><i class="dot dreamforge"></i>Dreamforge</span><span><i class="dot otro"></i>${t("Otros", "Other")}</span></div>
        <h3 class="cal-dia">${tituloDia.charAt(0).toUpperCase() + tituloDia.slice(1)}</h3>
        ${delDia.length ? `<ul class="list cal-lista">${delDia.map((e, i) => filaEvento(e, i, false)).join("")}</ul>`
          : `<p class="muted">${t("Nada este día.", "Nothing on this day.")}${proximos.length ? "" : t(" Todavía no hay nada anunciado.", " Nothing announced yet.")}</p>`}
        ${!delDia.length && proximos.length ? `<h3>${t("Lo próximo", "Coming up")}</h3><ul class="list cal-prox">${proximos.map((e, i) => filaEvento(e, i)).join("")}</ul>` : ""}`;

      c.querySelectorAll("[data-mov]").forEach((b) => b.addEventListener("click", () => {
        mes += Number(b.dataset.mov);
        if (mes < 0) { mes = 11; anio--; } else if (mes > 11) { mes = 0; anio++; }
        pintar();
      }));
      c.querySelector(".cal-hoy").addEventListener("click", () => {
        elegido = hoyISO(); [anio, mes] = elegido.split("-").map(Number); mes -= 1; pintar();
      });
      c.querySelectorAll(".cal-day").forEach((b) => b.addEventListener("click", () => {
        elegido = b.dataset.dia;
        const [a, m] = elegido.split("-").map(Number);
        anio = a; mes = m - 1;
        pintar();
      }));
      const lista = c.querySelector(".cal-lista");
      if (lista) enlazarFilas(lista, delDia);
      const prox = c.querySelector(".cal-prox");
      if (prox) enlazarFilas(prox, proximos);
    };
    pintar();
  } });
}
