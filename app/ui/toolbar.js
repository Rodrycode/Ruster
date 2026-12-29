const $ = i => document.getElementById(i),
  di = ruster.di,
  NS = 'http://www.w3.org/2000/svg';
const el = (t, p = {}, ...h) => {
  const e = Object.assign(document.createElement(t), p);
  e.append(...h);
  return e;
};
const equis = () => {
  const s = document.createElementNS(NS, 'svg'),
    p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  p.setAttribute('d', 'M6 6l12 12M18 6L6 18');
  s.append(p);
  return s;
};
const altavoz = m => {
  const s = document.createElementNS(NS, 'svg'),
    p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  p.setAttribute('d', 'M4 10v4h4l5 4V6L8 10z' + (m ? 'M17 10l4 4M21 10l-4 4' : 'M17 9a4 4 0 0 1 0 6'));
  s.append(p);
  return s;
};
document.body.classList.add(...location.hash.slice(1).split(',').filter(Boolean));
for (const b of document.querySelectorAll('[data-o]')) b.onclick = () => di(b.dataset.o);
// Va dentro de la casilla: si se quedara con el foco, parecería que se está escribiendo.
for (const k of ['lectura', 'luego']) $(k).onmousedown = v => v.preventDefault();
$('nueva').onclick = () => di('nueva');
$('menu').onclick = () => di('menu');
const u = $('u'),
  fichas = new Map(),
  rotulos = new Map();
let e = {},
  tocada = false,
  lista = [],
  marcada = 0,
  arrastre = null;

ruster.oye('estado', d => {
  e = d;
  const c = document.body.classList;
  c.toggle('lejos', !d.enfocada);
  c.toggle('completa', d.completa);
  c.toggle('entera', d.entera);
  columna(d.columna);
  // Se reaprovechan las fichas para no cortar un clic ni un arrastre a medias.
  const ids = new Set(d.pestanas.map(p => p.id));
  for (const [i, f] of fichas)
    if (!ids.has(i)) {
      f.remove();
      fichas.delete(i);
    }
  for (const [i, r] of rotulos)
    if (!d.grupos.some(g => g.id === i)) {
      r.remove();
      rotulos.delete(i);
    }
  // Delante de la primera de cada grupo va su rótulo.
  const orden = [];
  let previo = null;
  for (const p of d.pestanas) {
    const g = d.grupos.find(x => x.id === p.grupo);
    if (g && g.id !== previo) {
      if (!rotulos.has(g.id)) rotulos.set(g.id, rotulo(g.id));
      rotulos.get(g.id).pinta(g, d.pestanas.filter(x => x.grupo === g.id).length);
      orden.push(rotulos.get(g.id));
    }
    previo = g?.id;
    let f = fichas.get(p.id);
    if (!f) fichas.set(p.id, (f = ficha(p.id)));
    f.pinta(p, p.id === d.actual, g);
    orden.push(f);
  }
  if (!arrastre)
    orden.forEach((f, i) => {
      const h = $('pestanas').children[i];
      if (h !== f) $('pestanas').insertBefore(f, h || null);
    });
  estrecha();
  if (!tocada && u.value !== d.url) {
    u.value = d.url;
    if (document.activeElement === u) u.select();
  }
  emblema();
  $('titulo').textContent = d.web || '';
  $('medio').classList.toggle('si', !!d.bajar);
  $('flotante').classList.toggle('hay', !!d.flotante);
  $('flotante').classList.toggle('si', d.flotante === 'flota');
  $('flotante').title = d.flotante === 'flota' ? t('barra.devolverVideo') : t('menu.videoFlotante');
  $('lectura').hidden = !d.lectura;
  $('lectura').classList.toggle('si', d.lectura === 'dentro');
  $('lectura').title = d.lectura === 'dentro' ? t('lectura.volverPagina') : t('lectura.titulo');
  $('traduce').className = d.traducir;
  $('traduce').title = { va: t('traducir.traduciendo'), si: t('barra.traducida') }[d.traducir] || t('barra.traducir');
  $('atras').disabled = !d.atras;
  $('adelante').disabled = !d.adelante;
  $('recarga').classList.toggle('para', !!d.cargando);
  $('recarga').title = d.cargando ? t('tele.parar') : t('comun.recargar');
  $('perfil').hidden = !d.perfil;
  if (d.perfil) {
    $('perfil').textContent = d.perfil.letra;
    $('perfil').style.background = d.perfil.color;
    $('perfil').title = t('barra.perfil', { nombre: d.perfil.nombre });
  }
  c.toggle('vpn', !!d.vpn);
  vpn(d);
  if (d.tor !== null)
    $('privada').textContent =
      d.tor === 'listo'
        ? d.torPais
          ? t('barra.torPais', { pais: d.torPais })
          : t('barra.torSi')
        : d.tor === 'mal' || !d.tor
          ? t('barra.torNo')
          : d.tor === 'bajando'
            ? t('barra.torPreparando')
            : t('barra.torVa', { cuanto: d.tor });
  else
    $('privada').textContent = [c.contains('privada') && t('barra.privada'), d.vpn && comoVa(d.vpn)]
      .filter(Boolean)
      .join(' · ');
  $('escudo').classList.toggle('si', d.escudo);
  $('n').textContent = d.escudo && d.quitados ? (d.quitados > 999 ? '999+' : d.quitados) : '';
  escudo(d);
  $('luego').hidden = !d.luego;
  $('luego').classList.toggle('si', d.luego === 'si');
  $('luego').title = d.luego === 'si' ? t('barra.enLista') : t('menu.guardarLuego');
  $('estrella').classList.toggle('si', d.favorita);
  $('estrella').title = d.favorita ? t('barra.guardada') : t('lecturas.guardar');
  $('estrella').style.visibility = d.interna || !d.url ? 'hidden' : '';
  $('claude').classList.toggle('si', d.claude);
  pintaExtensiones(d.extensiones);
  avance(d.avance);
  $('ya').textContent = d.hecho > 9 ? '9+' : d.hecho || '';
  $('bajar').classList.toggle('hecho', d.hecho > 0);
  if (d.hecho && !(d.avance >= 0)) $('bajar').title = t('barra.terminadas', { n: d.hecho });
  $('favoritos').classList.toggle('si', !!d.barra);
  if (d.barra) pintaBarra(d.barra);
  pareja(d.par);
});
/// «VPN» está siempre: gris si está apagada y verde al navegar desde otro país. Lleva a donde se elige.
/// El país sale al pasar el ratón y a la derecha de las pestañas.
const comoVa = ({ pais, estado }) =>
  estado === 'listo'
    ? t('barra.vpnPais', { pais })
    : estado === 'mal'
      ? t('barra.vpnNo', { pais })
      : t('barra.vpnVa', { pais, cuanto: /%/.test(estado) ? estado : '' });
