// Lo que comparten las partes de la página de inicio: dibujos, avisos, menús y cuadros. serve.js las junta en el orden en que se necesitan.
const di = ruster.di,
  $ = i => document.getElementById(i);
const el = (t, p = {}, ...h) => {
  const { data, aria, ...resto } = p,
    e = Object.assign(document.createElement(t), resto);
  Object.assign(e.dataset, data);
  for (const k in aria) e.setAttribute('aria-' + k, aria[k]);
  e.append(...h.flat().filter(x => x != null && x !== false));
  return e;
};
const TRAZOS = {
  reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  grafica: 'M5 20v-7M12 20V5M19 20v-10',
  marcador: 'M7 4h10v16l-5-4-5 4z',
  estrella: 'M12 4l2.5 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z',
  corazon: 'M12 20C5 15 3.500 12 3.500 9A4.300 4.300 0 0 1 12 7.500 4.300 4.300 0 0 1 20.500 9c0 3-1.500 6-8.500 11z',
  maletin: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  codigo: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14',
  libro: 'M12 6c-2-1.500-5-2-8-1.500v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500v-13c-3-.5-6 0-8 1.500zM12 6v13',
  video: 'M7 4.500v15l12-7.500z',
  musica:
    'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  carrito: 'M3 4h3l2.500 11h9l2.500-8H7M10 19.500v.1M17 19.500v.1',
  casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  carpeta: 'M3 6h6l2 2.500h10V19H3z',
  globo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  imagen: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.500 9v.1',
  mensaje: 'M4 5h16v11H11l-4 4v-4H4z',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11v1h7v-1A6 6 0 0 0 12 3z',
  avion: 'M3 12l18-8-6 17-4-7z',
  euro: 'M18 6a7 7 0 1 0 0 12M4 10h9M4 14h9',
  bandera: 'M6 21V4h13l-3 4 3 4H6',
  // Los de los botones.
  puntos: 'M12 5.500v.1M12 12v.1M12 18.500v.1',
  mas: 'M12 5v14M5 12h14',
  ajustes: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  chincheta: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  deshacer: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
};
const DE_COLUMNA = Object.keys(TRAZOS).slice(0, -5);
const dibujo = n => {
  const NS = 'http://www.w3.org/2000/svg',
    s = document.createElementNS(NS, 'svg'),
    p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', TRAZOS[n]);
  s.append(p);
  return s;
};
/// El de una columna: uno de los de arriba o lo que haya escrito el usuario, como un emoji.
const icoColumna = i => (Object.hasOwn(TRAZOS, i) ? dibujo(i) : el('span', { textContent: i || '•' }));
const boton = (n, title, onclick) => el('button', { type: 'button', className: 'ib', title, onclick }, dibujo(n));

