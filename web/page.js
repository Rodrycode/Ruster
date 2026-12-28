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
  recorrido = document.querySelector('.recorrido'),
  ventana = document.querySelector('.ventana'),
  canta = ventana.querySelector('.canta'),
  /// Lo que encoge el gallo cuando la ventana se para.
  GALLO = 0.65,
  // Cuánto sube cada capa por cada punto que se baja: el paisaje está quieto, y lo de delante se mueve más.
  capas = [
    ['.estrellas', -0.02],
    ['.astro', -0.075],
    ['.lejos', -0.012],
    ['.medio', -0.03],
    ['.cerca', -0.055],
  ].map(([s, k]) => [document.querySelector(s), k]),
  // Los anuncios, en el orden en que salen: hacia dónde (en anchos de la pantalla) y cuánto giran.
  anuncios = [
    ['.premio', -0.75, -0.12, -75],
    ['.oferta', 0.7, -0.16, 80],
    ['.banner', -0.1, -0.6, -28],
    ['.virus', 0.75, 0.1, 95],
    ['.spot', -0.8, 0.12, -85],
    ['.galletas', 0.12, 0.55, 22],
  ].map(([s, ...l]) => [document.querySelector(s), ...l]),
  sueltos = $$('[data-p]').map(e => [e, +e.dataset.p]),
  compara = document.querySelector('.compara'),
  rango = compara.querySelector('input');
let pedido = false,
  sitio = { inicio: 0, encoge: 1, ritmo: 1, salen: [] },
  tocado = false;
/// De -1, cuando asoma por abajo, a 1, cuando se va por arriba. 0 es justo en medio.
const paso = e => {
  const r = e.getBoundingClientRect();
  return (innerHeight / 2 - r.top - r.height / 2) / (innerHeight / 2 + r.height / 2);
};
const corta = n => compara.style.setProperty('--corte', n + '%');
/// Dónde se para la ventana y cuánto encoge, para que se vean enteros ella y el gallo. Se queda quieta mientras se van los anuncios.
function mide() {
  if (quieto.matches) {
    ventana.style.removeProperty('--tope');
    recorrido.style.removeProperty('--tramo');
    ventana.style.transform = canta.style.transform = '';
    return;
  }
  // La ventana, justo en medio de lo que deja libre el menú; el gallo, más pequeño, tiene que caber en el hueco de encima.
  const alto = ventana.offsetHeight,
    hueco = innerHeight - 64,
    encoge = Math.min(1, Math.max(0.45, (hueco / 2 - 8) / (canta.offsetHeight * GALLO + alto / 2))),
    abajo = (hueco - alto * encoge) / 2,
    y = recorrido.getBoundingClientRect().top + scrollY,
    tope = Math.min(y, innerHeight - abajo - alto),
    ritmo = innerWidth < 860 ? 0.6 : 1;
  // En un móvil hay menos: solo cuentan los que se ven. Sale uno cada 120 puntos, y tarda 230 en irse.
  const salen = anuncios.filter(([e]) => e.offsetParent !== null);
  sitio = { inicio: y - tope, encoge, ritmo, salen };
  ventana.style.setProperty('--tope', tope + 'px');
  recorrido.style.setProperty('--tramo', (120 * salen.length + 260) * ritmo + 'px');
}
function mueve() {
  pedido = false;
  const y = scrollY,
    menos = innerWidth < 860 ? 0.5 : 1;
  barra.classList.toggle('baja', y > 24);
  if (quieto.matches) return;
  if (y <= portada.offsetHeight) {
    for (const [e, k] of capas) e.style.transform = `translate3d(0, ${(y * k).toFixed(1)}px, 0)`;
    const { inicio, encoge, ritmo, salen } = sitio,
      t = Math.min(1, y / Math.max(160, inicio)),
      va = t * t * (3 - 2 * t);
    ventana.style.transform = `scale(${(1 + (encoge - 1) * va).toFixed(4)})`;
    canta.style.transform = `scale(${(1 + (GALLO - 1) * va).toFixed(4)})`;
    const w = portada.offsetWidth;
    for (const [i, [e, x, z, giro]] of salen.entries()) {
      const t = Math.max(0, Math.min(1, (y - inicio - (30 + 120 * i) * ritmo) / (230 * ritmo))),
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
addEventListener('resize', () => {
  mide();
  pide();
});
quieto.addEventListener('change', () => {
  for (const [e] of [...capas, ...sueltos]) e.style.transform = '';
  mide();
  pide();
});
rango.oninput = () => {
  tocado = true;
  corta(rango.value);
};
mide();
mueve();

// El gallo canta al llegar, y los anuncios tiemblan. Si se le pulsa, los echa de golpe; al rato vuelven, como en la vida.
const relojes = [];
const cantar = echa => {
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
canta.onclick = () => cantar(true);
if (!quieto.matches) setTimeout(cantar, 900, false);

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
function destaca() {
  const filas = suyo
      ? $$(`.lista li[data-s^="${suyo}"]`).filter(l => suyo !== 'windows' || l.dataset.s === 'windows')
      : [],
    boton = document.querySelector('.bajar-ya .boton');
  for (const l of filas) l.classList.add('tuyo');
  if (!boton?.dataset.hay || !filas.length) return;
  boton.textContent =
    'Descargar para ' + { windows: 'Windows', windows7: 'Windows 7', mac: 'Mac', linux: 'Linux' }[suyo];
  if (filas.length === 1) boton.href = filas[0].querySelector('a').href;
}
destaca();

// Al volver a una pestaña de hace días, el navegador enseña la copia que guardó, con la versión de entonces. Se mira en esta misma web
// si hay otra más nueva y se cambian la versión y las descargas, sin recargar.
let mirado = 0;
async function alDia() {
  if (document.hidden || Date.now() - mirado < 6e4) return;
  mirado = Date.now();
  try {
    const r = await fetch(location.pathname, { cache: 'no-store' });
    if (!r.ok) return;
    const d = new DOMParser().parseFromString(await r.text(), 'text/html'),
      version = x => x.querySelector('.version a')?.href,
      partes = ['.bajar-ya', '.version', '.lista'].map(q => [document.querySelector(q), d.querySelector(q)]);
    if (version(d) === version(document) || partes.some(([a, b]) => !a || !b)) return;
    for (const [a, b] of partes) a.replaceWith(b);
    destaca();
  } catch {}
}
alDia();
document.addEventListener('visibilitychange', alDia);
addEventListener('pageshow', e => e.persisted && alDia());
