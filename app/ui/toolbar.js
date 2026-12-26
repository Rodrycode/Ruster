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
  marcada = -1,
  arrastre = null;

ruster.oye('estado', d => {
  e = d;
  const c = document.body.classList;
  c.toggle('lejos', !d.enfocada);
  c.toggle('completa', d.completa);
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
  $('candado').setAttribute('class', !d.url ? 'lupa' : d.interna ? 'lupa' : d.segura ? 'si' : 'no');
  $('titulo').textContent = d.web || '';
  $('medio').classList.toggle('si', !!d.bajar);
  $('atras').disabled = !d.atras;
  $('adelante').disabled = !d.adelante;
  $('recarga').classList.toggle('para', !!d.cargando);
  $('recarga').title = d.cargando ? 'Parar' : 'Recargar';
  if (d.tor !== null)
    $('privada').textContent =
      d.tor === 'listo'
        ? 'Tor conectado'
        : d.tor === 'mal' || !d.tor
          ? 'Tor sin conexión'
          : d.tor === 'bajando'
            ? 'Preparando Tor…'
            : 'Conectando con Tor… ' + d.tor;
  $('escudo').classList.toggle('si', d.escudo);
  $('n').textContent = d.escudo && d.quitados ? (d.quitados > 999 ? '999+' : d.quitados) : '';
  escudo(d);
  $('estrella').classList.toggle('si', d.favorita);
  $('estrella').title = d.favorita ? 'Guardada: cambiar dónde' : 'Guardar esta página';
  $('estrella').style.visibility = d.interna || !d.url ? 'hidden' : '';
  $('claude').classList.toggle('si', d.claude);
  avance(d.avance);
  $('ya').textContent = d.hecho > 9 ? '9+' : d.hecho || '';
  $('bajar').classList.toggle('hecho', d.hecho > 0);
  if (d.hecho && !(d.avance >= 0))
    $('bajar').title = d.hecho === 1 ? 'Descarga terminada' : `${d.hecho} descargas terminadas`;
  const f = $('favoritos');
  f.classList.toggle('si', !!d.barra);
  if (d.barra) {
    const k = JSON.stringify(d.barra);
    if (f.k !== k) {
      f.k = k;
      f.replaceChildren(
        ...(d.barra.length
          ? d.barra.map((x, i) => {
              const a = el(
                'a',
                { title: x.titulo + '\n' + x.url },
                x.icono ? el('img', { src: x.icono, alt: '' }) : letra(x),
                el('span', { textContent: x.titulo }),
              );
              a.onclick = v => di(v.ctrlKey || v.metaKey ? 'nueva-en' : 'ir', x.url);
              a.onauxclick = v => {
                if (v.button === 1) di('nueva-en', x.url);
              };
              a.oncontextmenu = v => {
                v.preventDefault();
                di('menu-favorito', { i });
              };
              return a;
            })
          : [el('i', { className: 'vacia', textContent: 'Pulsa la estrella para tener aquí tus webs' })]),
      );
    }
  }
});
function ficha(id) {
  const ic = el('img', { alt: '' }),
    g = el('div', { className: 'g' }),
    s = el('span'),
    a = el('button', { className: 'a', title: 'Silenciar o activar' }),
    x = el('button', { className: 'x', title: 'Cerrar' }, equis()),
    f = el('div', { className: 'p' }, g, ic, s, a, x);
  let dib = null,
    ultima = null,
    roto = false; // Lo que ha mandado la web no es una imagen.
  ic.onerror = () => {
    roto = true;
    if (ultima) f.pinta(...ultima);
  };
  f.setAttribute('role', 'tab');
  f.pinta = (p, si) => {
    ultima = [p, si];
    if (si && !f.classList.contains('si')) setTimeout(aLaVista);
    f.classList.toggle('si', si);
    f.setAttribute('aria-selected', si);
    g.hidden = !p.cargando;
    g.style.display = p.cargando ? '' : 'none';
    if (p.icono && ic.src !== p.icono) {
      roto = false;
      ic.src = p.icono;
    }
    const con = p.icono && !roto,
      cual = p.cargando || con ? '' : p.dibujo || (roto ? 'globo' : '');
    ic.style.display = p.cargando || !con ? 'none' : '';
    if (cual !== (dib?.dataset.de || '')) {
      dib?.remove();
      dib = cual ? dibujo(cual) : null;
      if (dib) s.before(dib);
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
    const dx = v.clientX - arrastre.x;
    if (!arrastre.dentro && Math.abs(dx) < 6 && Math.abs(v.clientY - arrastre.y) < 25) return;
    arrastre.dentro = true;
    f.classList.add('lleva');
    f.style.transform = `translateX(${dx}px)`;
    arrastre.fuera = v.clientY > 95 || v.clientY < -30;
    f.style.opacity = arrastre.fuera ? 0.35 : '';
    const c = v.clientX,
      h = [...$('pestanas').children],
      i = h.indexOf(f),
      n = h.findIndex(y => {
        if (y === f) return false;
        const r = y.getBoundingClientRect();
        return c > r.left && c < r.right;
      });
    if (n >= 0) {
      const w = f.offsetWidth * (n > i ? 1 : -1) * Math.abs(n - i);
      $('pestanas').insertBefore(f, n > i ? h[n].nextSibling : h[n]);
      arrastre.x += w;
      f.style.transform = `translateX(${v.clientX - arrastre.x}px)`;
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
    $('pestanas').scrollLeft += v.deltaX || v.deltaY;
  },
  { passive: true },
);
addEventListener('resize', () => {
  estrecha();
  aLaVista();
});
ruster.oye('enfoca', () => {
  tocada = false;
  u.value = e.url || '';
  u.focus();
  u.select();
});
const sugiere = i => {
  const r = $('caja').getBoundingClientRect();
  di('escribe', { t: escrito, x: Math.round(r.left), w: Math.round(r.width), i });
};
let escrito = '';
u.onfocus = () => setTimeout(() => u.select());
u.onblur = () => {
  tocada = false;
  di('cierra-sugerencias');
};
u.oninput = () => {
  tocada = true;
  escrito = u.value;
  marcada = -1;
  sugiere(-1);
};
u.onkeydown = v => {
  if (v.isComposing) return;
  if (v.key === 'Enter') {
    tocada = false;
    if (v.altKey) di('nueva');
    di('ir', v.ctrlKey && /^[\w-]+$/.test(u.value) ? `www.${u.value}.com` : u.value);
  }
  if (v.key === 'Escape') {
    tocada = false;
    u.value = e.url || '';
    u.select();
    di('cierra-sugerencias');
  }
  if ((v.key === 'ArrowDown' || v.key === 'ArrowUp') && tocada) {
    v.preventDefault();
    const n = lista.length;
    if (!n) return;
    marcada = ((marcada + (v.key === 'ArrowDown' ? 1 : -1) + n + 1 + 1) % (n + 1)) - 1;
    u.value = marcada < 0 ? escrito : lista[marcada];
    sugiere(marcada);
  }
};
// El panel devuelve la lista que ha pintado, para poder recorrerla con las flechas.
ruster.oye('panel', l => {
  lista = l;
});
addEventListener('contextmenu', v => {
  if (v.target !== u) v.preventDefault();
});
addEventListener('dragover', v => v.preventDefault());
addEventListener('drop', v => {
  v.preventDefault();
  const t = v.dataTransfer.getData('text/uri-list') || v.dataTransfer.getData('text/plain');
  if (t && v.target.closest('#nav')) di('ir', t.split('\n')[0]);
});
di('lista');
