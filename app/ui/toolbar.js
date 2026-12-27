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
$('nueva').onclick = () => di('nueva');
$('menu').onclick = () => di('menu');
const u = $('u'),
  fichas = new Map();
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
  d.pestanas.forEach((p, i) => {
    let f = fichas.get(p.id);
    if (!f) fichas.set(p.id, (f = ficha(p.id)));
    f.pinta(p, p.id === d.actual);
    if (!arrastre && $('pestanas').children[i] !== f) $('pestanas').insertBefore(f, $('pestanas').children[i] || null);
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
  $('flotante').title = d.flotante === 'flota' ? 'Devolver el vídeo a la página' : 'Vídeo flotante';
  $('atras').disabled = !d.atras;
  $('adelante').disabled = !d.adelante;
  $('recarga').classList.toggle('para', !!d.cargando);
  $('recarga').title = d.cargando ? 'Parar' : 'Recargar';
  c.toggle('vpn', !!d.vpn);
  vpn(d);
  if (d.tor !== null)
    $('privada').textContent =
      d.tor === 'listo'
        ? 'Tor conectado' + (d.torPais ? ': ' + d.torPais : '')
        : d.tor === 'mal' || !d.tor
          ? 'Tor sin conexión'
          : d.tor === 'bajando'
            ? 'Preparando Tor…'
            : 'Conectando con Tor… ' + d.tor;
  else
    $('privada').textContent = [c.contains('privada') && 'Privada', d.vpn && comoVa(d.vpn)].filter(Boolean).join(' · ');
  $('escudo').classList.toggle('si', d.escudo);
  $('n').textContent = d.escudo && d.quitados ? (d.quitados > 999 ? '999+' : d.quitados) : '';
  escudo(d);
  $('estrella').classList.toggle('si', d.favorita);
  $('estrella').title = d.favorita ? 'Guardada: cambiar dónde' : 'Guardar esta página';
  $('estrella').style.visibility = d.interna || !d.url ? 'hidden' : '';
  $('claude').classList.toggle('si', d.claude);
  pintaExtensiones(d.extensiones);
  avance(d.avance);
  $('ya').textContent = d.hecho > 9 ? '9+' : d.hecho || '';
  $('bajar').classList.toggle('hecho', d.hecho > 0);
  if (d.hecho && !(d.avance >= 0))
    $('bajar').title = d.hecho === 1 ? 'Descarga terminada' : `${d.hecho} descargas terminadas`;
  $('favoritos').classList.toggle('si', !!d.barra);
  if (d.barra) pintaBarra(d.barra);
});
/// «VPN» está siempre: gris si está apagada y verde al navegar desde otro país. Lleva a donde se elige.
/// El país sale al pasar el ratón y a la derecha de las pestañas.
const comoVa = ({ pais, estado }) =>
  estado === 'listo'
    ? 'VPN: ' + pais
    : estado === 'mal'
      ? 'VPN sin conexión: ' + pais
      : `Conectando la VPN: ${pais}… ` + (/%/.test(estado) ? estado : '');
