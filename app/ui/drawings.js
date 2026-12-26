// Los dibujos que llevan las pestañas y las sugerencias cuando no hay favicon. Los usan la barra y el panel.
const DIBUJOS = {
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  historial: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  favoritos: 'M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z',
  descargas: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  claves: 'M8 11.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12.5L19.5 4M15.5 8l3 3',
  ajustes:
    'M10.5 5.6l.2-2.4h2.6l.2 2.4 2 .8 1.8-1.6 1.9 1.9-1.6 1.8.8 2 2.4.2v2.6l-2.4.2-.8 2 1.6 1.8-1.9 1.9-1.8-1.6-2 .8-.2 2.4h-2.6l-.2-2.4-2-.8-1.8 1.6-1.9-1.9 1.6-1.8-.8-2-2.4-.2v-2.6l2.4-.2.8-2-1.6-1.8 1.9-1.9 1.8 1.6zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  error: 'M12 4l9 16H3zM12 10v4M12 17v.1',
  globo:
    'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c4.5 4.5 4.5 12.5 0 17M12 3.5c-4.5 4.5-4.5 12.5 0 17',
};
/// Un SVG de trazo, del color del texto.
function dibujo(nombre) {
  const NS = 'http://www.w3.org/2000/svg',
    s = document.createElementNS(NS, 'svg'),
    p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'dib');
  s.setAttribute('aria-hidden', 'true');
  s.dataset.de = nombre;
  p.setAttribute('d', DIBUJOS[nombre] || DIBUJOS.globo);
  s.append(p);
  return s;
}
