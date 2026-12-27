// ruster://lectura/ Lo que se enseña aquí viene de una web. Se monta nodo a nodo con lo que ha dejado pasar reading/article.js, nunca como
// HTML, y esta página no puede pedir más que lo que hay en reading/reader.js.
const pide = ruster.lectura,
  raiz = document.documentElement,
  sitio = document.getElementById('articulo'),
  mandos = document.getElementById('mandos');
const el = (t, p = {}, ...h) => {
  const e = Object.assign(document.createElement(t), p);
  e.append(...h.filter(Boolean));
  return e;
};
/// Lo que se pone en cada cosa. Lo que no esté aquí, no.
const LLEVA = ['href', 'src', 'alt', 'width', 'height', 'colspan', 'rowspan', 'start', 'lang', 'dir'];
function monta(x) {
  if (typeof x === 'string') return document.createTextNode(x);
  const [etiqueta, atributos, hijos] = x,
    e = document.createElement(etiqueta);
  for (const k of LLEVA) if (atributos?.[k] != null) e.setAttribute(k, atributos[k]);
  if (etiqueta === 'a') e.rel = 'noopener noreferrer';
  if (etiqueta === 'img') {
    e.loading = 'lazy';
    e.decoding = 'async';
    e.referrerPolicy = 'no-referrer';
    // Sin red o cortada por el escudo: se queda su descripción, sin el hueco.
    e.onerror = () => e.replaceWith(e.alt ? el('span', { className: 'sin', textContent: e.alt }) : '');
  }
  e.append(...hijos.map(monta));
  // Una tabla ancha se desplaza ella, no la página.
  return etiqueta === 'table' ? el('div', { className: 'tabla' }, e) : e;
}
const NS = 'http://www.w3.org/2000/svg';
const dibujo = d => {
  const s = document.createElementNS(NS, 'svg'),
    p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', d);
  s.append(p);
  return s;
};
const boton = (title, d, onclick) => el('button', { title, ariaLabel: title, onclick }, dibujo(d));

let vista;
function pinta() {
  for (const k of ['letra', 'ancho', 'tema']) raiz.dataset[k] = vista[k];
  raiz.style.setProperty('--tamano', vista.tamano + 'px');
  for (const b of mandos.querySelectorAll('[data-k]')) b.ariaPressed = String(vista[b.dataset.k] === b.dataset.v);
}
const cambia = async x => {
  vista = (await pide('vista', x)) || vista;
  pinta();
};
function ajustes() {
  const grupo = (nombre, k, l) =>
      el(
        'div',
        { className: 'grupo', role: 'group', ariaLabel: nombre },
        ...l.map(([v, textContent]) => {
          const b = el('button', { textContent, onclick: () => cambia({ [k]: v }) });
          b.dataset.k = k;
          b.dataset.v = v;
          return b;
        }),
      ),
    tamano = (textContent, title, n) =>
      el('button', { textContent, title, onclick: () => cambia({ tamano: vista.tamano + n }) });
  return el(
    'div',
    { id: 'vista', hidden: true },
    el(
      'div',
      { className: 'grupo', role: 'group', ariaLabel: t('lectura.tamano') },
      tamano('A−', t('lectura.masPequena'), -1),
      tamano('A+', t('lectura.masGrande'), 1),
    ),
    grupo(t('lectura.letra'), 'letra', [
      ['serif', t('lectura.conRemates')],
      ['sans', t('lectura.sinRemates')],
    ]),
    grupo(t('lectura.ancho'), 'ancho', [
      ['estrecho', t('lectura.estrecho')],
      ['normal', t('lectura.normal')],
      ['ancho', t('lectura.masAncho')],
    ]),
    grupo(t('lectura.color'), 'tema', [
      ['auto', t('lectura.automatico')],
      ['claro', t('lectura.claro')],
      ['sepia', t('lectura.sepia')],
      ['oscuro', t('lectura.oscuro')],
    ]),
  );
}
pide('articulo').then(a => {
  if (!a) return; // Ruster ya va a la página de verdad.
  vista = a.vista;
  document.title = a.pestana || a.titulo;
  const caja = ajustes(),
    abre = boton(t('lectura.letraYColores'), 'M3 18L8 6l5 12M5 14h6M15 18v-7M15 14.500a2.500 2.500 0 0 1 5 0V18', () =>
      ver(caja.hidden),
    ),
    ver = si => {
      caja.hidden = !si;
      abre.ariaExpanded = String(si);
    };
  ver(false);
  mandos.append(
    abre,
    boton(t('lectura.volverPagina'), 'M6 6l12 12M18 6L6 18', () => pide('sale')),
    caja,
  );
  addEventListener('pointerdown', e => {
    if (!mandos.contains(e.target)) ver(false);
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || caja.hidden) return;
    ver(false);
    abre.focus();
  });
  if (a.lang) sitio.lang = a.lang;
  if (a.dir) sitio.dir = a.dir;
  sitio.append(
    el(
      'header',
      {},
      el('a', { className: 'web', href: a.url, textContent: a.sitio, rel: 'noopener noreferrer' }),
      el('h1', { textContent: a.titulo }),
      el('p', { textContent: [a.autor, t('lectura.minutos', { n: a.minutos })].filter(Boolean).join(' · ') }),
    ),
    el('div', { id: 'cuerpo' }, ...a.cuerpo.map(monta)),
  );
  if (a.cortado) sitio.append(el('p', { className: 'corte', textContent: t('lectura.cortado') }));
  pinta();
  pide('lista');
  // Al guardar la página queda solo el artículo.
  for (const g of document.querySelectorAll('script')) g.remove();
});