function vpn({ vpn: x, tor }) {
  const b = $('vpn'),
    k = !x ? '' : x.estado === 'listo' ? 'si' : x.estado === 'mal' ? 'mal' : 'va';
  b.className = k;
  b.title = {
    '': tor === null ? t('barra.vpnApagada') : t('barra.vpnYaTor'),
    si: x?.propia ? t('barra.vpnPropia', { nombre: x.pais }) : t('barra.vpnSi', { pais: x?.pais }),
    mal: t('barra.vpnMal', { pais: x?.pais }),
    va: x && comoVa(x).trim(),
  }[k];
}
const COMO = { incognito: t('barraMarcadores.deIncognito'), tor: t('barraMarcadores.conTor') };
/// La barra de marcadores: las carpetas, los sueltos y, si no caben todos, un botón con los demás.
const bar = $('favoritos'),
  resto = el('button', {
    id: 'resto',
    title: t('barra.losDemas'),
    ariaLabel: t('barra.losDemas'),
    textContent: '»',
  });
let barraVista = '';
const debajo = e => {
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.bottom + 2 };
};
function pintaBarra(d) {
  const k = JSON.stringify(d);
  if (k === barraVista) return;
  barraVista = k;
  const cosa = (e, menu) => {
    e.draggable = true;
    e.oncontextmenu = v => {
      v.preventDefault();
      v.stopPropagation();
      menu();
    };
    return e;
  };
  const carpetas = d.carpetas.map(x => {
      const b = cosa(
        el(
          'button',
          { className: 'car', title: `${x.nombre} (${x.n})` },
          Dibujos.svg('carpeta'),
          el('span', { textContent: x.nombre }),
        ),
        () => di('menu-carpeta', x.id),
      );
      b.carpeta = x.id;
      b.onclick = () => di('abre-carpeta', { id: x.id, ...debajo(b) });
      b.ondragstart = v => v.dataTransfer.setData('ruster/carpeta', x.id);
      return b;
    }),
    sueltas = d.sueltas.map(x => {
      const a = cosa(
        el(
          'a',
          { title: [x.titulo, x.url, COMO[x.modo]].filter(Boolean).join('\n'), tabIndex: 0 },
          x.icono ? el('img', { src: x.icono, alt: '', draggable: false }) : letra(x),
          x.soloIcono ? '' : el('span', { textContent: x.titulo }),
        ),
        () => di('menu-favorito', x.url),
      );
      if (x.soloIcono) a.classList.add('solo');
      if (x.modo) a.classList.add('m-' + x.modo);
      a.setAttribute('aria-label', x.titulo + (x.modo ? `. ${COMO[x.modo]}` : ''));
      a.setAttribute('role', 'link');
      a.url = x.url;
      a.onclick = v => di('abre-marcador', { url: x.url, aparte: v.ctrlKey || v.metaKey });
      a.onkeydown = v => {
        if (v.key === 'Enter') a.onclick(v);
      };
      a.onauxclick = v => {
        if (v.button === 1) di('abre-marcador', { url: x.url, aparte: true });
      };
      a.ondragstart = v => {
        v.dataTransfer.setData('text/uri-list', x.url);
        v.dataTransfer.setData('text/plain', x.url);
        v.dataTransfer.effectAllowed = 'copyMove';
      };
      return a;
    });
  bar.replaceChildren(...carpetas, ...sueltas, resto);
  cabenBarra();
}
const cosasBarra = () => [...bar.children].filter(e => e.carpeta || e.url);
/// Esconde las que se salen, y el botón del final enseña cuántas son.
function cabenBarra() {
  const l = cosasBarra();
  for (const e of l) e.hidden = false;
  resto.hidden = true;
  const fin = bar.getBoundingClientRect().right - 10;
  if (!l.length || l.at(-1).getBoundingClientRect().right <= fin) return;
  resto.hidden = false;
  const caben = l.filter(e => e.getBoundingClientRect().right <= fin - 32).length;
  l.forEach((e, i) => (e.hidden = i >= caben));
}
resto.onclick = () => di('abre-resto', { n: cosasBarra().filter(e => e.hidden).length, ...debajo(resto) });
bar.oncontextmenu = v => {
  v.preventDefault();
  di('menu-barra');
};
// Al arrastrar: encima de una carpeta entra en ella; entre dos cosas, se queda ahí.
const marcaSitio = e => {
  for (const x of bar.querySelectorAll('.antes,.tras,.dentro')) x.classList.remove('antes', 'tras', 'dentro');
  if (e) e[0].classList.add(e[1]);
};
function sitioBarra(v) {
  const esCarpeta = v.dataTransfer.types.includes('ruster/carpeta'),
    l = cosasBarra().filter(e => !e.hidden && (esCarpeta ? e.carpeta : true));
  for (const e of l) {
    const r = e.getBoundingClientRect();
    if (v.clientX > r.right) continue;
    if (e.carpeta && !esCarpeta) return { e: [e, 'dentro'], carpeta: e.carpeta };
    if (v.clientX < r.left + r.width / 2) return { e: [e, 'antes'], antes: e.carpeta || e.url };
  }
  const sig = cosasBarra().filter(e => (esCarpeta ? e.carpeta : e.url) && !l.includes(e))[0];
  return { e: l.length ? [l.at(-1), 'tras'] : null, antes: sig ? sig.carpeta || sig.url : null };
}
bar.addEventListener('dragover', v => {
  v.preventDefault();
  marcaSitio(sitioBarra(v).e);
});
bar.addEventListener('dragleave', v => {
  if (!bar.contains(v.relatedTarget)) marcaSitio();
});
bar.addEventListener('drop', v => {
  v.preventDefault();
  const { antes, carpeta } = sitioBarra(v),
    mueve = v.dataTransfer.getData('ruster/carpeta'),
    url = v.dataTransfer
      .getData('text/uri-list')
      .split(/\r?\n/)
      .find(x => x && !x.startsWith('#')),
    // De un enlace de una página, su texto.
    titulo = new DOMParser().parseFromString(v.dataTransfer.getData('text/html'), 'text/html').body.textContent.trim();
  marcaSitio();
  if (mueve || url) di('suelta-marcador', { mueve, url, titulo, antes, carpeta });
});
/// Las extensiones fijadas y la pieza de puzle, que abre la lista de todas. Sin ninguna, no hay nada.
const PIEZA = el('button', { id: 'puzle', title: t('paginas.extensiones') }, Dibujos.svg('extensiones'));
let extsVistas = '';
const sitio = e => {
  const r = e.getBoundingClientRect();
  return { x: Math.round(r.left), der: Math.round(r.right), y: Math.round(r.bottom) };
};
PIEZA.onclick = () => di('extensiones', sitio(PIEZA));
function pintaExtensiones(l) {
  const k = JSON.stringify(l);
  if (k === extsVistas) return;
  extsVistas = k;
  const caja = $('exts');
  if (!l) return caja.replaceChildren();
  const botones = l
    .filter(x => x.fijada)
    .map(x => {
      const b = el(
        'button',
        { className: 'ext', title: x.titulo, ariaLabel: x.nombre, draggable: true },
        x.icono ? el('img', { src: x.icono, alt: '', draggable: false }) : letra({ titulo: x.nombre, url: x.id }),
      );
      if (x.texto) {
        const n = el('b', { textContent: x.texto });
        if (x.color) n.style.background = x.color;
        b.append(n);
      }
      b.id = 'ext-' + x.id;
      b.onclick = () => di('extension-pulsa', { id: x.id, ...sitio(b) });
      b.oncontextmenu = v => {
        v.preventDefault();
        di('extension-menu', x.id);
      };
      b.ondragstart = v => v.dataTransfer.setData('ruster/extension', x.id);
      b.ondragover = v => {
        if (v.dataTransfer.types.includes('ruster/extension')) b.classList.add('antes');
      };
      b.ondragleave = () => b.classList.remove('antes');
      b.ondrop = v => {
        b.classList.remove('antes');
        const id = v.dataTransfer.getData('ruster/extension');
        if (!id) return;
        v.preventDefault();
        v.stopPropagation();
        di('extension-ordena', { id, antes: x.id });
      };
      return b;
    });
  PIEZA.ondragover = v => v.preventDefault();
  PIEZA.ondrop = v => {
    const id = v.dataTransfer.getData('ruster/extension');
    if (!id) return;
    v.preventDefault();
    v.stopPropagation();
    di('extension-ordena', { id });
  };
  caja.replaceChildren(...botones, PIEZA);
}
/// Las pestañas a la izquierda: son las mismas, en vertical. Los botones de la ventana y el rótulo de privada pasan a la fila de la dirección.
let col = null;
function columna(d) {
  const c = document.body.classList,
    cambia = !!d !== !!col,
    antes = col;
  col = d;
  if (cambia) {
    c.toggle('lado', !!d);
    if (d) {
      $('nav').prepend($('semaforo'));
      $('medio').before($('privada'));
    } else {
      $('tira').prepend($('semaforo'));
      $('tira').append($('privada'));
    }
  }
  if (d?.ancho && !estira) document.body.style.setProperty('--col', d.ancho + 'px');
  c.toggle('contraida', !!d?.contraida);
  $('contrae').hidden = !d || !!d.sola;
  $('contrae').title = d?.contraida ? t('barra.ensanchar') : t('barra.contraer');
  if (cambia || antes?.contraida !== d?.contraida) setTimeout(aLaVista);
}
$('contrae').onclick = () => di('columna', { contrae: true });
let estira = null;
$('borde').onpointerdown = v => {
  if (v.button) return;
  estira = { x: v.clientX - col.ancho, ancho: col.ancho };
  $('borde').setPointerCapture(v.pointerId);
};
$('borde').onpointermove = v => {
  if (!estira) return;
  // Sin llegar a lo que haría que se contrajera sola.
  const ancho = Math.max(180, Math.min(400, innerWidth - 380, v.clientX - estira.x));
  if (ancho === estira.ancho) return;
  estira.ancho = ancho;
  document.body.style.setProperty('--col', ancho + 'px');
  di('columna', { ancho });
};
$('borde').onpointerup = $('borde').onpointercancel = () => {
  if (!estira) return;
  const { ancho } = estira;
  estira = null;
  di('columna', { ancho, fin: true });
};
/// Dos webs a la vez: de quién es cada mitad, cuál es la activa y por dónde se separan.
let par = null,
  separando = null;
