// El buscador, que mira en las páginas de todas las columnas y también en la web, y el arranque de la página.
const q = document.querySelector('input[name=q]'),
  res = $('res'),
  oscuro = matchMedia('(prefers-color-scheme: dark)');
let ponTema = t => {
  document.documentElement.classList.toggle('oscuro', t === 'oscuro' || (t !== 'claro' && oscuro.matches));
};
ponTema();
oscuro.onchange = () => ponTema(E.vista.tema);

let elegido = -1,
  relojBusca,
  busqueda = 0,
  buscador = '';
const opciones = () => [...res.querySelectorAll('.fila a, .en-web')];
function cierraRes() {
  clearTimeout(relojBusca);
  busqueda++;
  res.hidden = true;
  elegido = -1;
}
const buscaWeb = () => q.value.trim() && di('buscar', q.value);
async function buscaPaginas() {
  const t = q.value.trim(),
    n = ++busqueda;
  if (!t) return cierraRes();
  const l = (await di('paginas-busca', t)) || [];
  if (n !== busqueda) return;
  elegido = -1;
  res.replaceChildren(
    ...l.map(resultado),
    !l.length ? el('p', { className: 'vacia', textContent: 'No está en ninguna columna' }) : '',
    el('button', {
      type: 'button',
      className: 'en-web',
      textContent: `Buscar «${t}» en ${buscador}`,
      onclick: buscaWeb,
    }),
  );
  res.hidden = false;
  res.scrollTop = 0;
  traeIconos(l);
}
function resultado(p) {
  const a = el(
      'a',
      { href: p.url, title: p.url, draggable: false },
      icono(p),
      el(
        'span',
        { className: 't' },
        el('span', { textContent: p.titulo }),
        el('small', { textContent: p.url.replace(/^https?:\/\/(www\.)?/, '') }),
      ),
      el(
        'span',
        { className: 'en' },
        E.columnas
          .filter(c => p.en.includes(c.id))
          .map(c => {
            const s = el('b', { textContent: c.nombre });
            if (c.color) s.style.borderColor = c.color;
            return s;
          }),
      ),
    ),
    mas = boton('puntos', 'Opciones de la página', () => menuDe(mas, opcionesPagina(p))),
    e = el('div', { className: 'fila' }, a, mas);
  alPulsar(a, p.url);
  e.oncontextmenu = m => {
    m.preventDefault();
    menu(m.clientX, m.clientY, opcionesPagina(p));
  };
  return e;
}
q.oninput = () => {
  if (document.body.classList.contains('privada')) return;
  clearTimeout(relojBusca);
  relojBusca = setTimeout(buscaPaginas, 100);
};
q.onfocus = () => q.value.trim() && q.oninput();
q.onkeydown = k => {
  if (k.key !== 'ArrowDown' && k.key !== 'ArrowUp') return;
  const l = opciones();
  if (res.hidden || !l.length) return;
  k.preventDefault();
  // Un sitio de más: el del propio texto, sin nada elegido.
  elegido = ((elegido + (k.key === 'ArrowDown' ? 1 : -1) + l.length + 2) % (l.length + 1)) - 1;
  l.forEach((a, i) => (a.closest('.fila') || a).classList.toggle('m', i === elegido));
  l[elegido]?.scrollIntoView({ block: 'nearest' });
};
document.forms[0].onsubmit = e => {
  e.preventDefault();
  const a = opciones()[elegido];
  if (!res.hidden && a) a.click();
  else buscaWeb();
};
addEventListener('pointerdown', e => {
  if (!res.hidden && !e.target.closest('form,.menu,dialog')) cierraRes();
});
addEventListener('keydown', k => {
  if (k.key === 'Escape') {
    if (menuAbierto) cierraMenu();
    else if (!res.hidden) cierraRes();
  }
  if (
    (k.ctrlKey || k.metaKey) &&
    !k.shiftKey &&
    k.key.toLowerCase() === 'z' &&
    !k.target.matches('input') &&
    !document.body.classList.contains('privada')
  ) {
    k.preventDefault();
    deshaz();
  }
});

di('inicio').then(d => {
  buscador = d.buscador;
  $('r').hidden = !d.anterior;
  $('r').onclick = () => di('recuperar');
  document.body.classList.add(d.privada ? 'privada' : 'lista-ya');
  q.placeholder = 'Busca en ' + d.buscador + (d.privada ? '' : ' o en tus columnas');
  if (d.privada) return;
  const vuelve = boton('deshacer', 'Deshacer', deshaz);
  vuelve.id = 'deshacer';
  vuelve.hidden = true;
  $('botones').prepend(
    vuelve,
    el('button', { type: 'button', id: 'nueva', onclick: () => cuadroColumna() }, dibujo('mas'), 'Columna'),
    Object.assign(boton('ajustes', 'Personalizar el inicio', cuadroVista), { id: 'vista' }),
  );
  // Detrás de la última, como otra columna por estrenar.
  $('cols').append(
    el(
      'button',
      { type: 'button', id: 'otra-col', onclick: () => cuadroColumna() },
      dibujo('mas'),
      'Añadir otra columna',
    ),
  );
  ruster.oye(() => trae());
  trae();
});
