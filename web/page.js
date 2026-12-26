// Lo poco que hace falta: el tema, el movimiento de la portada, la muestra de las columnas y destacar el sistema de quien mira.
const raiz = document.documentElement,
  $$ = s => [...document.querySelectorAll(s)];

// El tema. Las capturas también cambian: su `media` mira al sistema, y aquí se le dice lo elegido.
const grupo = document.querySelector('.tema');
function pinta(t) {
  if (t === 'auto') delete raiz.dataset.tema;
  else raiz.dataset.tema = t;
  for (const s of $$('source[data-oscuro]'))
    s.media = t === 'auto' ? '(prefers-color-scheme: dark)' : t === 'oscuro' ? 'all' : 'not all';
  for (const b of grupo.children) b.setAttribute('aria-pressed', String(b.dataset.t === t));
}
grupo.hidden = false;
grupo.onclick = e => {
  const t = e.target.closest('button')?.dataset.t;
  if (!t) return;
  pinta(t);
  try {
    t === 'auto' ? localStorage.removeItem('tema') : localStorage.setItem('tema', t);
  } catch {}
};
pinta(raiz.dataset.tema || 'auto');

// El movimiento. Solo `transform`, y todo quieto si se ha pedido menos.
const quieto = matchMedia('(prefers-reduced-motion: reduce)'),
  portada = document.querySelector('.portada'),
  barra = document.querySelector('.barra'),
  // Cuánto baja cada capa por cada punto que se baja: las de delante, menos. La ventana sube, y se lleva al gallo.
  capas = [
    ['.estrellas', 0.5],
    ['.astro', 0.55],
    ['.lejos', 0.3],
    ['.medio', 0.17],
    ['.cerca', 0.05],
    ['.ventana', -0.1],
  ].map(([s, k]) => [document.querySelector(s), k]),
  // Los anuncios, en el orden en que salen: a cuántos puntos de haber bajado, hacia dónde (en anchos de la ventana) y cuánto giran.
  anuncios = [
    ['.premio', 10, -0.75, -0.12, -75],
    ['.oferta', 50, 0.7, -0.16, 80],
    ['.banner', 100, -0.1, -0.6, -28],
    ['.virus', 150, 0.75, 0.1, 95],
    ['.spot', 200, -0.8, 0.12, -85],
    ['.galletas', 250, 0.12, 0.55, 22],
  ].map(([s, ...l]) => [document.querySelector(s), ...l]),
  sueltos = $$('[data-p]').map(e => [e, +e.dataset.p]),
  compara = document.querySelector('.compara'),
  rango = compara.querySelector('input');
let pedido = false,
  tocado = false;
/// De -1, cuando asoma por abajo, a 1, cuando se va por arriba. 0 es justo en medio.
const paso = e => {
  const r = e.getBoundingClientRect();
  return (innerHeight / 2 - r.top - r.height / 2) / (innerHeight / 2 + r.height / 2);
};
const corta = n => compara.style.setProperty('--corte', n + '%');
function mueve() {
  pedido = false;
  const y = scrollY,
    menos = innerWidth < 860 ? 0.5 : 1;
  barra.classList.toggle('baja', y > 24);
  if (quieto.matches) return;
  if (y <= portada.offsetHeight) {
    for (const [e, k] of capas) e.style.transform = `translate3d(0, ${(y * k * menos).toFixed(1)}px, 0)`;
    const w = portada.offsetWidth;
    for (const [e, desde, x, z, giro] of anuncios) {
      const t = Math.max(0, Math.min(1, (y - desde * menos) / (230 * menos))),
        // Un tironcito hacia atrás y luego deprisa: como si los soplaran.
        v = t * t * (2.2 * t - 1.2);
      e.style.transform = t
        ? `translate3d(${(x * w * v).toFixed(1)}px, ${(z * w * v).toFixed(1)}px, 0) rotate(${(giro * v).toFixed(1)}deg)`
        : '';
      e.style.opacity = t < 0.8 ? '' : ((1 - t) * 5).toFixed(2);
      e.style.visibility = t < 1 ? '' : 'hidden';
    }
  }
  for (const [e, k] of sueltos) {
    const n = paso(e.parentElement);
    if (Math.abs(n) < 1.2) e.style.transform = `translate3d(0, ${(-n * k * 300 * menos).toFixed(1)}px, 0)`;
  }
  // El escudo pasa solo por la página al llegar a ella, hasta que alguien lo coge.
  const s = paso(compara);
  if (!tocado && Math.abs(s) < 1.2) {
    const n = Math.round(Math.max(6, Math.min(94, 50 + s * 150)));
    rango.value = n;
    corta(n);
  }
}
const pide = () => {
  if (!pedido) requestAnimationFrame(mueve);
  pedido = true;
};
addEventListener('scroll', pide, { passive: true });
addEventListener('resize', pide);
quieto.addEventListener('change', () => {
  for (const [e] of [...capas, ...sueltos]) e.style.transform = '';
  pide();
});
rango.oninput = () => {
  tocado = true;
  corta(rango.value);
};
mueve();

