// Las filas de descargas, iguales en el panel y en ruster://descargas/. Se reaprovechan: rehacerlas a cada paso cortaría los clics a medias.
const Filas = (() => {
  const NS = 'http://www.w3.org/2000/svg',
    DIBUJO = {
      audio:
        'M9 18V6l10-2v11M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
      video: 'M4 6h16v12H4zM10 9.500v5l4.500-2.500z',
      foto: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9v.1',
      zip: 'M5 4h14v16H5zM12 4v2M12 8v2M12 12v2M10.500 16h3',
      doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
      programa: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
      archivo: 'M7 3h7l4 4v14H7zM14 3v4h4',
      torrent: 'M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4',
      hecho: 'M5 12.500l4.500 4.500L19 7.500',
      mal: 'M12 7v6M12 16.800v.1',
      carpeta: 'M3 6h6l2 2h10v11H3z',
      pausa: 'M9 6v12M15 6v12',
      seguir: 'M8 5.500l10 6.500-10 6.500z',
      quitar: 'M6 6l12 12M18 6L6 18',
      pegar: 'M8 6h11v14H8zM5 16V3h10',
      atras: 'M19 12H5M11 6l-6 6 6 6',
      otra: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
    };
  const svg = (k, clase = '') => {
    const s = document.createElementNS(NS, 'svg'),
      p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    if (clase) s.setAttribute('class', clase);
    p.setAttribute('d', DIBUJO[k]);
    s.append(p);
    return s;
  };
  const el = (t, p = {}, ...h) => {
    const e = Object.assign(document.createElement(t), p);
    e.append(...h.filter(Boolean));
    return e;
  };
  function fila(hace) {
    const ic = el('span', { className: 'ic' }),
      nom = el('b'),
      eti = el('em'),
      tx = el('small'),
      raya = el('i'),
      barra = el('div', { className: 'ba' }, raya),
      bo = el('div', { className: 'bo' }),
      f = el(
        'div',
        { className: 'de' },
        ic,
        el('div', { className: 'me' }, nom, barra, el('div', { className: 'li' }, eti, tx)),
        bo,
      );
    let k = '',
      d = {},
      antes = '',
      visto = '';
    barra.setAttribute('role', 'progressbar');
    nom.onclick = ic.onclick = () => {
      if (d.estado === 'completed' && !d.falta) hace('abrir', d.id);
    };
    const bot = (o, dice, dibujo, letra) => {
      const b = el(
        'button',
        { title: dice, className: letra ? 'tx' : '', onclick: () => hace(o, d.id) },
        dibujo && svg(dibujo),
        letra && el('span', { textContent: letra }),
      );
      b.setAttribute('aria-label', dice + ': ' + d.nombre);
      return b;
    };
    f.pinta = x => {
      d = x;
      const bien = x.estado === 'completed',
        va = x.estado === 'progressing',
        estado = bien
          ? x.falta
            ? 'falta'
            : 'bien'
          : va
            ? x.espera
              ? 'espera'
              : x.pausada
                ? 'quieta'
                : 'va'
            : x.estado === 'cancelled'
              ? 'nada'
              : 'mal';
      if (nom.textContent !== x.nombre) nom.textContent = x.nombre;
      nom.title = x.ruta || x.nombre;
      if (tx.textContent !== x.texto) tx.textContent = x.texto;
      tx.title = x.texto;
      eti.textContent = x.tipo === 'torrent' ? t('descargas.torrent') : '';
      f.className =
        'de ' +
        estado +
        (bien && antes && antes !== 'completed' ? ' recien' : f.classList.contains('recien') && bien ? ' recien' : '');
      antes = x.estado;
      const i = x.tipo + estado;
      if (visto !== i) {
        visto = i;
        ic.replaceChildren(
          svg(DIBUJO[x.tipo] ? x.tipo : 'archivo'),
          ...(estado === 'bien' ? [el('u', {}, svg('hecho'))] : estado === 'mal' ? [el('u', {}, svg('mal'))] : []),
        );
      }
      barra.hidden = !va || x.espera;
      barra.classList.toggle('busca', x.lleva === null && !x.pausada);
      raya.style.width = x.lleva === null ? '' : (x.lleva * 100).toFixed(1) + '%';
      if (x.lleva !== null) barra.setAttribute('aria-valuenow', Math.round(x.lleva * 100));
      else barra.removeAttribute('aria-valuenow');
      const l =
        bien && !x.falta
          ? [
              ['abrir', t('comun.abrir'), null, t('comun.abrir')],
              ['carpeta', t('descargas.abrirSuCarpeta'), 'carpeta', t('comun.carpeta')],
              ['quitar', t('descargas.quitarLista'), 'quitar'],
            ]
          : va
            ? [
                x.pausa &&
                  (x.pausada ? ['pausa', t('descargas.seguir'), 'seguir'] : ['pausa', t('descargas.pausar'), 'pausa']),
                ['cancelar', t('comun.cancelar'), 'quitar'],
              ]
            : [
                x.sigue
                  ? ['seguir', t('descargas.seguir'), 'seguir']
                  : x.otra && ['otra', t('descargas.probarOtraVez'), 'otra', t('descargas.reintentar')],
                ['quitar', t('descargas.quitarLista'), 'quitar'],
              ];
      const n = l
        .filter(Boolean)
        .map(y => y[0] + y[1])
        .join();
      if (n !== k) {
        k = n;
        bo.replaceChildren(...l.filter(Boolean).map(y => bot(...y)));
      }
    };
    return f;
  }
  /// Un contenedor que se pone al día sin rehacerse.
  return {
    svg,
    lista(hace) {
      const c = el('div', { className: 'des-l' }),
        m = new Map();
      c.pinta = l => {
        const si = new Set(l.map(x => x.id));
        for (const [id, f] of m)
          if (!si.has(id)) {
            f.remove();
            m.delete(id);
          }
        l.forEach((x, i) => {
          let f = m.get(x.id);
          if (!f) m.set(x.id, (f = fila(hace)));
          f.pinta(x);
          if (c.children[i] !== f) c.insertBefore(f, c.children[i] || null);
        });
      };
      return c;
    },
  };
})();
