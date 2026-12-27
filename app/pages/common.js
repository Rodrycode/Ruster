// Lo que comparten las páginas internas: historial, marcadores, descargas, contraseñas y ajustes.
// serve.js junta este archivo con el de cada una. Son guiones normales, sin módulos: lo de aquí lo ven los demás.
const di = ruster.di,
  main = document.querySelector('main'),
  qui = location.hostname,
  T = {
    historial: t('paginas.historial'),
    favoritos: t('paginas.favoritos'),
    descargas: t('paginas.descargas'),
    claves: t('paginas.claves'),
    extensiones: t('paginas.extensiones'),
    ajustes: t('paginas.ajustes'),
    tareas: t('paginas.tareas'),
  };
const el = (t, p = {}, ...h) => {
  const e = Object.assign(document.createElement(t), p);
  e.append(...h.flat().filter(x => x != null && x !== false));
  return e;
};
document.title = T[qui];
document.querySelector('aside').append(
  // El de tareas se abre desde el menú; aquí solo sale cuando se está en él.
  ...Object.entries(T)
    .filter(([k]) => k !== 'tareas' || k === qui)
    .map(([k, t]) => el('a', { href: `ruster://${k}/`, textContent: t, className: k === qui ? 'si' : '' })),
);
let rel;
const avisa = t => {
  if (!t) return;
  const a = document.getElementById('av');
  a.textContent = t;
  a.style.display = 'block';
  clearTimeout(rel);
  rel = setTimeout(() => (a.style.display = 'none'), 6000);
};
const fila = (...h) => el('div', { className: 'f' }, ...h),
  txt = (t, s, l) =>
    el(
      'div',
      {},
      el('p', { textContent: t, className: l ? 'largo' : '' }),
      s && el('small', { textContent: s, className: l ? 'largo' : '' }),
    ),
  bot = (t, f) => el('button', { className: 'b', textContent: t, onclick: f }),
  quita = (t, f) => el('button', { className: 'q', textContent: t, onclick: f }),
  nada = t => el('section', {}, el('div', { className: 'v', textContent: t }));
const web = x =>
    el(
      'div',
      {},
      el('p', {}, el('a', { className: 'w', href: x.url, textContent: x.titulo || x.url })),
      el('small', { textContent: x.url }),
    ),
  ico = x => {
    if (x.icono) return el('img', { src: x.icono, alt: '' });
    const i = el('i', { textContent: (x.titulo || '?')[0].toUpperCase() });
    let h = 0,
      s = x.url;
    try {
      s = new URL(x.url).hostname.replace(/^www\./, '');
    } catch {}
    for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    i.style.background = `hsl(${h % 360} 58% 46%)`;
    return i;
  };

/// Lo que pinta cada página. `ver` la vuelve a pintar; si llega tarde y ya se ha pedido otra vez, no cuenta.
let contenido,
  turno = 0;
const cuerpo = el('div');
async function ver(x) {
  const t = ++turno,
    r = await contenido(Array.isArray(x) ? x : undefined);
  if (t === turno) cuerpo.replaceChildren(...[r].flat(3).filter(Boolean));
}
/// `f` da lo que va dentro; `arriba`, lo que se queda fijo entre el título y lo demás.
function pagina(f, ...arriba) {
  contenido = f;
  main.append(el('h1', { textContent: T[qui] }), ...arriba, cuerpo);
  ver();
}