const mitades = [...document.querySelectorAll('.mitad')].map(m => {
  const av = Dibujos.svg('error'),
    n = el('bdi'),
    pide = el('span', { className: 'aviso', textContent: t('barra.pregunta') }),
    q = el('button', { className: 'q' }, av, el('span', { className: 'sitio' }, n), pide),
    x = el('button', { className: 'x', title: t('barra.dejarPar'), ariaLabel: t('barra.dejarPar') }, equis());
  let id;
  q.onclick = () => di('elige', id);
  x.onclick = () => di('par-quita');
  n.dir = 'ltr';
  m.append(q, x);
  return d => {
    ({ id } = d);
    m.classList.toggle('si', d.activa);
    av.style.display = d.insegura ? '' : 'none';
    pide.hidden = !d.pregunta;
    n.textContent = d.sitio;
    q.setAttribute('aria-pressed', d.activa);
    q.title = [
      d.insegura ? t('barra.sinCifrar', { web: d.sitio }) : d.sitio,
      d.titulo,
      d.activa ? t('barra.esLaActiva') : t('barra.usarEsta'),
    ]
      .filter(Boolean)
      .join('\n');
  };
});
function pareja(d) {
  par = d;
  $('par').hidden = !d;
  if (!d) return;
  for (const [k, v] of Object.entries({ left: d.x, top: d.y, width: d.w, height: d.h })) $('par').style[k] = v + 'px';
  $('par').firstElementChild.style.width = d.a + 'px';
  d.l.forEach((x, i) => mitades[i](x));
  $('separa').ariaValueNow = Math.round(d.parte * 100);
}
{
  const s = $('separa'),
    pon = (parte, fin) => di('par-parte', { parte, fin });
  s.title = t('barra.separa');
  s.onpointerdown = v => {
    if (v.button || !par) return;
    separando = { de: v.clientX - par.a, parte: par.parte };
    s.setPointerCapture(v.pointerId);
  };
  s.onpointermove = v => {
    if (!separando || !par) return;
    const util = par.w - 8,
      a = Math.max(par.min, Math.min(util - par.min, v.clientX - separando.de));
    if (a / util === separando.parte) return;
    pon((separando.parte = a / util));
  };
  s.onpointerup = s.onpointercancel = () => {
    if (!separando) return;
    pon(separando.parte, true);
    separando = null;
  };
  s.ondblclick = () => pon(0.5, true);
  s.onkeydown = v => {
    const n = { ArrowLeft: -0.03, ArrowRight: 0.03 }[v.key];
    if (n && par) pon(par.a / (par.w - 8) + n, true);
  };
}
/// El nombre de un grupo: al pulsarlo se pliega, y con el botón derecho sale su menú.
function rotulo(id) {
  const s = el('span'),
    n = el('b'),
    r = el('button', { className: 'gr' }, s, n);
  r.grupo = id;
  r.pinta = (g, cuantas) => {
    r.plegado = g.plegado;
    r.style.setProperty('--gc', g.color);
    r.classList.toggle('plegado', g.plegado);
    // Como en Chrome: el reloj mientras Claude trabaja, y la marca al terminar.
    const marca = { va: '⏳', hecho: '✅' }[g.estado] || '';
    r.classList.toggle('mudo', !g.nombre && !marca);
    s.textContent = [marca, g.nombre].filter(Boolean).join(' ');
    n.textContent = g.plegado ? cuantas : '';
    r.setAttribute('aria-expanded', !g.plegado);
    r.title = r.ariaLabel =
      t('barra.grupo', { nombre: g.nombre || t('grupos.sinNombre'), n: cuantas }) +
      ' ' +
      t(g.plegado ? 'barra.desplegar' : 'barra.plegar') +
      (g.estado === 'va' ? ` (${t('barra.conClaude')})` : '');
  };
  r.onclick = () => di('grupo-pliega', id);
  r.oncontextmenu = v => {
    v.preventDefault();
    di('grupo-menu', id);
  };
  return r;
}
function ficha(id) {
  const ic = el('img', { alt: '' }),
    dib = el('i', { className: 'dib' }),
    g = el('div', { className: 'g' }),
    s = el('span'),
    a = el('button', { className: 'a', title: t('barra.mudo') }),
    x = el('button', { className: 'x', title: t('comun.cerrar') }, equis()),
    f = el('div', { className: 'p' }, g, ic, dib, s, a, x);
  f.setAttribute('role', 'tab');
  f.pinta = (p, si, grupo) => {
    f.fijada = p.fijada;
    f.grupo = p.grupo;
    f.classList.toggle('fija', p.fijada);
    f.classList.toggle('en', !!grupo);
    f.hidden = !!grupo?.plegado;
    if (grupo) f.style.setProperty('--gc', grupo.color);
    if (si && !f.classList.contains('si')) setTimeout(aLaVista);
    f.classList.toggle('si', si);
    f.setAttribute('aria-selected', si);
    g.hidden = !p.cargando;
    g.style.display = p.cargando ? '' : 'none';
    ic.style.display = p.cargando || !p.icono ? 'none' : '';
    if (p.icono && ic.src !== p.icono) ic.src = p.icono;
    dib.style.display = p.cargando || p.icono ? 'none' : '';
    if (dib.k !== p.dibujo) {
      dib.k = p.dibujo;
      dib.replaceChildren(...(p.dibujo ? [Dibujos.svg(p.dibujo)] : []));
    }
    s.textContent = p.titulo;
    f.classList.toggle('duerme', p.dormida);
    f.classList.toggle('conClaude', p.conClaude);
    f.classList.toggle('par', p.par === 've');
    f.title =
      p.titulo +
      [
        p.par && 'barra.enPar',
        p.fijada && 'barra.fijada',
        p.dormida && 'barra.dormida',
        p.conClaude && 'barra.conClaude',
      ]
        .filter(Boolean)
        .map(k => ` (${t(k)})`)
        .join('');
    f.ariaLabel = f.title;
    a.style.display = p.suena || p.mudo ? '' : 'none';
    if (a.m !== !!p.mudo) {
      a.m = !!p.mudo;
      a.replaceChildren(altavoz(a.m));
    }
  };
  x.onclick = () => di('cierra', id);
  a.onclick = () => di('mudo', id);
  f.onauxclick = v => {
    if (v.button === 1) di('cierra', id);
  };
  f.oncontextmenu = v => {
    v.preventDefault();
    di('menu-pestana', id);
  };
  f.onpointerdown = v => {
    if (v.button || v.target.closest('button')) return;
    di('elige', id);
    f.setPointerCapture(v.pointerId);
    arrastre = { f, id, x: v.clientX, y: v.clientY, dentro: false };
  };
  f.onpointermove = v => {
    if (!arrastre || arrastre.f !== f) return;
    // `c` es donde está el ratón a lo largo de la fila de pestañas, y `a`, a lo ancho.
    const [c, a, eje] = col ? [v.clientY, v.clientX, 'y'] : [v.clientX, v.clientY, 'x'],
      mueve = () => (f.style.transform = `translate${eje.toUpperCase()}(${c - arrastre[eje]}px)`);
    if (!arrastre.dentro && Math.abs(c - arrastre[eje]) < 6 && Math.abs(a - arrastre[col ? 'x' : 'y']) < 25) return;
    arrastre.dentro = true;
    f.classList.add('lleva');
    mueve();
    arrastre.fuera = a > (col ? col.ancho + 40 : 95) || a < -30;
    f.style.opacity = arrastre.fuera ? 0.35 : '';
    const h = [...$('pestanas').children],
      i = h.indexOf(f),
      // Las fijadas solo se mueven entre ellas, y las demás, detrás.
      l = h.filter(y => !y.hidden && !!y.fijada === !!f.fijada),
      borde = y => {
        const r = y.getBoundingClientRect();
        return col ? [r.top, r.bottom] : [r.left, r.right];
      },
      // Moviendo deprisa, el ratón puede pasar por encima de una sin tocarla: cuenta la última que ha dejado atrás.
      otra = l.findLast(y => h.indexOf(y) > i && c > borde(y)[0]) || l.find(y => h.indexOf(y) < i && c < borde(y)[1]),
      n = otra ? h.indexOf(otra) : -1;
    if (n >= 0) {
      const sitio = () => (col ? f.offsetTop : f.offsetLeft),
        antes = sitio();
      // Un grupo plegado se salta entero.
      const fin = h[n].plegado ? h.findLast(y => y.grupo === h[n].grupo) : h[n];
      $('pestanas').insertBefore(f, n > i ? fin.nextSibling : h[n]);
      f.setPointerCapture(v.pointerId); // Al cambiarla de sitio se suelta, y el ratón podría no estar ya encima.
      arrastre[eje] += sitio() - antes;
      mueve();
    }
  };
  const fin = () => {
    if (!arrastre || arrastre.f !== f) return;
    const a = arrastre;
    arrastre = null;
    f.classList.remove('lleva');
    f.style.transform = f.style.opacity = '';
    if (a.fuera) di('suelta', id);
    else if (a.dentro) di('mueve', { id, i: [...$('pestanas').querySelectorAll('.p')].indexOf(f), grupo: cae(f) });
  };
  f.onpointerup = fin;
  f.onpointercancel = () => {
    if (arrastre) arrastre.fuera = false;
    fin();
  };
  return f;
}
/// En qué grupo se queda una pestaña donde se ha soltado. En el borde, se queda en el que tuviera.
const cae = f => {
  const a = f.previousElementSibling,
    d = f.nextElementSibling;
  if (!a?.grupo || (a.plegado ?? a.hidden)) return null;
  if (a.classList.contains('gr')) return a.grupo;
  return (d?.classList.contains('p') && d.grupo === a.grupo) || f.grupo === a.grupo ? a.grupo : null;
};
/// Mientras las listas se actualizan, una luz recorre el escudo; al terminar, un destello. Si Ruster está detrás, espera a que se vea.
let porLucir = false,
  antes = '';