function vpn({ vpn: x, tor }) {
  const b = $('vpn'),
    k = !x ? '' : x.estado === 'listo' ? 'si' : x.estado === 'mal' ? 'mal' : 'va';
  b.className = k;
  b.title = {
    '':
      tor === null
        ? 'VPN apagada. Pulsa para navegar desde otro país'
        : 'Esta ventana ya sale por Tor. Pulsa para elegir país',
    si: x?.propia
      ? `VPN encendida: ${x.pais}. Pulsa para cambiarla o apagarla`
      : `VPN encendida: navegas desde ${x?.pais}, por la red Tor. Pulsa para cambiarlo o apagarla`,
    mal: `La VPN no conecta con ${x?.pais}. No sale nada por tu conexión: pulsa para elegir otro país o apagarla`,
    va: x && comoVa(x).trim(),
  }[k];
}
/// La barra de marcadores: las carpetas, los sueltos y, si no caben todos, un botón con los demás.
const bar = $('favoritos'),
  resto = el('button', {
    id: 'resto',
    title: 'Los demás marcadores',
    ariaLabel: 'Los demás marcadores',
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
          { title: x.titulo + '\n' + x.url, tabIndex: 0 },
          x.icono ? el('img', { src: x.icono, alt: '', draggable: false }) : letra(x),
          el('span', { textContent: x.titulo }),
        ),
        () => di('menu-favorito', x.url),
      );
      a.setAttribute('role', 'link');
      a.url = x.url;
      a.onclick = v => di(v.ctrlKey || v.metaKey ? 'nueva-en' : 'ir', x.url);
      a.onkeydown = v => {
        if (v.key === 'Enter') a.onclick(v);
      };
      a.onauxclick = v => {
        if (v.button === 1) di('nueva-en', x.url);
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
const PIEZA = el('button', { id: 'puzle', title: 'Extensiones' }, Dibujos.svg('extensiones'));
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
  $('contrae').title = d?.contraida ? 'Ensanchar las pestañas' : 'Contraer las pestañas';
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
function ficha(id) {
  const ic = el('img', { alt: '' }),
    dib = el('i', { className: 'dib' }),
    g = el('div', { className: 'g' }),
    s = el('span'),
    a = el('button', { className: 'a', title: 'Silenciar o activar' }),
    x = el('button', { className: 'x', title: 'Cerrar' }, equis()),
    f = el('div', { className: 'p' }, g, ic, dib, s, a, x);
  f.setAttribute('role', 'tab');
  f.pinta = (p, si) => {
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
    f.title = p.titulo;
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
    // `c` es donde está el ratón a lo largo de la fila de pestañas, y `t`, a lo ancho.
    const [c, t, eje] = col ? [v.clientY, v.clientX, 'y'] : [v.clientX, v.clientY, 'x'],
      mueve = () => (f.style.transform = `translate${eje.toUpperCase()}(${c - arrastre[eje]}px)`);
    if (!arrastre.dentro && Math.abs(c - arrastre[eje]) < 6 && Math.abs(t - arrastre[col ? 'x' : 'y']) < 25) return;
    arrastre.dentro = true;
    f.classList.add('lleva');
    mueve();
    arrastre.fuera = t > (col ? col.ancho + 40 : 95) || t < -30;
    f.style.opacity = arrastre.fuera ? 0.35 : '';
    const h = [...$('pestanas').children],
      i = h.indexOf(f),
      n = h.findIndex(y => {
        if (y === f) return false;
        const r = y.getBoundingClientRect();
        return col ? c > r.top && c < r.bottom : c > r.left && c < r.right;
      });
    if (n >= 0) {
      const w = (col ? f.offsetHeight + 2 : f.offsetWidth) * (n - i);
      $('pestanas').insertBefore(f, n > i ? h[n].nextSibling : h[n]);
      arrastre[eje] += w;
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
    else if (a.dentro) di('mueve', { id, i: [...$('pestanas').children].indexOf(f) });
  };
  f.onpointerup = fin;
  f.onpointercancel = () => {
    if (arrastre) arrastre.fuera = false;
    fin();
  };
  return f;
}
/// Mientras las listas se actualizan, una luz recorre el escudo; al terminar, un destello. Si Ruster está detrás, espera a que se vea.
let porLucir = false,
  antes = '';
function escudo(d) {
  const b = $('escudo'),
    va = d.listas === 'Actualizando…';
  if (d.listas !== antes) {
    if (d.listas === 'Al día' && antes !== 'Al día') porLucir = true;
    antes = d.listas;
  }
  b.classList.toggle('va', va);
  if (porLucir && d.enfocada) {
    porLucir = false;
    b.classList.add('destello');
    setTimeout(() => b.classList.remove('destello'), 1200);
  }
  b.title =
    (d.escudo ? 'Escudo encendido' : 'Escudo apagado en esta web') +
    (va
      ? ' · poniendo al día las listas'
      : d.listas === 'Al día'
        ? ' · listas al día'
        : d.listas
          ? ' · no se han podido actualizar las listas'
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
  $('pc').textContent = va && n >= 0 ? pc + ' %' : '';
  $('raya').firstChild.style.width = va && n >= 0 ? pc + '%' : '';
  b.title = !va ? 'Descargas' : n < 0 ? 'Descargando…' : `Descargando: ${pc} %`;
};
const estrecha = () => {
  for (const f of fichas.values()) f.classList.toggle('estrecha', f.offsetWidth < 76);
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
  $('fav').hidden = !f?.icono;
  c.toggleAttribute('hidden', !!f?.icono);
  if (f?.icono) $('fav').src = f.icono;
  c.setAttribute(
    'class',
    f ? (/^(web|ir)$/.test(f.tipo) ? 'globo' : 'lupa') : !e.url || e.interna ? 'lupa' : e.segura ? 'si' : 'no',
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
    u.value = f.tipo === 'web' ? (!marcada && entera) || f.url : f.tipo === 'antes' ? f.texto : escrito;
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