// El gallo canta al llegar, y los anuncios tiemblan. Si se le pulsa, los echa de golpe; al rato vuelven, como en la vida.
const gallo = document.querySelector('.canta'),
  relojes = [];
const canta = echa => {
  relojes.forEach(clearTimeout);
  relojes.length = 0;
  portada.classList.remove('cantando');
  void portada.offsetWidth;
  portada.classList.add('cantando');
  if (echa) relojes.push(setTimeout(() => portada.style.setProperty('--ido', 1), 330));
  relojes.push(
    setTimeout(() => portada.style.setProperty('--ido', 0), 2600),
    setTimeout(() => portada.classList.remove('cantando'), 3500),
  );
};
gallo.onclick = () => canta(true);
if (!quieto.matches) setTimeout(canta, 900, false);

// La muestra: las páginas del historial se añaden a la otra columna, como en Ruster. Del historial no sale nada.
const mia = document.querySelector('.mia'),
  aqui = mia.querySelector('.aqui');
const anade = a => {
  if ($$('.mia a').some(x => x.dataset.i === a.dataset.i)) return;
  const n = a.cloneNode(true);
  n.removeAttribute('style');
  n.className = '';
  n.removeAttribute('role');
  n.removeAttribute('tabindex');
  aqui.before(n);
  if ($$('.mia a').length > 5) aqui.hidden = true;
};
for (const a of $$('.tablero .col:not(.mia) a')) {
  a.tabIndex = 0;
  a.setAttribute('role', 'button');
  a.title = 'Arrástrala a la otra columna, o pulsa Intro';
  let x, y;
  const dentro = e => {
    const r = mia.getBoundingClientRect();
    return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
  };
  a.onpointerdown = e => {
    if (e.button) return;
    x = e.clientX;
    y = e.clientY;
    a.setPointerCapture(e.pointerId);
    a.classList.add('lleva');
  };
  a.onpointermove = e => {
    if (!a.classList.contains('lleva')) return;
    a.style.transform = `translate(${e.clientX - x}px, ${e.clientY - y}px)`;
    mia.classList.toggle('encima', dentro(e));
  };
  const suelta = e => {
    if (!a.classList.contains('lleva')) return;
    if (e.type === 'pointerup' && dentro(e)) anade(a);
    a.classList.remove('lleva');
    a.style.transform = '';
    mia.classList.remove('encima');
  };
  a.onpointerup = a.onpointercancel = suelta;
  a.onkeydown = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    anade(a);
  };
}

// La descarga de quien mira. En un Mac el navegador no dice si el chip es de Apple o de Intel: se le lleva a elegir.
const ua = navigator.userAgent,
  suyo = /iPhone|iPad|Android/.test(ua)
    ? ''
    : /Windows NT 1\d/.test(ua)
      ? 'windows'
      : /Windows/.test(ua)
        ? 'windows7'
        : /Mac/.test(ua)
          ? 'mac'
          : /Linux|X11/.test(ua)
            ? 'linux'
            : '';
const filas = suyo
    ? $$(`.lista li[data-s^="${suyo}"]`).filter(l => suyo !== 'windows' || l.dataset.s === 'windows')
    : [],
  boton = document.querySelector('.bajar-ya .boton');
for (const l of filas) l.classList.add('tuyo');
if (boton?.dataset.hay && filas.length) {
  const uno = filas.length === 1 ? filas[0].querySelector('a') : null;
  boton.textContent =
    'Descargar para ' + { windows: 'Windows', windows7: 'Windows 7', mac: 'Mac', linux: 'Linux' }[suyo];
  if (uno) boton.href = uno.href;
}
