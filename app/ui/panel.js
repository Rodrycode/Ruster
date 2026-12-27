const di = ruster.di,
  c = document.getElementById('c');
const el = (t, p = {}, ...h) => {
  const e = Object.assign(document.createElement(t), p);
  e.append(...h.filter(Boolean));
  return e;
};
const bot = (t, f, si) => el('button', { textContent: t, className: si ? 'si' : '', onclick: f }),
  resp = x => di('responde', x),
  fuera = () => di('cierra_panel');
/// El código para el móvil. Siempre negro sobre blanco: al revés, muchas cámaras no lo leen.
const dibujaMovil = q => {
  const c = (t, a) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', t);
    for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
    return e;
  };
  const s = c('svg', {
    class: 'qr',
    viewBox: `0 0 ${q.lado} ${q.lado}`,
    role: 'img',
    'aria-label': 'Código QR para el móvil',
  });
  s.append(c('path', { d: q.d }));
  return s;
};
const caja = (clase, ...h) => el('div', { className: 'k ' + clase }, ...h);
const tam = n =>
  (n >= 1e9
    ? (n / 1e9).toFixed(2) + ' GB'
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + ' MB'
      : Math.max(1, Math.round(n / 1e3)) + ' kB'
  ).replace('.', ',');
let elegido = null, // El aparato marcado.
  enMarcha, // El reloj de lo que hay en la tele.
  ahora = null,
  busca;
// Con la vista oculta no hay fotogramas: se mide al momento.
const mide = x => {
  const r = c.getBoundingClientRect();
  if (ahora) di('mide', { w: r.width, h: r.height, x });
};
addEventListener('load', () => mide(), true);
// El pollo de Ruster: espera la respuesta mirando a los lados y, si es que sí, lo celebra.
const POLLO = `<svg viewBox="0 0 240 220" aria-hidden="true"><g class="confeti">${[
  ['30', '#E5262B'],
  ['62', '#FFCE2E'],
  ['94', '#2488F0'],
  ['128', '#1E9E5A'],
  ['160', '#E5262B'],
  ['190', '#FFCE2E'],
  ['214', '#2488F0'],
]
  .map(([x, k]) => `<rect x="${x}" y="-14" width="9" height="13" rx="2" fill="${k}"/>`)
  .join('')}</g>
<ellipse class="sombra" cx="120" cy="208" rx="58" ry="7"/><g class="salta"><path d="M102 188v16m-10 2h20M138 188v16m-10 2h20" stroke="#F59A00" stroke-width="6" stroke-linecap="round" fill="none"/>
<path class="ala i" d="M64 132c-26 4-34 26-26 44 14-2 28-8 36-20z" fill="#F4B400"/><path class="ala d" d="M176 132c26 4 34 26 26 44-14-2-28-8-36-20z" fill="#F4B400"/>
<path d="M120 48c44 0 62 36 62 78 0 44-26 66-62 66s-62-22-62-66c0-42 18-78 62-78z" fill="#FFD84A"/><path d="M120 134c26 0 38 14 38 30 0 18-18 28-38 28s-38-10-38-28c0-16 12-30 38-30z" fill="#FFF1B8"/>
<g class="cabeza"><ellipse cx="78" cy="118" rx="10" ry="6" fill="#FF8A65" opacity=".55"/><ellipse cx="162" cy="118" rx="10" ry="6" fill="#FF8A65" opacity=".55"/>
<g class="ojos"><circle cx="96" cy="98" r="15" fill="#fff"/><circle cx="144" cy="98" r="15" fill="#fff"/><g class="pupila"><circle cx="96" cy="99" r="8" fill="#1B1D25"/><circle cx="144" cy="99" r="8" fill="#1B1D25"/><circle cx="99" cy="96" r="2.600" fill="#fff"/><circle cx="147" cy="96" r="2.600" fill="#fff"/></g></g>
<path class="risa" d="M82 102q14-18 28 0M130 102q14-18 28 0" fill="none" stroke="#1B1D25" stroke-width="7" stroke-linecap="round"/>
<path class="lengua" d="M106 122h28q-2 22-14 22t-14-22z" fill="#C4122F"/><path d="M120 106l18 13q-18 10-36 0z" fill="#F59A00"/>
<g class="sombrero"><path d="M84 50l8-32q2-8 11-6c6 2 11 4 17 4s11-2 17-4q9-2 11 6l8 32q-36 12-72 0z" fill="#2B2D38"/><path d="M88 34q32 10 64 0l2 8q-34 11-68 0z" fill="#E5262B"/><path d="M86 42q34 11 68 0l2 8q-36 12-72 0z" fill="#FFCE2E"/><path d="M58 50q62 22 124 0q8 4 0 9-62 22-124 0-8-5 0-9z" fill="#1B1D25"/></g></g></g></svg>`;
const pollo = feliz => {
  const e = el('div', { className: 'pollo' + (feliz ? ' feliz' : '') });
  e.innerHTML = POLLO;
  return e;
};
// Descarga avanzada: lo marcado se recuerda por su número mientras llegan más, porque la lista solo crece por el final.
let marca = null;
/// Lo que falta por bajar para traducir o para los subtítulos.
const barraBaja = d =>
    el(
      'div',
      { className: 'baja' },
      el('progress', { max: 1, value: d.total ? d.van / d.total : 0, ariaLabel: 'Descarga' }),
      el('small', { textContent: `${tam(d.van)} de ${tam(d.total)}` }),
    ),
  pintaBaja = d => {
    const e = c.querySelector('.baja');
    if (e) e.replaceWith(barraBaja(d));
  };
const elegir = (nombre, opciones, valor, f) =>
  el(
    'label',
    { className: 'eli' },
    el('span', { textContent: nombre }),
    el(
      'select',
      { ariaLabel: nombre, onchange: e => f(e.target.value) },
      ...opciones.map(([value, textContent]) => el('option', { value, textContent, selected: value === valor })),
    ),
  );
const EN_EL_EQUIPO = 'Se traduce en tu equipo: el texto no se manda a ningún sitio.';
/// Traducir la página: en qué está, bajar lo que falte, empezar y volver.
function verTraducir(d) {
  const hace = (o, x) => di('traducir-hace', { o, x }),
    QUE = [
      ['', 'Preguntar'],
      ['siempre', 'Traducir siempre'],
      ['nunca', 'No ofrecerlo'],
    ],
    baja = d.estado === 'baja',
    hecha = d.estado === 'va' || d.estado === 'si';
  return caja(
    '',
    el('h2', {
      textContent: baja
        ? 'Bajando el traductor'
        : hecha
          ? `Traducida del ${d.nombre}`
          : d.vale
            ? `¿Traducir al ${d.a}?`
            : d.nombre
              ? `Esta página ya está en ${d.nombre}`
              : '¿En qué idioma está esta página?',
    }),
    el('p', {
      textContent: baja
        ? 'Solo esta vez. Después se traduce sin conexión.'
        : EN_EL_EQUIPO + (d.pesa && !hecha ? ` La primera vez se bajan ${tam(d.pesa)}.` : ''),
    }),
    baja && barraBaja(d),
    d.mal && el('p', { className: 'mal', role: 'alert', textContent: d.mal }),
    !baja &&
      elegir(
        'La página está en',
        [...(d.vale ? [] : [['', d.nombre || 'Elige uno']]), ...d.idiomas.map(x => [x.l, x.nombre])],
        d.vale ? d.de : '',
        x => x && hace('de', x),
      ),
    !baja && !d.privada && d.vale && elegir(`Con el ${d.nombre}`, QUE, d.deIdioma, x => hace('idioma', x)),
    !baja && !d.privada && d.web && elegir(`En ${d.web}`, QUE, d.deWeb, x => hace('web', x)),
    el(
      'div',
      { className: 'b' },
      baja
        ? bot('Cancelar', () => hace('para'))
        : hecha
          ? bot('Ver el original', () => hace('para'), true)
          : d.vale && bot('Traducir', () => hace('empieza'), true),
    ),
  );
}
/// La traducción de lo seleccionado.
function verTraduccion(d) {
  return caja(
    'trad',
    el('h2', { textContent: d.de ? `Del ${d.de} al ${d.a}` : 'Traducir' }),
    d.sale !== undefined
      ? el('p', { className: 'sale', textContent: d.sale })
      : el('p', {
          textContent: !d.de
            ? 'No se sabe en qué idioma está. Prueba a seleccionar una frase más larga.'
            : d.mal
              ? d.mal
              : d.total
                ? 'Bajando el traductor. Solo esta vez.'
                : d.pesa
                  ? `${EN_EL_EQUIPO} La primera vez se bajan ${tam(d.pesa)}.`
                  : 'Traduciendo…',
        }),
    d.total && !d.mal && barraBaja(d),
    el(
      'div',
      { className: 'b' },
      bot(d.total && !d.mal ? 'Cancelar' : 'Cerrar', fuera),
      d.sale && bot('Copiar', () => di('traduccion-copia'), true),
      d.pesa && !d.total && !d.mal && bot('Traducir', () => di('traduccion-sigue'), true),
    ),
  );
}
const reloj = s =>
  (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) +
  ':' +
  String(s % 60).padStart(2, '0');
