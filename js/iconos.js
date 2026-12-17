/* Iconos propios de GuaridaOS (SVG en línea, toman el color del texto). */
const svg = (d, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true"><path d="${d}"/></svg>`;

export const ICONOS = {
  dragon: svg("M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm6 3.5v7l6-3.5z"),
  // Dreamforge: un libro abierto (vídeo-ensayos)
  dreamforge: svg("M12 6.5C10.3 5.2 7.9 4.5 5 4.5c-.9 0-1.8.1-2.5.2v14c.7-.1 1.6-.2 2.5-.2 2.9 0 5.3.7 7 2 1.7-1.3 4.1-2 7-2 .9 0 1.8.1 2.5.2v-14c-.7-.1-1.6-.2-2.5-.2-2.9 0-5.3.7-7 2zm-1 11.6c-1.6-.8-3.6-1.1-6-1.1H4.5V6.5H5c2.4 0 4.4.5 6 1.5zm8.5-1.1H19c-2.4 0-4.4.3-6 1.1V8c1.6-1 3.6-1.5 6-1.5h.5z"),
  semana: svg("M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3zm12 7H5v10h14zM7 11h3v3H7zm5 0h3v3h-3z"),
  recursos: svg("M4 8a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1H4zm0 3h7v2h2v-2h7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"),
  proyectos: svg("M7 7h10a5 5 0 0 1 4.9 6l-.6 3a2.5 2.5 0 0 1-4.3 1.2L15 15H9l-2 2.2A2.5 2.5 0 0 1 2.7 16l-.6-3A5 5 0 0 1 7 7zm0 3v1.5H5.5V13H7v1.5h1.5V13H10v-1.5H8.5V10zm9.5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm-2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"),
  cookies: svg("M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5zm-3.5 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm6 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm-7 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4-4a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"),
  juego: svg("M12 2 21 7v10l-9 5-9-5V7zm0 5-4.5 2.5v5L12 17l4.5-2.5v-5z"),
  enlace: svg("M14 3h7v7h-2V6.4l-8.3 8.3-1.4-1.4L17.6 5H14zM5 5h6v2H7v10h10v-4h2v6H5z"),
  info: svg("M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 8v7h2v-7zm0-3v2h2V7z"),
  tema: svg("M12 3a9 9 0 1 0 9 9c0-.5 0-1-.1-1.4A5.5 5.5 0 0 1 13.4 3.1L12 3z"),
};

/* Botones de la barra de cada ventana: minimizar, maximizar, cerrar. */
export const BOTONES = {
  min: `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 9h8"/></svg>`,
  max: `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5h7v7h-7z"/></svg>`,
  close: `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 2.5 7 7m0-7-7 7"/></svg>`,
};