// Los iconos de las webs se piden aparte y una sola vez por web: con muchas páginas pesan más que todo lo demás.
const iconos = new Map();
const origen = u => {
  try {
    return new URL(u).origin;
  } catch {
    return u;
  }
};
const dominio = u => u.replace(/^\w+:\/\/(www\.)?/, '').replace(/[/?#].*$/, '');
/// Sin icono, la inicial sobre un color, siempre el mismo para la misma web.
const icono = x => {
  const o = origen(x.url),
    d = iconos.get(o);
  if (d) return el('img', { src: d, alt: '', draggable: false });
  const i = el('i', { textContent: (x.titulo || '?')[0].toUpperCase(), data: { o } });
  let h = 0;
  for (const c of dominio(x.url).replace(/:\d+$/, '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  i.style.background = `hsl(${h % 360} 58% 46%)`;
  return i;
};
async function traeIconos(l) {
  const faltan = new Map();
  for (const { url } of l) if (!iconos.has(origen(url))) faltan.set(origen(url), url);
  if (!faltan.size) return;
  const r = (await di('iconos-web', [...faltan.values()])) || {};
  for (const [o, u] of faltan) if (r[u]) iconos.set(o, r[u]);
  for (const i of document.querySelectorAll('i[data-o]')) {
    const d = iconos.get(i.dataset.o);
    if (d) i.replaceWith(el('img', { src: d, alt: '', draggable: false }));
  }
}

let relojAviso;
/// Con `vuelve`, lleva un botón para deshacer lo que se acaba de hacer.
function avisa(texto, vuelve) {
  if (!texto) return;
  $('av').replaceChildren(el('span', { textContent: texto }));
  if (vuelve) $('av').append(el('button', { textContent: t('comun.deshacer'), onclick: () => deshaz() }));
  $('av').classList.add('si');
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => $('av').classList.remove('si'), vuelve ? 8000 : 5000);
}

// Un menú a la vez. Cada opción es { t, f }; con `sub`, abre otras en el mismo sitio, y `nodo` es algo ya hecho. `si` pone una marca y `no` la apaga.
let menuAbierto = null;
function cierraMenu() {
  const m = menuAbierto;
  menuAbierto = null;
  m?.e.remove();
  m?.vuelve?.focus?.({ preventScroll: true });
  alCerrarAlgo();
}
function menu(x, y, opciones) {
  const vuelve = menuAbierto?.vuelve || document.activeElement;
  menuAbierto?.e.remove();
  const e = el('div', { className: 'menu', tabIndex: -1, role: 'menu' }),
    cierra = f => {
      cierraMenu();
      f?.();
    },
    pon = (l, atras) => {
      e.replaceChildren(
        ...[atras && { t: '‹ ' + t('comun.volver'), f: () => pon(opciones), dentro: true }, ...l]
          .filter(Boolean)
          .map(o =>
            o === '-'
              ? el('hr')
              : o.nodo ||
                el(
                  'button',
                  {
                    type: 'button',
                    className: (o.si ? 'si ' : '') + (o.mal ? 'mal' : ''),
                    disabled: !!o.no,
                    onclick: () => (o.sub ? pon(o.sub(), true) : o.dentro ? o.f() : cierra(o.f)),
                  },
                  el('span', { textContent: o.t, title: o.t }),
                  o.sub && el('small', { textContent: '›' }),
                ),
          ),
      );
      for (const b of e.children)
        if (b.tagName !== 'DIV') b.setAttribute('role', b.tagName === 'HR' ? 'separator' : 'menuitem');
      const { width: w, height: h } = e.getBoundingClientRect();
      e.style.left = Math.max(6, Math.min(x, innerWidth - w - 6)) + 'px';
      e.style.top = Math.max(6, Math.min(y, innerHeight - h - 6)) + 'px';
      e.focus();
    };
  e.onkeydown = k => {
    const l = [...e.querySelectorAll('button:enabled')],
      n = l.indexOf(document.activeElement),
      v = { ArrowDown: n + 1, ArrowUp: n < 0 ? l.length - 1 : n - 1, Home: 0, End: l.length - 1 }[k.key];
    if (v !== undefined && l.length) {
      k.preventDefault();
      l.at(v % l.length).focus();
    }
  };
  document.body.append(e);
  menuAbierto = { e, vuelve };
  pon(opciones);
}
/// Debajo del botón que lo abre.
const menuDe = (b, l) => {
  const r = b.getBoundingClientRect();
  menu(r.left, r.bottom + 2, l);
};
addEventListener('pointerdown', e => menuAbierto && !menuAbierto.e.contains(e.target) && cierraMenu(), true);
addEventListener('blur', () => menuAbierto && cierraMenu());
addEventListener('resize', () => menuAbierto && cierraMenu());

/// Un cuadro con sus campos. `acepta` guarda; si devuelve un texto, es lo que está mal y el cuadro sigue abierto.
function cuadro(titulo, campos, acepta, si = t('comun.guardar')) {
  const mal = el('p', { className: 'falla', role: 'alert' }),
    f = el(
      'form',
      {
        onsubmit: async e => {
          e.preventDefault();
          const r = await acepta?.();
          if (typeof r === 'string') mal.textContent = r;
          else d.close();
        },
      },
      el('h2', { textContent: titulo }),
      campos,
      mal,
      el(
        'div',
        { className: 'pie' },
        acepta && el('button', { type: 'button', textContent: t('comun.cancelar'), onclick: () => d.close() }),
        el('button', { className: 'si', textContent: acepta ? si : t('comun.hecho') }),
      ),
    ),
    d = el('dialog', {}, f);
  d.onclose = () => {
    d.remove();
    alCerrarAlgo();
  };
  document.body.append(d);
  d.showModal();
  f.querySelector('input')?.select();
  return d;
}
const campo = (t, e) => el('label', { className: 'campo' }, el('span', { textContent: t }), e);
/// Varios botones de los que se elige uno.
function elige(t, opciones, v, f, clase = '') {
  const l = opciones.map(([k, dentro, title]) =>
    el(
      'button',
      {
        type: 'button',
        title: title || '',
        ariaPressed: String(k === v),
        onclick: e => {
          for (const b of l) b.ariaPressed = String(b === e.currentTarget);
          f(k);
        },
      },
      dentro,
    ),
  );
  return el(
    'div',
    { className: 'campo' },
    el('span', { textContent: t }),
    el('div', { className: 'op ' + clase, role: 'group', ariaLabel: t }, l),
  );
}
/// Los colores de las columnas, para elegir uno. `antes` son opciones que van delante.
const muestras = (t, v, f, antes = []) =>
  elige(
    t,
    [
      ...antes,
      ...E.colores.map(([k, nombre]) => {
        const i = el('i');
        i.style.background = k;
        return [k, i, nombre];
      }),
    ],
    v,
    f,
    'colores',
  );
/// Y además, cualquier otro.
const eligeColor = (titulo, v, f, antes) => {
  const e = muestras(titulo, v, f, antes),
    otro = el('input', {
      type: 'color',
      value: v || E.colores[0][0],
      title: t('inicio.otroColor'),
      ariaLabel: t('inicio.otroColor'),
    });
  otro.oninput = () => {
    for (const b of e.querySelectorAll('button')) b.ariaPressed = 'false';
    f(otro.value);
  };
  e.lastChild.append(otro);
  return e;
};
