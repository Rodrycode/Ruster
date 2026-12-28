// Los dibujos de trazo que comparten la barra y el panel: los de las pestañas, las sugerencias y las carpetas.
const Dibujos = (() => {
  const NS = 'http://www.w3.org/2000/svg',
    TRAZOS = {
      globo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
      inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
      historial: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2',
      favoritos:
        'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z',
      descargas: 'M12 4v11M7 10.500l5 5 5-5M5 20h14',
      claves: 'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12l9-9M16 7l3 3',
      chincheta: 'M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v5',
      extensiones:
        'M9.500 5a2 2 0 0 1 4 0v1.500H18v4.200h1.300a2.100 2.100 0 0 1 0 4.200H18V20h-4.500v-1.300a2 2 0 0 0-4 0V20H5v-4.700h1.200a2.100 2.100 0 0 0 0-4.200H5V6.500h4.500z',
      ajustes:
        'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10.300 3h3.400l.5 2.600 1.900 1.100 2.500-.9 1.700 2.900-2 1.700v2.200l2 1.700-1.700 2.900-2.500-.9-1.900 1.100-.5 2.600h-3.400l-.5-2.600-1.900-1.100-2.500.9-1.700-2.900 2-1.700v-2.200l-2-1.700 1.700-2.900 2.500.9 1.900-1.100z',
      error: 'M12 4l9 16H3zM12 10v4M12 17v.1',
      lupa: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20',
      carpeta: 'M3.500 6h6l2 2.500h9V19h-17z',
      hecho: 'M5 12.500l4.500 4.500L19 7',
      vuelve: 'M5 9h9a5 5 0 0 1 0 10H9M9 5L5 9l4 4',
      pestana: 'M3 18h2.500V9a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9H21',
      equis: 'M6 6l12 12M18 6L6 18',
    };
  const trazo = d => {
    const s = document.createElementNS(NS, 'svg'),
      p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', d);
    s.append(p);
    return s;
  };
  const svg = n => trazo(TRAZOS[n] || TRAZOS.globo);
  return { svg, trazo };
})();