function avanzada(d) {
  if (!ahora || !marca || !d.lista.length) marca = { si: new Map(), mp3: new Map(), v: '1080', s: '320', y: 0 };
  const M = marca,
    l = d.lista;
  const sel = (t, o, v, f) => {
    const s = el(
      'select',
      { ariaLabel: t, title: t, onchange: () => f(s.value) },
      ...o.map(([a, b]) => el('option', { textContent: a, value: b, selected: b === v })),
    );
    return s;
  };
  const pag = l.map((x, i) => i).filter(i => l[i].grupo !== 'enlace'),
    enl = l.map((x, i) => i).filter(i => l[i].grupo === 'enlace');
  const esta = i => M.si.get(i) ?? (pag.length === 1 && i === pag[0]),
    es3 = i => M.mp3.get(i) ?? !!l[i].sonido;
  const todos = el('input', { type: 'checkbox', id: 'todos' }),
    cuantos = el('span'),
    baja = bot(
      'Bajar',
      () =>
        di('baja-elegidos', {
          filas: l
            .map((_, i) => i)
            .filter(esta)
            .map(i => ({ i, mp3: es3(i) })),
          calidad: +M.v,
          sonido: +M.s,
        }),
      true,
    ),
    filas = new Map();
  const cuenta = () => {
    const n = l.filter((_, i) => esta(i)).length;
    todos.checked = n > 0 && n === l.length;
    todos.indeterminate = n > 0 && n < l.length;
    cuantos.textContent = n ? `Marcar todos · ${n} de ${l.length}` : `Marcar todos · ${l.length}`;
    baja.textContent = n > 1 ? `Bajar ${n}` : 'Bajar';
    baja.disabled = !n;
  };
  const forma = i => {
    const [a, b] = filas.get(i).f;
    a.ariaPressed = String(!es3(i));
    b.ariaPressed = String(es3(i));
  };
  const fila = i => {
    const x = l[i],
      c = el('input', {
        type: 'checkbox',
        checked: esta(i),
        ariaLabel: x.nombre,
        onchange: () => {
          M.si.set(i, c.checked);
          cuenta();
        },
      }),
      f = [
        ['MP4', false],
        ['MP3', true],
      ].map(([t, v]) =>
        el('button', {
          textContent: t,
          title: v ? 'Solo el sonido' : 'Vídeo',
          onclick: () => {
            M.mp3.set(i, v);
            forma(i);
          },
        }),
      );
    filas.set(i, { c, f });
    forma(i);
    return el(
      'div',
      { className: 'fi' },
      el(
        'label',
        {},
        c,
        el(
          'span',
          {},
          el('b', { textContent: x.nombre, title: x.nombre }),
          el('small', { textContent: x.de + (x.dura ? ' · ' + reloj(x.dura) : '') }),
        ),
      ),
      el('div', { className: 'fo' }, ...f),
    );
  };
  const lis = el(
    'div',
    {
      className: 'lis',
      onscroll: () => {
        M.y = lis.scrollTop;
      },
    },
    pag.length && enl.length && el('h3', { textContent: 'En esta página' }),
    ...pag.map(fila),
    enl.length && el('h3', { textContent: 'Enlazados desde ella' }),
    ...enl.map(fila),
  );
  todos.onchange = () => {
    l.forEach((_, i) => {
      M.si.set(i, todos.checked);
      filas.get(i).c.checked = todos.checked;
    });
    cuenta();
  };
  cuenta();
  setTimeout(() => {
    lis.scrollTop = M.y;
  });
  const masa = v => {
    l.forEach((_, i) => {
      M.mp3.set(i, v);
      forma(i);
    });
  };
  return caja(
    'avz',
    el('h2', { textContent: 'Descarga avanzada' }),
    l.length
      ? el(
          'div',
          { className: 'cab' },
          el('label', {}, todos, cuantos),
          el('span', { textContent: 'Todos en' }),
          el(
            'div',
            { className: 'fo' },
            bot('MP4', () => masa(false)),
            bot('MP3', () => masa(true)),
          ),
        )
      : '',
    l.length ? lis : '',
    d.buscando
      ? el(
          'div',
          { className: 'bsc' },
          el('i'),
          el('span', { textContent: l.length ? 'Buscando más…' : 'Buscando vídeos y música en la página…' }),
        )
      : !l.length &&
          el('p', {
            textContent:
              'No se ha encontrado ningún vídeo ni música que se pueda bajar. Si hay un reproductor, dale a reproducir y vuelve a buscar.',
          }),
    l.length
      ? el(
          'div',
          { className: 'cal' },
          el(
            'label',
            {},
            'Vídeo',
            sel(
              'Calidad del vídeo',
              [
                ['La mejor', '0'],
                ['4K', '2160'],
                ['2K', '1440'],
                ['1080p', '1080'],
                ['720p', '720'],
                ['480p', '480'],
              ],
              M.v,
              v => {
                M.v = v;
              },
            ),
          ),
          el(
            'label',
            {},
            'Sonido',
            sel(
              'Calidad del sonido',
              [
                ['320 kbps', '320'],
                ['256 kbps', '256'],
                ['192 kbps', '192'],
                ['128 kbps', '128'],
              ],
              M.s,
              v => {
                M.s = v;
              },
            ),
          ),
        )
      : '',
    el(
      'div',
      { className: 'b' },
      !d.buscando &&
        bot('Buscar otra vez', () => {
          marca = null;
          di('avanzada');
        }),
      bot('Cerrar', fuera),
      l.length ? baja : '',
    ),
  );
}
/// Descargas. La vista se queda hecha y solo cambian las filas: así se puede pulsar mientras avanza.
let vista = null;
function verDescargas(d) {
  const filas = Filas.lista((o, id) => di('bajada', { o, id })),
    todo = el('div', { className: 'todo' }),
    num = el('span'),
    raya = el('i'),
    vacio = el(
      'div',
      { className: 'nada' },
      Filas.svg('carpeta'),
      el('p', { textContent: 'Aquí verás lo que descargues' }),
    ),
    limpia = bot('Vaciar la lista', () => di('bajada', { o: 'limpia' })),
    caj = el('div', { className: 'des-c' }, filas);
  todo.append(
    num,
    el('div', { className: 'ba' }, raya),
    el('button', { textContent: 'Cancelar todo', onclick: () => di('bajada', { o: 'cancela-todo' }) }),
  );
  const k = caja(
    'des',
    el(
      'div',
      { className: 'cb' },
      el('h2', { textContent: 'Descargas' }),
      el(
        'button',
        { className: 'mas', onclick: () => di('lista_enlaces') },
        Filas.svg('pegar'),
        el('span', { textContent: 'Descargar lista' }),
      ),
    ),
    todo,
    vacio,
    caj,
    el(
      'div',
      { className: 'pi' },
      bot('Abrir carpeta', () => di('carpeta-descargas')),
      bot('Ver todas', () => di('todas-descargas')),
      limpia,
    ),
  );
  k.pinta = d => {
    const t = d.tanda;
    filas.pinta(d.lista);
    vacio.hidden = !!d.lista.length;
    caj.hidden = !d.lista.length;
    todo.hidden = !t;
    if (t) {
      num.textContent = `${t.hechas} de ${t.total}` + (t.mal ? ` · ${t.mal} sin bajar` : '');
      raya.style.width = t.lleva * 100 + '%';
    }
    limpia.hidden = !d.lista.some(b => b.estado !== 'progressing');
  };
  k.pinta(d);
  return k;
}
/// Descargar lista: se pegan enlaces y se bajan todos de golpe. Lo escrito no se pierde aunque se cierre a medias.
const borrador = { t: '', mp3: true, a: '320', v: '1080' };
let miraLista = null;
function verLista(d) {
  const B = borrador,
    caj = el('textarea', {
      value: B.t,
      spellcheck: false,
      ariaLabel: 'Enlaces',
      placeholder:
        'Pega aquí los enlaces, uno debajo de otro.\nVídeos, música, listas de reproducción, archivos o torrents.',
    }),
    dice = el('p', { className: 'dice' }),
    baja = bot(
      'Descargar',
      () => {
        const t = caj.value;
        B.t = '';
        di('lista-baja', { texto: t, mp3: B.mp3, calidad: +(B.mp3 ? B.a : B.v) });
      },
      true,
    ),
    cal = el('span', { className: 'cali' });
  let reloj;
  const form = [
    ['Audio MP3', true],
    ['Vídeo MP4', false],
  ].map(([t, v]) =>
    el('button', {
      textContent: t,
      onclick: () => {
        B.mp3 = v;
        pon();
      },
    }),
  );
  const pon = () => {
    form.forEach((b, i) => {
      b.ariaPressed = String(B.mp3 === !i);
    });
    const l = B.mp3
        ? [
            ['320 kbps · la mejor', '320'],
            ['256 kbps', '256'],
            ['192 kbps', '192'],
            ['128 kbps', '128'],
          ]
        : [
            ['La mejor que haya', '0'],
            ['4K', '2160'],
            ['2K', '1440'],
            ['1080p', '1080'],
            ['720p', '720'],
            ['480p', '480'],
          ],
      s = el(
        'select',
        {
          ariaLabel: 'Calidad',
          onchange: () => {
            B[B.mp3 ? 'a' : 'v'] = s.value;
          },
        },
        ...l.map(([a, b]) => el('option', { textContent: a, value: b, selected: b === B[B.mp3 ? 'a' : 'v'] })),
      );
    cal.replaceChildren(s);
  };
  const cambia = () => {
    B.t = caj.value;
    clearTimeout(reloj);
    reloj = setTimeout(() => di('lista-mira', B.t), 120);
  };
  caj.oninput = cambia;
  miraLista = m => {
    if (m.pega !== undefined) {
      caj.value = (caj.value.trim() ? caj.value.trimEnd() + '\n' : '') + m.pega;
      caj.focus();
      return cambia();
    }
    const x = m.mira,
      s = (n, a, b) => (n ? `${n} ${n === 1 ? a : b}` : '');
    baja.disabled = !x.n;
    baja.textContent = x.n > 1 ? `Descargar ${x.n}` : 'Descargar';
    dice.textContent =
      x.n || x.malas
        ? [
            x.medios - x.listas && s(x.medios - x.listas, 'enlace', 'enlaces'),
            s(x.listas, 'lista de reproducción', 'listas de reproducción'),
            s(x.archivos, 'archivo', 'archivos'),
            s(x.torrents, 'torrent', 'torrents'),
            s(x.repes, 'repetido, fuera', 'repetidos, fuera'),
            s(x.malas, 'que no vale', 'que no valen'),
          ]
            .filter(Boolean)
            .join(' · ')
        : 'Tres a la vez, cada una con su progreso';
  };
  pon();
  baja.disabled = true;
  dice.textContent = 'Tres a la vez, cada una con su progreso';
  if (B.t) cambia();
  setTimeout(() => caj.focus(), 30);
  return caja(
    'des lista',
    el(
      'div',
      { className: 'cb' },
      el(
        'button',
        {
          className: 'atr',
          title: 'Volver a las descargas',
          ariaLabel: 'Volver a las descargas',
          onclick: () => di('descargas'),
        },
        Filas.svg('atras'),
      ),
      el('h2', { textContent: 'Descargar lista' }),
      el(
        'button',
        { className: 'mas', title: 'Pegar lo que hayas copiado', onclick: () => di('lista-pega') },
        Filas.svg('pegar'),
        el('span', { textContent: 'Pegar' }),
      ),
    ),
    caj,
    dice,
    el('div', { className: 'op' }, el('div', { className: 'fo' }, ...form), cal),
    el(
      'div',
      { className: 'pi' },
      bot('Abrir un .torrent…', () => di('lista-torrent')),
      el('span'),
      bot('Cancelar', fuera),
      baja,
    ),
  );
}
/// Un torrent, antes de añadirlo: qué es, dónde se guarda y, si trae varios archivos, cuáles.
function verTorrent(d) {
  if (d.buscando)
    return caja(
      'des tor',
      el('div', { className: 'cb' }, el('h2', { textContent: d.nombre, title: d.nombre })),
      el(
        'div',
        { className: 'bsc' },
        el('i'),
        el('span', { textContent: 'Preguntando qué lleva a quien lo comparte…' }),
      ),
      el('div', { className: 'pi' }, el('span'), bot('Cancelar', fuera)),
    );
  if (!ahora || ahora.tipo !== 'torrent' || !torr || torr.nombre !== d.nombre || torr.n !== d.archivos.length)
    torr = { nombre: d.nombre, n: d.archivos.length, si: new Set(d.archivos.keys()) };
  const S = torr.si,
    uno = d.archivos.length === 1,
    tama = el('p', { className: 'dice' }),
    baja = bot('Descargar', () => di('baja-torrent', [...S]), true),
    todos = el('input', { type: 'checkbox', id: 'todos' }),
    cas = [];
  const cuenta = () => {
    const t = d.archivos.reduce((n, x, i) => n + (S.has(i) ? x.tam : 0), 0);
    tama.textContent = uno ? tam(d.tam) : `${tam(t)} · ${S.size} de ${d.archivos.length} archivos`;
    baja.disabled = !S.size;
    todos.checked = S.size === d.archivos.length;
    todos.indeterminate = S.size > 0 && !todos.checked;
  };
  const corta = n => {
    const p = n.split(/[\\/]/);
    return p.length > 1 ? p.slice(1).join(' / ') : n;
  };
  const filas = uno
    ? []
    : d.archivos.slice(0, 3000).map((x, i) => {
        const c = el('input', {
          type: 'checkbox',
          checked: S.has(i),
          onchange: () => {
            c.checked ? S.add(i) : S.delete(i);
            cuenta();
          },
        });
        cas.push(c);
        return el(
          'label',
          {},
          c,
          el('span', { textContent: corta(x.nombre), title: x.nombre }),
          el('small', { textContent: tam(x.tam) }),
        );
      });
  todos.onchange = () => {
    d.archivos.forEach((_, i) => (todos.checked ? S.add(i) : S.delete(i)));
    cas.forEach(c => {
      c.checked = todos.checked;
    });
    cuenta();
  };
  cuenta();
  return caja(
    'des tor',
    el(
      'div',
      { className: 'cb' },
      el('span', { className: 'ic' }, Filas.svg('torrent')),
      el('div', { className: 'ti' }, el('h2', { textContent: d.nombre, title: d.nombre }), tama),
    ),
    uno ? '' : el('label', { className: 'td' }, todos, el('span', { textContent: 'Todos los archivos' })),
    uno ? '' : el('div', { className: 'lis' }, ...filas),
    el(
      'div',
      { className: 'dn' },
      Filas.svg('carpeta'),
      el('span', { textContent: d.carpeta, title: d.carpeta }),
      el('button', { textContent: 'Cambiar…', onclick: () => di('torrent-carpeta') }),
    ),
    el('div', { className: 'pi' }, el('span'), bot('Cancelar', fuera), baja),
  );
}
let torr = null;
/// El texto en trozos, con lo escrito en negrita. Lo ponen las webs: nunca se trata como HTML.
function resalta(t, q) {
  const l = q
    .split(/\s+/)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return l.length
    ? t
        .split(new RegExp(`(${l.join('|')})`, 'i'))
        .map((x, i) => (i % 2 ? el('b', { textContent: x }) : x))
        .filter(Boolean)
    : [t];
}
/// Se pregunta ahí mismo: cerrar la sesión de una web sin querer molesta.
const borraWeb = web => {
  const c = el('div', { className: 'borra' }),
    pon = (...h) => {
      c.replaceChildren(...h);
      if (c.isConnected) mide(); // El panel crece con lo que lleva.
    },
    pregunta = () =>
      pon(
        el('p', {
          textContent: `Se borran las cookies y lo guardado de ${web} y de todas sus direcciones. Si has entrado con tu cuenta, tendrás que volver a entrar.`,
        }),
        el(
          'div',
          { className: 'b' },
          bot('Cancelar', empieza),
          bot('Borrar y recargar', () => di('borra-web'), true),
        ),
      ),
    empieza = () =>
      pon(el('button', { className: 'ava', textContent: 'Borrar los datos de esta web…', onclick: pregunta }));
  empieza();
  return c;
};
const P = {
  defecto: d =>
    d.estado === 'feliz'
      ? caja(
          'def',
          pollo(true),
          el('h2', { textContent: '¡Pío, pío! ¡Gracias!' }),
          el('p', { textContent: 'Ruster es tu navegador por defecto.' }),
          el('div', { className: 'b' }, bot('¡Genial!', fuera, true)),
        )
      : d.estado === 'falta'
        ? caja(
            'def',
            pollo(),
            el('h2', { textContent: 'Ya casi está' }),
            el('p', { textContent: 'Tu sistema quiere que lo confirmes: elige Ruster en sus ajustes.' }),
            el('div', { className: 'b' }, bot('Vale', fuera, true)),
          )
        : caja(
            'def',
            pollo(),
            el('h2', { textContent: '¿Quieres que Ruster sea tu navegador por defecto?' }),
            el('p', { textContent: 'Los enlaces de otras aplicaciones se abrirán aquí.' }),
            el(
              'div',
              { className: 'b' },
              bot('Ahora no', () => di('defecto', 'luego')),
              bot('Sí, claro', () => di('defecto', 'si'), true),
            ),
            el('a', {
              className: 'nunca',
              textContent: 'No volver a preguntar',
              onclick: () => di('defecto', 'nunca'),
            }),
          ),
  qr: d => {
    const m = codigoQR(d.url),
      c = el('canvas', { className: 'qr', title: d.url }),
      saca = guarda => di('imagen-qr', { png: c.toDataURL('image/png'), guarda });
    if (!m)
      return caja(
        '',
        el('h2', { textContent: 'No cabe en un código QR' }),
        el('p', { textContent: 'La dirección de esta página es demasiado larga.' }),
        el('div', { className: 'b' }, bot('Cerrar', fuera, true)),
      );
    // Siempre negro sobre blanco y con su margen, también con el tema oscuro: si no, muchas cámaras no lo leen.
    const n = m.length + 8,
      z = Math.ceil(480 / n),
      p = c.getContext('2d');
    c.width = c.height = n * z;
    p.fillStyle = '#fff';
    p.fillRect(0, 0, n * z, n * z);
    p.fillStyle = '#000';
    m.forEach((f, y) => f.forEach((s, x) => s && p.fillRect((x + 4) * z, (y + 4) * z, z, z)));
    return caja(
      'cqr',
      el('h2', { textContent: 'Ábrela en el móvil' }),
      el('p', { textContent: d.nombre }),
      c,
      el(
        'div',
        { className: 'b' },
        bot('Guardar', () => saca(true)),
        bot('Copiar', () => saca(false), true),
      ),
    );
  },
  version: d =>
    caja(
      'def',
      el('h2', { textContent: d.lista ? `Ruster ${d.version} está lista` : '¡Nueva versión!' }),
      el('p', {
        textContent: d.lista
          ? 'Ruster se cerrará y se volverá a abrir con tus pestañas.'
          : `Ya está Ruster ${d.version}. ¿Quieres instalarla?`,
      }),
      el(
        'div',
        { className: 'b' },
        bot(d.lista ? 'Luego' : 'Ahora no', () => di('version', 'luego')),
        d.lista
          ? bot('Reiniciar y actualizar', () => di('version', 'reiniciar'), true)
          : bot(d.dentro ? 'Instalar' : 'Cómo instalarla', () => di('version', d.dentro ? 'instalar' : 'ver'), true),
      ),
      !d.lista &&
        d.dentro &&
        el('a', { className: 'nunca', textContent: 'Ver las novedades', onclick: () => di('version', 'ver') }),
    ),
  sugerencias: d => {
    const k = caja(
      'sug',
      ...d.lista.map((s, i) => {
        const web = s.tipo === 'web' || s.tipo === 'pestana',
          // La primera se completa sola e Intro la carga: para saltar a la que ya está abierta hay que pulsar aquí.
          ve = s.pestana && el('button', { className: 've', textContent: 'Ir a la pestaña' }),
          x =
            s.quitar &&
            el('button', { title: 'Quitar del historial', ariaLabel: 'Quitar del historial' }, Dibujos.svg('equis'));
        if (x)
          x.onmousedown = e => {
            e.stopPropagation();
            di('olvida-sugerencia', i);
          };
        if (ve)
          ve.onmousedown = e => {
            e.stopPropagation();
            di('salta', s.pestana);
          };
        return el(
          'div',
          { onmousedown: () => di('elige-sugerencia', i) },
          s.icono
            ? el('img', { src: s.icono, alt: '' })
            : Dibujos.svg({ web: 'globo', ir: 'globo', pestana: 'pestana', antes: 'historial' }[s.tipo] || 'lupa'),
          el('span', {}, ...resalta(web ? s.titulo : s.texto, d.texto)),
          web && el('i', {}, ...resalta(s.url.replace(/^https?:\/\/(www\.)?/, ''), d.texto)),
          s.tipo === 'busca' && el('small', { textContent: `Buscar en ${s.en || d.buscador}` }),
          s.tipo === 'antes' && s.en && el('small', { textContent: `En ${s.en}` }),
          s.tipo === 'pestana' && el('small', { className: 'salta', textContent: 'Ir a la pestaña' }),
          s.tipo === 'ir' && el('small', { textContent: 'Ir a esta dirección' }),
          ve,
          x,
        );
      }),
    );
    k.style.width = Math.max(260, d.w) + 'px';
    k.children[d.i]?.classList.add('m');
    return k;
  },
  /// Todas las pestañas. Se busca por palabras, y con las flechas e Intro se va a una.
  pestanas: d => {
    const llano = t =>
        t
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase(),
      busca = el('input', { placeholder: 'Buscar entre las pestañas', ariaLabel: 'Buscar entre las pestañas' }),
      lista = el('div', { className: 'lis', role: 'listbox', ariaLabel: 'Pestañas' });
    let filas = [],
      n = 0;
    const marca = i => {
        n = filas.length ? (i + filas.length) % filas.length : 0;
        filas.forEach((f, j) => {
          f.classList.toggle('m', j === n);
          f.ariaSelected = String(j === n);
        });
        filas[n]?.scrollIntoView({ block: 'nearest' });
      },
      pinta = () => {
        const q = llano(busca.value).split(/\s+/).filter(Boolean);
        filas = d.lista
          .filter(x => q.every(p => llano(x.titulo + ' ' + x.url).includes(p)))
          .map(x =>
            el(
              'button',
              { role: 'option', title: x.titulo + '\n' + x.url, tabIndex: -1, onclick: () => di('salta', x.id) },
              x.icono ? el('img', { src: x.icono, alt: '' }) : Dibujos.svg(x.dibujo),
              el(
                'span',
                {},
                el('b', { textContent: x.titulo }),
                el('small', {
                  textContent: [
                    x.actual && 'La que estás viendo',
                    x.otra && 'En otra ventana',
                    x.dormida && 'Dormida',
                    x.url.replace(/^https?:\/\/(www\.)?/, ''),
                  ]
                    .filter(Boolean)
                    .join(' · '),
                }),
              ),
            ),
          );
        lista.replaceChildren(...(filas.length ? filas : [el('p', { textContent: 'Ninguna pestaña con ese nombre' })]));
        marca(0);
        if (lista.isConnected) mide();
      };
    busca.oninput = pinta;
    busca.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        marca(n + (e.key === 'ArrowDown' ? 1 : -1));
      }
      if (e.key === 'Enter') filas[n]?.click();
    };
    pinta();
    setTimeout(() => busca.focus(), 30);
    return caja('pst', busca, lista);
  },
  aviso: d => caja('av', el('span', { textContent: d.texto }), d.boton && bot(d.boton, () => di('boton'))),
  menu: d => {
    const cosa = (x, i) =>
      x.sep
        ? el('hr')
        : x.zoom
          ? el(
              'div',
              { className: 'zoo' },
              el('span', { textContent: x.texto }),
              ...[
                ['−', -1, 'Alejar'],
                [x.zoom, 0, 'Tamaño normal'],
                ['+', 1, 'Acercar'],
              ].map(([t, n, title]) =>
                el('button', {
                  textContent: t,
                  title,
                  id: n ? '' : 'z',
                  onclick: () => di('menu-hace', { zoom: n }),
                }),
              ),
            )
          : x.sub
            ? submenu(x, i)
            : el(
                'button',
                { className: x.si ? 'v' : '', disabled: !!x.no, onclick: () => di('menu-hace', i) },
                x.color && el('i', { textContent: x.letra, style: `background:${x.color}`, ariaHidden: 'true' }),
                el('span', { textContent: x.texto }),
                x.tecla && el('small', { textContent: x.tecla }),
              );
    // Se despliega debajo, dentro del mismo menú: al lado no cabría.
    const submenu = (x, i) => {
      const dentro = el('div', { className: 'sub', hidden: true }, ...x.sub.map((y, j) => cosa(y, `${i}.${j}`))),
        b = el(
          'button',
          { ariaExpanded: 'false' },
          el('span', { textContent: x.texto }),
          el('small', { className: 'fle', textContent: '›', ariaHidden: 'true' }),
        ),
        pon = si => {
          dentro.hidden = !si;
          b.ariaExpanded = String(si);
          mide();
        };
      b.onclick = () => pon(dentro.hidden);
      b.despliega = si => {
        pon(si);
        if (si) dentro.querySelector('button:enabled')?.focus();
      };
      dentro.vuelve = () => {
        pon(false);
        b.focus();
      };
      const f = document.createDocumentFragment();
      f.append(b, dentro);
      return f;
    };
    const e = caja('men', ...d.lista.map(cosa));
    // Si no cabe, con las filas más juntas. Se mira ya puesto y antes de que se vea.
    queueMicrotask(() => {
      if (e.scrollHeight <= e.clientHeight) return;
      e.classList.add('junto');
      mide();
    });
    e.tabIndex = -1;
    setTimeout(() => e.focus(), 30);
    e.onkeydown = k => {
      const a = document.activeElement;
      if (k.key === 'ArrowRight' && a.despliega) return a.despliega(true);
      if (k.key === 'ArrowLeft' && a.closest('.sub')) return a.closest('.sub').vuelve();
      const l = [...e.querySelectorAll('button:enabled')].filter(b => !b.closest('[hidden]')),
        n = l.indexOf(a),
        v = { ArrowDown: n + 1, ArrowUp: n < 0 ? l.length - 1 : n - 1, Home: 0, End: l.length - 1 }[k.key];
      if (v !== undefined) {
        k.preventDefault();
        l.at(v % l.length).focus();
      }
    };
    return e;
  },
  escudo: d =>
    !d.vale
      ? caja(
          '',
          el('h2', { textContent: 'Escudo' }),
          el('p', { textContent: 'Aquí no hace falta: es una página de Ruster.' }),
        )
      : caja(
          '',
          el('h2', { textContent: d.host }),
          el(
            'div',
            { className: 'int' },
            el('b', { textContent: d.si ? 'Escudo encendido' : 'Escudo apagado' }),
            el('button', {
              className: 'pal' + (d.si ? ' si' : ''),
              title: 'Encender o apagar',
              onclick: () => di('cambia-escudo'),
            }),
          ),
          ...(d.si && typeof d.patrocinados === 'boolean'
            ? [
                el(
                  'div',
                  { className: 'int' },
                  el('b', { textContent: 'Mostrar resultados patrocinados' }),
                  el('button', {
                    className: 'pal' + (d.patrocinados ? ' si' : ''),
                    title: 'Vale para todos los buscadores',
                    onclick: () => di('cambia-patrocinados'),
                  }),
                ),
              ]
            : []),
          d.si && el('div', { className: 'num', textContent: d.quitados }),
          el('p', {
            textContent: d.si
              ? 'anuncios y rastreadores bloqueados en esta página'
              : d.delicada
                ? '\nEn bancos, pagos, sitios oficiales, alojamiento web y reproductores empieza apagado para que nada falle.'
                : '\nLa página carga sin que Ruster quite nada.',
          }),
          el('p', {
            textContent: !d.listas
              ? ''
              : d.listas.ahora
                ? 'Actualizando las listas…'
                : d.listas.mirado
                  ? `Listas al día: ${new Date(d.listas.mirado).toLocaleString('es', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`
                  : 'Listas: las que venían con Ruster',
          }),
          borraWeb(d.dominio),
        ),
  descargas: d => verDescargas(d),
  lista: d => verLista(d),
  torrent: d => verTorrent(d),
  bajar: d => {
    const sel = (l, v) =>
        el('select', {}, ...l.map(([t, n]) => el('option', { textContent: t, value: n, selected: n === v }))),
      a = sel(
        [
          ['320 kbps', 320],
          ['256 kbps', 256],
          ['192 kbps', 192],
          ['128 kbps', 128],
        ],
        320,
      ),
      b = sel(
        [
          ['La mejor que haya', 0],
          ['4K (2160p)', 2160],
          ['2K (1440p)', 1440],
          ['Full HD (1080p)', 1080],
          ['HD (720p)', 720],
          ['Normal (480p)', 480],
        ],
        1080,
      );
    return caja(
      '',
      el('h2', { textContent: 'Bajar' }),
      el('p', { textContent: d.titulo }),
      el(
        'div',
        { className: 'med' },
        el('b', { textContent: 'MP3 · solo el sonido' }),
        a,
        bot('Bajar', () => di('baja-medio', { mp3: true, calidad: +a.value }), true),
      ),
      el(
        'div',
        { className: 'med' },
        el('b', { textContent: 'MP4 · vídeo' }),
        b,
        bot('Bajar', () => di('baja-medio', { mp3: false, calidad: +b.value }), true),
      ),
      el('button', {
        className: 'ava',
        textContent: 'Descarga avanzada…',
        title: 'Busca todos los vídeos de esta página para elegir cuáles bajar',
        onclick: () => di('avanzada'),
      }),
    );
  },
  avanzada: d => avanzada(d),
  guardar: d => {
    const nombre = el('input', {
        placeholder: 'Nueva columna…',
        ariaLabel: 'Nombre de la nueva columna',
        maxLength: 60,
      }),
      k = caja(
        'gua',
        el('h2', { textContent: 'Guardar en' }),
        el('p', { textContent: d.titulo }),
        el(
          'div',
          { className: 'lis' },
          ...d.lista.map(x => {
            const i = el('input', {
                type: 'checkbox',
                id: 'c-' + x.id,
                checked: x.si,
                onchange: () => di('guarda-en', { c: x.id, si: i.checked }),
              }),
              m = el('i');
            if (x.color) m.style.background = x.color;
            return el('label', { className: x.si ? 'si' : '' }, i, el('span', { textContent: x.nombre }), m);
          }),
        ),
        el(
          'form',
          {
            onsubmit: e => {
              e.preventDefault();
              if (nombre.value.trim()) di('guarda-en', { nueva: nombre.value });
            },
          },
          nombre,
          el('button', { textContent: 'Crear' }),
        ),
        el('div', { className: 'b' }, bot('Hecho', fuera, true)),
      ),
      // Al marcar una se vuelve a pintar: el foco sigue donde estaba.
      antes = document.activeElement?.id;
    setTimeout(() => (document.getElementById(antes) || k.querySelector('input')).focus(), 30);
    return k;
  },
  /// Capturar la página: elegir cómo, la marcha y lo que ha salido.
  captura: d => {
    const b = (...h) => el('div', { className: 'b' }, ...h);
    if (d.paso === 'mal')
      return caja(
        'cap',
        el('h2', { textContent: 'No se ha podido capturar' }),
        el('p', { textContent: 'Prueba otra vez, o solo con lo que se ve.' }),
        b(bot('Cerrar', fuera, true)),
      );
    if (d.paso === 'marcha')
      return caja(
        'cap',
        el('h2', { textContent: 'Capturando la página…' }),
        el('progress', { max: 1, value: 0, ariaLabel: 'Capturando' }),
        b(bot('Cancelar', fuera)),
      );
    if (d.paso === 'hecha')
      return caja(
        'cap',
        el('h2', { textContent: 'Captura de la página' }),
        el('img', { ...d.foto, alt: 'La captura' }) /* Con sus medidas: el panel se mide antes de que cargue. */,
        el('p', {
          textContent: `${d.medidas} puntos` + (d.cuantas > 1 ? `, en ${d.cuantas} imágenes porque es muy larga` : ''),
        }),
        d.falta && el('p', { className: 'falta', textContent: d.falta }),
        b(
          bot('Cerrar', fuera),
          d.cuantas === 1 && bot('Copiar', () => di('captura-copia')),
          bot(d.cuantas > 1 ? 'Guardarlas' : 'Guardar', () => di('captura-guarda'), true),
        ),
      );
    const k = caja(
      'cap',
      el('h2', { textContent: 'Capturar la página' }),
      ...[
        ['visible', 'Lo que se ve', 'M4 6h16v12H4z'],
        ['trozo', 'Elegir un trozo', 'M7 3v14h14M3 7h14v14'],
        ['entera', 'Página completa', 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h6'],
      ].map(([que, t, trazo]) =>
        el('button', { className: 'op', onclick: () => di('captura', que) }, Dibujos.trazo(trazo), t),
      ),
    );
    setTimeout(() => k.querySelector('button').focus(), 30);
    return k;
  },
  lecturas: d => {
    const hace = (o, url) => di('lecturas', { o, url }),
      boton = (x, o, title, dibujo) =>
        el(
          'button',
          { className: 'fija', title, ariaLabel: `${title}: ${x.titulo}`, onclick: () => hace(o, x.url) },
          Dibujos.svg(dibujo),
        ),
      fila = x =>
        el(
          'div',
          { className: 'ex' },
          el(
            'button',
            { className: 'abre', title: x.titulo, onclick: () => hace('abre', x.url) },
            x.icono ? el('img', { src: x.icono, alt: '' }) : Dibujos.svg('globo'),
            el(
              'span',
              { textContent: x.titulo },
              el('small', {
                textContent: [x.web, x.articulo && `${x.minutos} min`, x.articulo && 'sin conexión']
                  .filter(Boolean)
                  .join(' · '),
              }),
            ),
          ),
          boton(x, 'leida', x.leida ? 'Dejar sin leer' : 'Marcar como leída', x.leida ? 'vuelve' : 'hecho'),
          boton(x, 'quita', 'Quitar de la lista', 'equis'),
        ),
      parte = (t, l) => (l.length ? [el('h3', { textContent: t }), ...l.map(fila)] : []),
      hay = d.porLeer.length + d.leidas.length,
      arriba = document.querySelector('.lec .lis')?.scrollTop || 0,
      k = caja(
        'lec',
        el('h2', { textContent: 'Lista de lectura' }),
        hay
          ? el('div', { className: 'lis' }, ...parte('Por leer', d.porLeer), ...parte('Leídas', d.leidas))
          : el('p', { textContent: 'Guarda aquí páginas para leerlas después. Los artículos, también sin conexión.' }),
        d.esta &&
          el(
            'div',
            { className: 'b' },
            bot('Guardar esta página', () => hace('guarda'), true),
          ),
      );
    // Al marcar o quitar una se vuelve a pintar: sigue por donde iba.
    setTimeout(() => {
      const l = k.querySelector('.lis');
      if (l) l.scrollTop = arriba;
    });
    return k;
  },
  /// Se aplica según se cambia; no hay nada que aceptar.
  grupo: d => {
    const n = el('input', {
        value: d.nombre,
        maxLength: 40,
        placeholder: 'Trabajo, Viaje…',
        ariaLabel: 'Nombre del grupo',
        oninput: () => di('grupo-cambia', { id: d.id, nombre: n.value }),
      }),
      colores = d.colores.map(([k, nombre]) => {
        const b = el('button', {
          type: 'button',
          className: 'col',
          title: nombre,
          ariaLabel: nombre,
          ariaPressed: String(k === d.color),
          onclick: () => {
            for (const x of colores) x.ariaPressed = String(x === b);
            di('grupo-cambia', { id: d.id, color: k });
          },
        });
        b.style.background = k;
        return b;
      });
    setTimeout(() => n.focus(), 30);
    return caja(
      'gru',
      el('h2', { textContent: 'Grupo de pestañas' }),
      el(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            fuera();
          },
        },
        n,
        el('div', { className: 'cols', role: 'group', ariaLabel: 'Color' }, ...colores),
        el('div', { className: 'b' }, el('button', { className: 'si', textContent: 'Hecho' })),
      ),
    );
  },
  marcador: d => {
    const n = el('input', { value: d.titulo, maxLength: 500, placeholder: d.nombre || '' }),
      nota = el('p', { className: 'nota', textContent: 'Sin nombre, en la barra se ve solo el icono.' }),
      m = el(
        'select',
        {},
        ...[
          ['', 'Como la ventana'],
          ['incognito', 'De incógnito'],
          ['tor', 'Con Tor'],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === (d.modo || '') })),
      ),
      u = el('input', { value: d.url, spellcheck: false, placeholder: 'ejemplo.com' }),
      s = el(
        'select',
        {},
        el('option', { value: '', textContent: 'La barra' }),
        ...d.carpetas.map(k => el('option', { value: k.id, textContent: k.nombre, selected: k.id === d.carpeta })),
      ),
      campo = (t, i) => el('label', {}, el('span', { textContent: t }), i);
    setTimeout(() => {
      (d.mal ? u : n).focus();
      (d.mal ? u : n).select();
    }, 30);
    return caja(
      'mar',
      el(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            di('guarda-marcador', { titulo: n.value, url: u.value, carpeta: s.value, modo: m.value });
          },
        },
        el('h2', { textContent: d.estrella ? 'Guardado en Marcadores' : d.de ? 'Editar marcador' : 'Añadir marcador' }),
        campo('Nombre', n),
        nota,
        campo('Dirección', u),
        d.mal && el('p', { className: 'mal', textContent: d.mal }),
        d.carpetas.length > 0 && campo('Guardar en', s),
        campo('Abrir', m),
        el(
          'div',
          { className: 'b' },
          d.estrella
            ? el('button', { type: 'button', textContent: 'Quitar', onclick: () => di('quita-estrella') })
            : el('button', { type: 'button', textContent: 'Cancelar', onclick: fuera }),
          el('button', { textContent: d.estrella ? 'Hecho' : 'Guardar', className: 'si' }),
        ),
      ),
    );
  },
  carpeta: d => {
    const n = el('input', { value: d.nombre, maxLength: 60, ariaLabel: 'Nombre de la carpeta' });
    setTimeout(() => {
      n.focus();
      n.select();
    }, 30);
    return caja(
      'mar',
      el(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            di('guarda-carpeta', n.value);
          },
        },
        el('h2', { textContent: d.id ? 'Cambiar el nombre de la carpeta' : 'Carpeta nueva' }),
        n,
        el(
          'div',
          { className: 'b' },
          el('button', { type: 'button', textContent: 'Cancelar', onclick: fuera }),
          el('button', { textContent: d.id ? 'Guardar' : 'Crear', className: 'si' }),
        ),
      ),
    );
  },
  buscar: () => {
    const i = el('input', { placeholder: 'Buscar en la página', value: busca || '' }),
      n = el('span', { id: 'n' }),
      va = (atras, sigue) => {
        busca = i.value;
        di('busca', { t: i.value, atras, sigue });
      };
    i.oninput = () => va(false, false);
    i.onkeydown = e => {
      if (e.key === 'Enter') va(e.shiftKey, true);
    };
    setTimeout(() => {
      i.focus();
      i.select();
      if (i.value) va(false, false);
    }, 30);
    return caja(
      'bus',
      i,
      n,
      bot('↑', () => va(true, true)),
      bot('↓', () => va(false, true)),
      bot('✕', fuera),
    );
  },
  /// Todas las encendidas. La chincheta las deja puestas en la barra.
  extensiones: d =>
    caja(
      'exl',
      el('h2', { textContent: 'Extensiones' }),
      ...d.lista.map(x =>
        el(
          'div',
          { className: 'ex' },
          el(
            'button',
            { className: 'abre', title: x.titulo, onclick: () => di('extension-pulsa', { id: x.id }) },
            x.icono ? el('img', { src: x.icono, alt: '' }) : Dibujos.svg('extensiones'),
            el('span', { textContent: x.nombre }),
            x.texto && el('small', { textContent: x.texto }),
          ),
          el(
            'button',
            {
              className: 'fija' + (x.fijada ? ' si' : ''),
              title: x.fijada ? 'Quitar de la barra' : 'Dejar en la barra',
              ariaLabel: (x.fijada ? 'Quitar de la barra ' : 'Dejar en la barra ') + x.nombre,
              ariaPressed: String(x.fijada),
              onclick: () => di('extension-fija', { id: x.id, si: !x.fijada }),
            },
            Dibujos.svg('chincheta'),
          ),
        ),
      ),
      el(
        'div',
        { className: 'b' },
        bot('Gestionar extensiones', () => di('extension-gestiona')),
      ),
    ),
  /// Antes de añadir una, o si pide más permisos.
  extension: d =>
    caja(
      'exq',
      el(
        'div',
        { className: 'quien' },
        d.icono && el('img', { src: d.icono, alt: '' }),
        el('h2', { textContent: d.titulo }),
      ),
      el('p', { textContent: d.puede.length ? 'Podrá:' : 'No pide ningún permiso especial.' }),
      d.puede.length && el('ul', {}, ...d.puede.map(t => el('li', { textContent: t }))),
      d.falta.length &&
        el('p', {
          className: 'falta',
          textContent: `En Ruster no le funcionará: ${d.falta.join(', ')}. Puede que por eso falle alguna parte, o toda.`,
        }),
      el('p', { textContent: 'Añade solo las de quien te fíes. En incógnito y con Tor no actúan.' }),
      el(
        'div',
        { className: 'b' },
        bot('Cancelar', () => resp(null)),
        bot(d.boton, () => resp(true), true),
      ),
    ),
  permiso: d =>
    caja(
      '',
      el('h2', { textContent: `${d.origen} quiere ${d.que}` }),
      d.detalle && el('p', { textContent: d.detalle }),
      el(
        'div',
        { className: 'b' },
        bot(d.unavez ? 'Cancelar' : 'Bloquear', () => resp(d.unavez ? null : false)),
        bot(d.unavez ? 'Abrir' : 'Permitir', () => resp(true), true),
      ),
    ),
  /// Enviar un vídeo a la tele: el aviso si hay VPN, las que se encuentran y, ya puesto, los mandos.
  tele: d => {
    clearInterval(enMarcha);
    const di2 = (que, n) => di('tele', { que, n }),
      pie = (...l) => el('div', { className: 'b' }, ...l),
      titulo = t => el('h2', { textContent: t }),
      dice = t => el('p', { textContent: t });
    if (d.fase === 'aviso')
      return caja(
        'apa',
        titulo('La tele no usa tu VPN ni tu proxy'),
        dice('El vídeo se lo baja la tele por la conexión de casa: esa web verá tu dirección de verdad.'),
        pie(
          bot('Cancelar', fuera),
          bot('Buscar teles', () => di2('sigue'), true),
        ),
      );
    if (d.fase === 'nada')
      return caja(
        'apa',
        titulo('Este vídeo no se puede enviar'),
        dice(
          'La web no da su dirección, o está protegido. Pasa en YouTube, Netflix y otras: usa su aplicación en la tele.',
        ),
        pie(bot('Cerrar', fuera, true)),
      );
    if (d.fase === 'mal')
      return caja(
        'apa',
        titulo(d.texto),
        dice('Algunas webs solo dejan ver sus vídeos en el navegador.'),
        pie(
          bot('Cerrar', fuera),
          bot('Buscar otra vez', () => di2('busca'), true),
        ),
      );
    if (d.fase === 'conecta')
      return caja('apa', titulo(`Enviando a ${d.texto}…`), pie(bot('Cancelar', () => di2('para'))));
    if (d.fase === 'va') {
      const t = () => Math.min(d.dura || 1e9, d.t + (d.pausa || !d.va ? 0 : (Date.now() - d.cuando) / 1000)),
        hora = el('span', { className: 'hor' }),
        barra = el('input', {
          type: 'range',
          min: 0,
          max: Math.floor(d.dura),
          ariaLabel: 'Por dónde va',
          onchange: () => di2('va', +barra.value),
        });
      let tocando = false;
      barra.onpointerdown = () => (tocando = true);
      const pon = () => {
        if (!tocando) barra.value = Math.floor(t());
        hora.textContent = reloj(Math.floor(t())) + (d.dura ? ' / ' + reloj(Math.floor(d.dura)) : '');
      };
      pon();
      if (!d.pausa) enMarcha = setInterval(pon, 1000);
      return caja(
        'apa',
        titulo(`En «${d.en}»`),
        d.titulo && el('p', { className: 'una', textContent: d.titulo }),
        d.dura > 0 && barra,
        el(
          'div',
          { className: 'b' },
          hora,
          bot('Parar', () => di2('para')),
          bot(d.pausa ? 'Seguir' : 'Pausar', () => di2('pausa'), true),
        ),
      );
    }
    return caja(
      'apa',
      titulo('Enviar a la tele'),
      d.teles?.length > 0 && dice('Pulsa a cuál.'),
      d.videos?.length > 1 &&
        el(
          'select',
          { ariaLabel: 'Qué vídeo', onchange: e => di2('video', e.target.selectedIndex) },
          ...d.videos.map((x, i) => el('option', { textContent: x, selected: i === d.elegido })),
        ),
      d.teles?.length > 0 &&
        el(
          'div',
          { className: 'lis' },
          ...d.teles.map((x, i) =>
            el(
              'button',
              { className: 'fi', onclick: () => di2('manda', i) },
              el('span', {}, el('b', { textContent: x.nombre }), x.modelo && el('small', { textContent: x.modelo })),
            ),
          ),
        ),
      d.buscando
        ? dice('Buscando en tu red…')
        : !d.teles?.length &&
            dice('No se ha encontrado ninguna. Tiene que estar encendida y en la misma red que este equipo.'),
      pie(bot('Cancelar', fuera), !d.buscando && bot('Buscar otra vez', () => di2('busca'))),
    );
  },
  /// Qué aparato se le da a una web. La lista cambia sola al enchufar y desenchufar, y lo marcado se queda.
  aparato: d => {
    if (ahora?.tipo !== 'aparato' || !d.lista.some(x => x.id === elegido)) elegido = null;
    const si = bot('Conectar', () => resp(elegido), true),
      que = { usb: 'un aparato USB', hid: 'un mando u otro aparato', serial: 'un puerto serie' }[d.tipo];
    si.disabled = elegido === null;
    return caja(
      'apa',
      el('h2', { textContent: `${d.origen} quiere usar ${que}` }),
      d.lista.length
        ? el(
            'div',
            { className: 'lis' },
            ...d.lista.map(x =>
              el(
                'label',
                { className: 'fi' },
                el('input', {
                  type: 'radio',
                  name: 'aparato',
                  checked: x.id === elegido,
                  onchange: () => {
                    elegido = x.id;
                    si.disabled = false;
                  },
                }),
                el(
                  'span',
                  {},
                  el('b', { textContent: x.nombre }),
                  x.detalle && el('small', { textContent: x.detalle }),
                ),
              ),
            ),
          )
        : el('p', { textContent: 'No hay ninguno conectado. Enchufa uno y saldrá aquí.' }),
      el('p', { textContent: 'Solo podrá usar el que elijas.' }),
      el(
        'div',
        { className: 'b' },
        bot('Cancelar', () => resp(null)),
        si,
      ),
    );
  },
  traducir: d => verTraducir(d),
  traduccion: d => verTraduccion(d),
  /// Lo que Claude no puede hacer por su cuenta. Nada queda marcado: se contesta con el ratón o yendo hasta el botón.
  claude: d =>
    caja(
      '',
      el('h2', { textContent: `Claude quiere ${d.que}` }),
      d.detalle && el('p', { textContent: d.detalle }),
      el('p', {
        textContent:
          'Permítelo solo si se lo has pedido tú. Una web o un correo pueden llevar órdenes escondidas para la IA.',
      }),
      el(
        'div',
        { className: 'b' },
        bot('No', () => resp(null)),
        bot('Permitir', () => resp(true), true),
      ),
    ),
  passkey: d =>
    caja(
      '',
      el('h2', { textContent: d.crea ? `Crear una passkey en ${d.origen}` : `Entrar en ${d.origen} con una passkey` }),
      d.aqui &&
        el(
          'div',
          { className: 'aqui' },
          el('p', {
            textContent: d.crea
              ? 'Guárdala en este equipo, con un PIN. Solo podrás usarla tú.'
              : 'Tienes una guardada en este equipo.',
          }),
          bot(d.crea ? 'Guardar en este equipo' : 'Usar la de este equipo', () => resp('aqui'), true),
        ),
      ...(d.qr
        ? [
            el('p', { textContent: 'Escanea este código con la cámara de tu móvil.' }),
            dibujaMovil(d.qr),
            el('p', {
              textContent:
                'Tenlo cerca de este equipo y con el Bluetooth encendido. También vale una llave de seguridad USB.',
            }),
          ]
        : [
            el('p', {
              textContent: d.aqui
                ? 'O conecta una llave de seguridad USB y tócala.'
                : 'Conecta tu llave de seguridad USB y tócala.',
            }),
            !d.aqui &&
              el('p', {
                textContent:
                  'Con el móvil y un código QR, Ruster todavía no puede. Si no tienes llave, cancela y usa otra forma de entrar.',
              }),
          ]),
      el(
        'div',
        { className: 'b' },
        bot('Cancelar', () => resp(null)),
      ),
    ),
  'pin-passkey': d => {
    const campo = t =>
        el('input', {
          type: 'password',
          placeholder: t,
          ariaLabel: t,
          autocomplete: 'off',
          maxLength: 128,
          disabled: d.falta > 0,
        }),
      i = campo(d.nuevo ? 'PIN nuevo' : 'PIN'),
      j = d.nuevo && campo('Otra vez'),
      mal = el('p', { className: 'mal', role: 'alert', textContent: d.falta > 0 ? '' : d.error }),
      si = el('button', { textContent: d.crea ? 'Guardar' : 'Entrar', className: 'si', disabled: d.falta > 0 });
    if (d.falta > 0) {
      let n = d.falta;
      const dice = () => {
        if (!mal.isConnected && n !== d.falta) return clearInterval(r);
        mal.textContent = n > 0 ? `Demasiados intentos. Espera ${reloj(n)}.` : '';
        if (n-- > 0) return;
        clearInterval(r);
        i.disabled = si.disabled = false;
        i.focus();
      };
      const r = setInterval(dice, 1000);
      dice();
    }
    setTimeout(() => i.focus(), 30);
    return caja(
      '',
      el(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            if (!i.value) return;
            if (i.value.length < d.minimo && d.nuevo) mal.textContent = `Pon al menos ${d.minimo} letras o cifras.`;
            else if (j && i.value !== j.value) mal.textContent = 'No coinciden.';
            else resp(i.value);
          },
        },
        el('h2', { textContent: d.nuevo ? 'Elige un PIN para tus passkeys' : 'Escribe el PIN de tus passkeys' }),
        el('p', {
          textContent: d.nuevo
            ? 'Es solo tuyo y vale para todas las de este equipo. Si lo olvidas no se puede recuperar: ten otra forma de entrar.'
            : [d.origen, d.cuenta].filter(Boolean).join('\n'),
        }),
        i,
        j,
        mal,
        el(
          'div',
          { className: 'b' },
          el('button', { type: 'button', textContent: 'Cancelar', onclick: () => resp(null) }),
          si,
        ),
      ),
    );
  },
  'cuenta-passkey': d =>
    caja(
      '',
      el('h2', { textContent: `¿Con qué cuenta entras en ${d.origen}?` }),
      el(
        'div',
        { className: 'lis' },
        ...d.lista.map((c, i) =>
          el(
            'label',
            { onclick: () => resp(i) },
            c.nombre,
            el('small', { textContent: c.de === c.nombre ? '' : c.de }),
          ),
        ),
      ),
      el(
        'div',
        { className: 'b' },
        bot('Cancelar', () => resp(null)),
      ),
    ),
  'clave-ajena': d =>
    caja(
      '',
      el('h2', { textContent: `Esa es tu contraseña de ${d.de}` }),
      el('p', { textContent: `Estás en ${d.origen}, donde no habías entrado antes. No se ha enviado.` }),
      el('p', {
        textContent: `Si creías estar en ${d.de}, es un engaño: cierra la página. Si te estás registrando, mejor pon otra.`,
      }),
      el(
        'div',
        { className: 'b' },
        bot('Usarla igualmente', () => resp(true)),
        bot('No enviarla', () => resp(null), true),
      ),
    ),
  'guardar-clave': d =>
    caja(
      '',
      el('h2', { textContent: d.cambia ? '¿Cambiar la contraseña guardada?' : '¿Guardar la contraseña?' }),
      el('p', { textContent: `${d.origen}${d.usuario ? '\n' + d.usuario : ''}` }),
      el(
        'div',
        { className: 'b' },
        bot('Nunca aquí', () => resp('nunca')),
        bot('Ahora no', () => resp(null)),
        bot('Guardar', () => resp('guardar'), true),
      ),
    ),
  'guardar-direccion': d =>
    caja(
      '',
      el('h2', { textContent: d.cambia ? `¿Completar «${d.cambia}» con estos datos?` : '¿Guardar estos datos?' }),
      el('p', { textContent: d.lineas.join('\n') }),
      el('p', { textContent: 'Para rellenarlos la próxima vez. Quedan cifrados en tu equipo.' }),
      el(
        'div',
        { className: 'b' },
        bot('Nunca aquí', () => resp('nunca')),
        bot('Ahora no', () => resp(null)),
        bot('Guardar', () => resp('guardar'), true),
      ),
    ),
  /// Pegada a un campo de la web, que sigue teniendo el foco: las flechas las recoge windows/fill.js y aquí solo se marca.
  rellenar: d => {
    const pie = t => el('button', { className: 'ges', textContent: t, onclick: () => di('relleno-gestiona') });
    if (d.que !== 'nueva')
      return caja(
        'rel',
        el(
          'div',
          { className: 'lis' },
          ...d.lista.map((x, i) =>
            el(
              'button',
              { className: 'una', onclick: () => di('relleno-elige', i) },
              el('b', { textContent: x.t }),
              x.d && el('span', { textContent: x.d }),
              x.r && el('small', { textContent: 'Rellena: ' + x.r }),
            ),
          ),
        ),
        pie(d.que === 'cuentas' ? 'Contraseñas…' : 'Mis datos…'),
      );
    const n = el('output', { textContent: d.largo }),
      largo = el('input', { type: 'range', min: 8, max: d.max, value: d.largo, ariaLabel: 'Largo' }),
      simbolos = el('input', { type: 'checkbox', checked: d.simbolos }),
      otra = () => {
        n.textContent = largo.value;
        di('relleno-genera', { largo: +largo.value, simbolos: simbolos.checked });
      };
    largo.oninput = simbolos.onchange = otra;
    return caja(
      'rel',
      el(
        'button',
        { className: 'una', onclick: () => di('relleno-elige', 0) },
        el('b', { textContent: 'Usar una contraseña segura' }),
        el('code', { id: 'propuesta', textContent: d.propuesta }),
        el('small', { textContent: 'Al enviar el formulario, Ruster te ofrecerá guardarla' }),
      ),
      el(
        'div',
        { className: 'aj' },
        el('label', {}, 'Largo', largo, n),
        el('label', {}, simbolos, 'Símbolos'),
        el('button', { textContent: 'Otra', onclick: otra }),
      ),
    );
  },
  prompt: d => {
    const i = el('input', {
        value: d.valor || '',
        ariaLabel: d.texto || 'Respuesta',
        type: d.clave ? 'password' : 'text',
      }),
      f = el(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            resp(i.value);
          },
        },
        el('h2', { textContent: d.origen }),
        el('p', { textContent: d.texto }),
        i,
        el(
          'div',
          { className: 'b' },
          el('button', { type: 'button', textContent: 'Cancelar', onclick: () => resp(null) }),
          el('button', { textContent: 'Aceptar', className: 'si' }),
        ),
      );
    setTimeout(() => {
      i.focus();
      i.select();
    }, 30);
    return caja('', f);
  },
  usuario: d => {
    const u = el('input', { placeholder: 'Usuario' }),
      p = el('input', { placeholder: 'Contraseña', type: 'password' });
    setTimeout(() => u.focus(), 30);
    return caja(
      '',
      el(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            resp({ u: u.value, p: p.value });
          },
        },
        el('h2', { textContent: `Entrar en ${d.origen}` }),
        !d.segura && el('p', { textContent: 'La conexión no está cifrada: otros podrían ver la contraseña.' }),
        u,
        p,
        el(
          'div',
          { className: 'b' },
          el('button', { type: 'button', textContent: 'Cancelar', onclick: () => resp(null) }),
          el('button', { textContent: 'Entrar', className: 'si' }),
        ),
      ),
    );
  },
  certificado: d => {
    let n = 0;
    const l = el('div', { className: 'lis' });
    d.lista.forEach((x, i) =>
      l.append(
        el(
          'label',
          {
            className: i ? '' : 'm',
            onclick: () => {
              n = i;
              [...l.children].forEach((y, j) => y.classList.toggle('m', j === i));
            },
            ondblclick: () => resp(i),
          },
          x.nombre,
          el('small', { textContent: `Emitido por ${x.de} · hasta ${x.hasta}` }),
        ),
      ),
    );
    return caja(
      '',
      el('h2', { textContent: 'Elige tu certificado digital' }),
      el('p', { textContent: `${d.origen} lo pide para saber quién eres.` }),
      l,
      el(
        'div',
        { className: 'b' },
        bot('Ninguno', () => resp(null)),
        bot('Usar este', () => resp(n), true),
      ),
    );
  },
  pantalla: d =>
    caja(
      'pan',
      el('h2', { textContent: `¿Qué quieres compartir con ${d.origen}?` }),
      el(
        'div',
        { className: 'lis' },
        ...d.lista.map((s, i) =>
          el('label', { onclick: () => resp(i) }, el('img', { src: s.foto }), el('small', { textContent: s.nombre })),
        ),
      ),
      el(
        'div',
        { className: 'b' },
        bot('Cancelar', () => resp(null)),
      ),
    ),
};
ruster.oye('panel', x => {
  if (x?.mira || x?.pega !== undefined) {
    if (ahora?.tipo === 'lista') {
      miraLista(x);
      mide();
    }
    return;
  }
  if (x?.tipo === 'descargas' && ahora?.tipo === 'descargas' && vista) {
    ahora = x;
    if (x.ancho) {
      c.style.maxWidth = x.ancho + 'px';
      c.style.setProperty('--alto', x.alto - 22 + 'px');
    }
    vista.pinta(x.datos);
    return mide();
  }
  if (x?.propuesta || x?.marca !== undefined) {
    if (ahora?.tipo !== 'rellenar') return;
    if (x.propuesta) document.getElementById('propuesta').textContent = x.propuesta;
    else
      c.querySelectorAll('.una').forEach((b, i) => {
        b.classList.toggle('m', i === x.marca);
        if (i === x.marca) b.scrollIntoView({ block: 'nearest' });
      });
    return;
  }
  if (x?.avance >= 0) {
    const b = document.querySelector('.cap progress');
    if (b) b.value = x.avance;
    return;
  }
  if (x?.traducir || x?.traduccion) {
    const [tipo] = Object.keys(x);
    if (ahora?.tipo !== tipo) return;
    const antes = ahora.datos;
    ahora = { ...ahora, datos: x[tipo] };
    // Mientras baja solo se mueve la raya: hacerlo entero de nuevo quitaría el foco del botón.
    if (antes.total && x[tipo].total && antes.estado === x[tipo].estado) return pintaBaja(x[tipo]);
    c.replaceChildren(P[tipo](x[tipo]));
    return mide();
  }
  if (x?.zoom) {
    const z = document.getElementById('z');
    if (z) z.textContent = x.zoom;
    return;
  }
  if (x?.encontrado) {
    const n = document.getElementById('n');
    if (n) n.textContent = x.encontrado[1] ? x.encontrado.join(' de ') : busca ? 'Nada' : '';
    return;
  }
  const pon = (an, al) => {
    c.style.maxWidth = an + 'px';
    c.style.setProperty('--alto', al - 22 + 'px');
  };
  if (x?.medidas) {
    pon(...x.medidas);
    return mide(ahora?.datos?.x === undefined ? undefined : ahora.datos.x - 14);
  }
  if (x?.ancho) pon(x.ancho, x.alto);
  const mismo = ahora && x && ahora.tipo === x.tipo && JSON.stringify(ahora.datos) === JSON.stringify(x.datos);
  if (mismo && x.tipo !== 'buscar') return mide(x.datos?.x - 14);
  const nueva = x && P[x.tipo] ? P[x.tipo](x.datos) : null;
  ahora = x;
  vista = x?.tipo === 'descargas' ? nueva : null;
  c.replaceChildren(...(nueva ? [nueva] : []));
  if (x) mide(x.datos?.x === undefined ? undefined : x.datos.x - 14);
});
addEventListener('keydown', e => {
  if (e.key === 'Escape') fuera();
});
di('panel-listo');