function escudo(d) {
  const b = $('escudo'),
    va = d.listas === 'va';
  if (d.listas !== antes) {
    if (d.listas === 'al-dia' && antes !== 'al-dia') porLucir = true;
    antes = d.listas;
  }
  b.classList.toggle('va', va);
  if (porLucir && d.enfocada) {
    porLucir = false;
    b.classList.add('destello');
    setTimeout(() => b.classList.remove('destello'), 1200);
  }
  b.title =
    (d.escudo ? t('barra.escudoSi') : t('barra.escudoNo')) +
    (va
      ? ' ' + t('barra.listasVan')
      : d.listas === 'al-dia'
        ? ' ' + t('barra.listasSi')
        : d.listas
          ? ' ' + t('barra.listasNo')
          : '');
}
/// Sin icono propio, la inicial sobre un color, siempre el mismo para la misma web.
const letra = x => {
  const i = el('i', { className: 'letra', textContent: (x.titulo || '?')[0].toUpperCase() });
  let h = 0,
    s = x.url;
  try {
    s = new URL(x.url).hostname.replace(/^www\./, '');
  } catch {}
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  i.style.background = `hsl(${h % 360} 58% 46%)`;
  return i;
};
/// El botón de descargas enseña lo que llevan, aunque su panel esté cerrado.
const avance = n => {
  const b = $('bajar'),
    va = n !== null && n !== undefined,
    pc = Math.floor(n * 100);
  b.classList.toggle('si', va);
  b.classList.toggle('busca', va && n < 0);
  $('pc').textContent = va && n >= 0 ? t('comun.porciento', { n: pc }) : '';
  $('raya').firstChild.style.width = va && n >= 0 ? pc + '%' : '';
  b.title = !va
    ? t('paginas.descargas')
    : n < 0
      ? t('barra.descargando')
      : t('barra.descargandoVa', { cuanto: t('comun.porciento', { n: pc }) });
};
const estrecha = () => {
  for (const f of fichas.values()) f.classList.toggle('estrecha', !f.fijada && !f.hidden && f.offsetWidth < 76);
};
/// Con muchas pestañas la tira se desplaza con la rueda, y la activa siempre se ve.
const aLaVista = () => {
  if (!arrastre) $('pestanas').querySelector('.si')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
$('pestanas').addEventListener(
  'wheel',
  v => {
    if (!col) $('pestanas').scrollLeft += v.deltaX || v.deltaY; // En la columna ya lo hace sola.
  },
  { passive: true },
);
addEventListener('resize', () => {
  estrecha();
  cabenBarra();
  aLaVista();
});
/// Lo de la izquierda de la dirección. Mientras se escribe, adónde lleva la fila marcada; si no, si la conexión es segura.
function emblema() {
  const f = tocada && deTexto === escrito ? lista[marcada] : null,
    c = $('candado');
  // Con un atajo, en qué buscador será.
  $('donde').hidden = !(f?.tipo === 'busca' && f.en);
  $('donde').textContent = (f?.tipo === 'busca' && f.en) || '';
  $('fav').hidden = !f?.icono;
  c.toggleAttribute('hidden', !!f?.icono);
  $('nocif').hidden = !!f || !e.abierta;
  if (f?.icono) $('fav').src = f.icono;
  c.setAttribute(
    'class',
    f ? (/^(web|ir|pestana)$/.test(f.tipo) ? 'globo' : 'lupa') : !e.url || e.interna ? 'lupa' : e.segura ? 'si' : 'no',
  );
}
/// Deja de escribir: la barra vuelve a ser la de la página.
const suelta = () => {
  tocada = false;
  emblema();
};
ruster.oye('enfoca', () => {
  suelta();
  u.value = e.url || '';
  u.focus();
  u.select();
});
// `escrito` es lo que ha tecleado la persona; en la casilla puede haber más, si se ha completado o se va por la lista.
let escrito = '',
  deTexto = '', // De qué texto es la lista que hay.
  entera = '', // Cómo queda la dirección completa de la primera fila.
  completar = false,
  movida = false;
const sugiere = () => {
  const r = $('caja').getBoundingClientRect();
  di('escribe', { t: escrito, x: Math.round(r.left), w: Math.round(r.width), i: marcada, c: completar });
};
/// Pone lo que falta de la dirección, seleccionado: si se sigue escribiendo, desaparece.
const alarga = () => {
  if (!completar || movida || u.value !== escrito || entera.length <= escrito.length) return;
  if (!entera.toLowerCase().startsWith(escrito.toLowerCase())) return;
  u.value = escrito + entera.slice(escrito.length);
  u.setSelectionRange(escrito.length, u.value.length);
};
let vuelve = false;
u.onfocus = () =>
  setTimeout(() => {
    if (!vuelve && !Casilla.conMenu()) u.select();
    vuelve = false;
  });
u.onblur = () => {
  if (Casilla.conMenu()) return; // Con su menú abierto se sigue escribiendo.
  suelta();
  di('cierra-sugerencias');
};
u.oninput = v => {
  tocada = true;
  escrito = u.value;
  marcada = 0;
  movida = false;
  // Solo al teclear al final. Al borrar, al pegar o a mitad de un acento estorbaría.
  completar = v.inputType === 'insertText' && !v.isComposing && u.selectionStart === u.value.length;
  alarga(); // Con lo que ya se sabía, sin esperar: así no parpadea.
  sugiere();
};
u.onkeydown = v => {
  if (v.isComposing) return;
  if (v.key === 'Enter') {
    const f = tocada && deTexto === escrito ? lista[marcada] : null,
      t = tocada ? escrito : u.value;
    if (f?.tipo === 'pestana') {
      suelta();
      u.value = e.url || '';
      return di('salta', f.id);
    }
    if (v.altKey) di('nueva');
    di('ir', v.ctrlKey && /^[\w-]+$/.test(t) ? `www.${t}.com` : f ? f.va : u.value);
    suelta();
  }
  if (v.key === 'Escape') {
    suelta();
    u.value = e.url || '';
    u.select();
    di('cierra-sugerencias');
  }
  if ((v.key === 'ArrowDown' || v.key === 'ArrowUp') && tocada) {
    v.preventDefault();
    const n = lista.length;
    if (!n || deTexto !== escrito) return;
    marcada = (marcada + (v.key === 'ArrowDown' ? 1 : -1) + n) % n;
    movida = true;
    const f = lista[marcada];
    u.value =
      f.tipo === 'web'
        ? (!marcada && entera) || f.url
        : f.tipo === 'pestana'
          ? f.url
          : f.tipo === 'antes'
            ? f.texto
            : escrito;
    emblema();
    sugiere();
  }
};
// Se ha elegido en su menú algo que lleva a otra página: ya no se está escribiendo.
ruster.oye('menu-cerrado', seVa => {
  if (!seVa) return;
  suelta();
  u.value = e.url || '';
});
// El panel devuelve la lista que ha pintado, para poder recorrerla con las flechas.
ruster.oye('panel', d => {
  if (d.sigue) {
    // Se ha quitado una fila desde el panel: se sigue escribiendo donde se estaba.
    vuelve = tocada = true;
    escrito = u.value = d.t;
    marcada = 0;
    movida = completar = false;
    u.focus();
    u.setSelectionRange(d.t.length, d.t.length);
  }
  if (d.t !== escrito) return;
  lista = d.filas;
  deTexto = d.t;
  if (!movida) entera = d.completa;
  alarga();
  emblema();
});
addEventListener('dragover', v => v.preventDefault());
addEventListener('drop', v => {
  v.preventDefault();
  const t = v.dataTransfer.getData('text/uri-list') || v.dataTransfer.getData('text/plain');
  if (t && v.target.closest('#nav')) di('ir', t.split('\n')[0]);
});
di('lista');
