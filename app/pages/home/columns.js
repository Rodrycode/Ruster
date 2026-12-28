// Las columnas y lo que se hace en ellas.
let E = { columnas: [], vista: {}, colores: [], deshacer: '' },
  pendiente = false,
  /// Cuántas del historial se piden: más, según se baja.
  cuantasHistorial = 200;
const TANDA = 100,
  vistas = new Map(),
  propias = () => E.columnas.filter(c => !c.auto),
  esta = (c, url) => c.paginas.some(p => p.url === url);

/// Mientras se arrastra, se elige en un menú o se rellena un cuadro no se cambia nada debajo: se pinta al acabar.
const ocupado = () => !!(arrastre || menuAbierto || document.querySelector('dialog'));
function alCerrarAlgo() {
  if (pendiente && !ocupado()) trae();
}
let vuelta = 0;
async function trae() {
  if (ocupado()) {
    pendiente = true;
    return;
  }
  pendiente = false;
  const v = ++vuelta,
    d = await di('columnas', { n: cuantasHistorial });
  if (!d || v !== vuelta) return;
  if (ocupado()) {
    pendiente = true;
    return;
  }
  E = d;
  pinta();
}
/// Manda un cambio y vuelve a pintar. Lo que dice se puede deshacer.
async function haz(o, x, dice) {
  const r = await di(o, x);
  await trae();
  if (r !== false && dice) avisa(dice, true);
  return r;
}
async function deshaz() {
  const dice = await di('deshacer');
  await trae();
  avisa(dice ? t('inicio.deshecho', { dice }) : t('inicio.nadaQueDeshacer'));
}
const abre = (url, donde, marcador) => di('pagina-abre', { url, donde, marcador });

function pinta() {
  const { densidad, tamano, acento, fondo } = E.vista,
    raiz = document.documentElement;
  raiz.dataset.densidad = densidad;
  raiz.dataset.tamano = tamano;
  raiz.dataset.fondo = fondo;
  acento ? raiz.style.setProperty('--ac', acento) : raiz.style.removeProperty('--ac');
  $('deshacer').hidden = !E.deshacer;
  $('deshacer').title = t('inicio.deshacerEso', { dice: E.deshacer });
  const cols = $('cols'),
    ids = new Set(E.columnas.map(c => c.id));
  for (const [id, v] of vistas)
    if (!ids.has(id)) {
      v.e.remove();
      vistas.delete(id);
    }
  E.columnas.forEach((c, i) => {
    let v = vistas.get(c.id);
    if (!v) vistas.set(c.id, (v = vistaColumna(c.id)));
    if (cols.children[i] !== v.e) cols.insertBefore(v.e, cols.children[i]);
    v.pinta(c);
  });
  $('saltos').replaceChildren(
    ...E.columnas.map(c =>
      el('button', {
        textContent: c.nombre,
        onclick: () => vistas.get(c.id).e.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }),
      }),
    ),
  );
  marcaSalto();
  traeIconos(E.columnas.flatMap(c => c.paginas));
}
/// En pantallas estrechas se ve una columna cada vez: arriba, cuál es.
function marcaSalto() {
  const c = $('cols'),
    n = Math.round(c.scrollLeft / Math.max(1, c.clientWidth));
  [...$('saltos').children].forEach((b, i) => (b.ariaPressed = String(i === n)));
}
$('cols').addEventListener('scroll', marcaSalto, { passive: true });

function vistaColumna(id) {
  const ic = el('button', { type: 'button', className: 'ic' }),
    nom = el('span', { className: 'nom', role: 'heading' }),
    num = el('small'),
    mas = boton('puntos', t('inicio.opcionesColumna'), () => menuDe(mas, opcionesColumna(v.c))),
    cab = el('div', { className: 'cab', draggable: true }, ic, nom, num, mas),
    lista = el('div', { className: 'lista', role: 'list' }),
    tira = el('div', {
      className: 'tira',
      role: 'separator',
      tabIndex: 0,
      title: t('inicio.arrastraAncho'),
    }),
    pie = el(
      'button',
      { type: 'button', className: 'otra', onclick: () => cuadroPagina(v.c) },
      dibujo('mas'),
      t('inicio.anadirPagina'),
    ),
    e = el('section', { className: 'col', data: { id } }, el('div', { className: 'caja' }, cab, lista, pie), tira),
    v = { e, lista, c: null, n: TANDA, clave: '' };
  nom.setAttribute('aria-level', 2);
  tira.setAttribute('aria-orientation', 'vertical');
  tira.setAttribute('aria-label', t('inicio.anchoColumna'));
  ic.onclick = () => haz('columna-ajusta', { id, contraida: !v.c.contraida });
  cab.oncontextmenu = m => {
    m.preventDefault();
    menu(m.clientX, m.clientY, opcionesColumna(v.c));
  };
  /// Solo se ponen las que caben y alguna más: al bajar van saliendo las otras.
  const sigue = () => {
    // Contraída no se ve ninguna.
    if (!lista.clientHeight || lista.scrollTop + lista.clientHeight < lista.scrollHeight - 500) return;
    if (v.n < v.c.paginas.length) {
      const l = v.c.paginas.slice(v.n, v.n + TANDA);
      v.n += TANDA;
      lista.append(...l.map(p => fila(p, v)));
      traeIconos(l);
    } else if (v.c.total > v.c.paginas.length && cuantasHistorial <= v.c.paginas.length) {
      cuantasHistorial += 400;
      trae();
    }
  };
  lista.addEventListener('scroll', sigue, { passive: true });
  v.pinta = c => {
    v.c = c;
    e.classList.toggle('contraida', c.contraida);
    pie.hidden = c.auto;
    c.ancho ? e.style.setProperty('--ancho', c.ancho + 'px') : e.style.removeProperty('--ancho');
    e.style.setProperty('--k', c.color);
    e.style.setProperty('--tinte', c.color + '73');
    e.ariaLabel = c.nombre;
    nom.textContent = nom.title = c.nombre;
    num.textContent = t.numero(c.total);
    ic.replaceChildren(icoColumna(c.icono));
    ic.title = t(c.contraida ? 'inicio.expandirEsa' : 'inicio.contraerEsa', { columna: c.nombre });
    ic.ariaExpanded = String(!c.contraida);
    const k = JSON.stringify(c.paginas);
    if (k === v.clave) return;
    v.clave = k;
    const y = lista.scrollTop;
    lista.replaceChildren(
      ...(c.paginas.length
        ? c.paginas.slice(0, v.n).map(p => fila(p, v))
        : [el('p', { className: 'vacia', textContent: VACIA[c.tipo] })]),
    );
    lista.scrollTop = y;
    // Si ya estaba abajo del todo no habrá otro desplazamiento que lo pida.
    requestAnimationFrame(sigue);
  };
  ancho(tira, v);
  arrastraColumna(cab, v);
  recibe(v);
  return v;
}
const VACIA = {
  historial: t('inicio.vacia.historial'),
  frecuentes: t('inicio.vacia.frecuentes'),
  marcadores: t('inicio.vacia.marcadores'),
  propia: t('inicio.vacia.propia'),
};
function fila(p, v) {
  const a = el(
      'a',
      { href: p.url, title: `${p.titulo}\n${p.url}`, draggable: true },
      icono(p),
      el('span', { className: 't', textContent: p.titulo }),
      p.fija && el('span', { className: 'fi', title: t('inicio.fijada') }, dibujo('chincheta')),
      el('small', { textContent: dominio(p.url) }),
    ),
    mas = boton('puntos', t('inicio.opcionesPagina'), () => menuDe(mas, opcionesPagina(p, v.c))),
    e = el('div', { className: 'fila', role: 'listitem', data: { url: p.url } }, a, mas);
  alPulsar(a, p.url, v.c?.tipo === 'marcadores');
  e.oncontextmenu = m => {
    m.preventDefault();
    menu(m.clientX, m.clientY, opcionesPagina(p, v.c));
  };
  arrastraPagina(a, p, v);
  return e;
}
/// Los clics los lleva Ruster, y no el enlace: así las webs de Acceso privado se abren en su ventana.
function alPulsar(a, url, marcador) {
  a.onclick = m => {
    m.preventDefault();
    abre(url, m.shiftKey ? 'ventana' : m.ctrlKey || m.metaKey ? 'pestana' : 'aqui', marcador);
  };
  a.onauxclick = m => {
    if (m.button !== 1) return;
    m.preventDefault();
    abre(url, 'pestana', marcador);
  };
}

/// `c` es la columna en la que está, o nada si sale del buscador.
function opcionesPagina(p, c) {
  const { url } = p,
    otras = propias().filter(x => x !== c),
    pon = (x, de) =>
      haz(
        'pagina-pon',
        { url, titulo: p.titulo, a: x.id, de },
        de ? t('inicio.movidaA', { columna: x.nombre }) : t('inicio.anadidaA', { columna: x.nombre }),
      ),
    nueva = de => ({
      t: t('inicio.nuevaColumnaMas'),
      f: () => cuadroColumna(null, id => pon({ id, nombre: t('inicio.laColumna') }, de)),
    });
  return [
    { t: t('comun.abrir'), f: () => abre(url, 'aqui', c?.tipo === 'marcadores') },
    { t: t('comun.abrirPestana'), f: () => abre(url, 'pestana') },
    { t: t('comun.abrirVentana'), f: () => abre(url, 'ventana') },
    { t: t('comun.copiarDireccion'), f: () => di('pagina-copia', url).then(() => avisa(t('comun.direccionCopiada'))) },
    '-',
    { t: t('inicio.editarTitulo'), f: () => cuadroTitulo(p) },
    c && {
      t: p.fija ? t('inicio.dejarDeFijar') : t('inicio.fijarArriba'),
      f: () => haz('pagina-fija', { url, c: c.id, si: !p.fija }),
    },
    '-',
    c &&
      !c.auto && {
        t: t('inicio.moverAOtra'),
        sub: () => [...otras.map(x => ({ t: x.nombre, f: () => pon(x, c.id) })), '-', nueva(c.id)],
      },
    {
      t: c ? t('inicio.anadirAOtra') : t('inicio.dondeEsta'),
      // Las que ya la tienen salen marcadas, y pulsarlas la quita.
      sub: () => [
        ...otras.map(x => ({
          t: x.nombre,
          si: esta(x, url),
          f: () =>
            esta(x, url)
              ? haz('pagina-quita', { url, c: x.id }, t('inicio.quitadaDe', { columna: x.nombre }))
              : pon(x, undefined),
        })),
        '-',
        nueva(),
      ],
    },
    c && '-',
    c && {
      t: c.auto ? t('inicio.ocultarAqui') : t('inicio.eliminarDeAqui'),
      mal: !c.auto,
      f: () =>
        haz(
          'pagina-quita',
          { url, c: c.id },
          t(c.auto ? 'inicio.ocultaEn' : 'inicio.quitadaDe', { columna: c.nombre }),
        ),
    },
  ].filter(Boolean);
}
/// En cualquier hueco: crear una columna, o cambiar el aspecto.
const opcionesFondo = () => [
  { t: t('inicio.anadirColumna'), f: () => cuadroColumna() },
  '-',
  { t: t('inicio.personalizarMas'), f: cuadroVista },
  { t: t('inicio.igualar'), no: !E.columnas.some(c => c.ancho), f: () => haz('columnas-iguala') },
  { t: t('comun.deshacer'), no: !E.deshacer, f: deshaz },
];
addEventListener('contextmenu', m => {
  // Los campos conservan su menú, y las páginas y las cabeceras ya han abierto el suyo.
  if (m.defaultPrevented || document.body.classList.contains('privada') || m.target.closest('input,.menu,dialog,#res'))
    return;
  m.preventDefault();
  const c = vistas.get(m.target.closest('.caja')?.parentNode.dataset.id)?.c;
  menu(m.clientX, m.clientY, [
    ...(c && !c.auto ? [{ t: t('inicio.anadirPaginaA', { columna: c.nombre }), f: () => cuadroPagina(c) }] : []),
    ...opcionesFondo(),
  ]);
});
const ORDEN = [
  ['manual', t('inicio.orden.manual')],
  ['nombre', t('inicio.orden.nombre')],
  ['fecha', t('inicio.orden.fecha')],
];
function opcionesColumna(c) {
  const i = E.columnas.indexOf(c),
    ajusta = x => haz('columna-ajusta', { id: c.id, ...x }),
    mueve = antes => haz('columna-mueve', { id: c.id, antes });
  return [
    {
      nodo: muestras(t('inicio.color'), c.color, color => {
        cierraMenu();
        ajusta({ color });
      }),
    },
    '-',
    { t: t('inicio.nombreIconoColor'), f: () => cuadroColumna(c) },
    !c.auto && { t: t('inicio.anadirPaginaMas'), f: () => cuadroPagina(c) },
    !c.auto && {
      t: t('inicio.ordenar'),
      sub: () => ORDEN.map(([k, t]) => ({ t, si: c.orden === k, f: () => ajusta({ orden: k }) })),
    },
    c.tipo === 'historial' && { t: t('inicio.historialEntero'), f: () => abre('ruster://historial/') },
    c.tipo === 'marcadores' && { t: t('inicio.importar'), f: () => abre('ruster://favoritos/') },
    c.auto && {
      t: t('inicio.verOcultas', { n: c.ocultas }),
      no: !c.ocultas,
      f: () => haz('columna-ocultas', c.id, t('inicio.vuelvenAVerse')),
    },
    '-',
    { t: t('inicio.anadirColumna'), f: () => cuadroColumna() },
    { t: c.contraida ? t('inicio.expandir') : t('inicio.contraer'), f: () => ajusta({ contraida: !c.contraida }) },
    { t: t('inicio.anchoDeSerie'), no: !c.ancho, f: () => ajusta({ ancho: 0 }) },
    { t: t('inicio.moverIzquierda'), no: !i, f: () => mueve(E.columnas[i - 1].id) },
    {
      t: t('inicio.moverDerecha'),
      no: i === E.columnas.length - 1,
      f: () => mueve(E.columnas[i + 2]?.id ?? null),
    },
    !c.auto && '-',
    !c.auto && {
      t: t('inicio.vaciar'),
      mal: true,
      no: !c.total,
      f: () => haz('columna-vacia', c.id, t('inicio.haQuedadoVacia', { columna: c.nombre })),
    },
    c.tipo === 'propia' && {
      t: t('inicio.eliminarColumna'),
      mal: true,
      f: () => haz('columna-elimina', c.id, t('inicio.columnaEliminada', { columna: c.nombre })),
    },
  ].filter(Boolean);
}

function cuadroColumna(c, luego) {
  const x = {
      nombre: c?.nombre || '',
      icono: c?.icono || 'carpeta',
      color: c ? c.color : (E.colores.find(([k]) => !E.columnas.some(y => y.color === k)) || E.colores[0])[0],
    },
    nombre = el('input', { type: 'text', value: x.nombre, maxLength: 60, placeholder: t('inicio.ejemploNombre') }),
    propio = el('input', {
      type: 'text',
      className: 'emoji',
      maxLength: 8,
      placeholder: t('inicio.emoji'),
      ariaLabel: t('inicio.otroIcono'),
      value: Object.hasOwn(TRAZOS, x.icono) ? '' : x.icono,
    }),
    dibujos = elige(
      t('inicio.icono'),
      DE_COLUMNA.map(k => [k, dibujo(k), k]),
      x.icono,
      k => {
        x.icono = k;
        propio.value = '';
      },
      'iconos',
    );
  propio.oninput = () => {
    x.icono = propio.value.trim();
    for (const b of dibujos.querySelectorAll('button')) b.ariaPressed = 'false';
  };
  dibujos.lastChild.append(propio);
  cuadro(
    c ? t('inicio.personalizarColumna') : t('inicio.nuevaColumna'),
    [campo(t('comun.nombre'), nombre), dibujos, eligeColor(t('inicio.color'), x.color, k => (x.color = k))],
    async () => {
      x.nombre = nombre.value.trim();
      if (!x.nombre) return t('inicio.ponleNombre');
      if (c) await di('columna-ajusta', { id: c.id, ...x });
      else {
        const id = await di('columna-crea', x);
        pendiente = true;
        if (luego) await luego(id);
        else setTimeout(() => vistas.get(id)?.e.scrollIntoView({ inline: 'end', block: 'nearest' }), 250);
      }
      pendiente = true;
    },
    c ? t('comun.guardar') : t('comun.crear'),
  );
}
function cuadroPagina(c) {
  const url = el('input', { type: 'text', placeholder: t('comun.ejemplo'), spellcheck: false }),
    titulo = el('input', { type: 'text', placeholder: t('inicio.elDeLaPagina') });
  cuadro(
    t('inicio.anadirA', { columna: c.nombre }),
    [campo(t('comun.direccion'), url), campo(t('inicio.tituloOpcional'), titulo)],
    async () => {
      const r = await di('pagina-pon', { url: url.value, escrita: true, titulo: titulo.value.trim(), a: c.id });
      if (!r) return t('inicio.noEsDireccion');
      pendiente = true;
    },
    t('comun.anadir'),
  );
}
function cuadroTitulo(p) {
  const titulo = el('input', { type: 'text', value: p.titulo });
  cuadro(
    t('inicio.tituloMostrado'),
    [campo(t('comun.titulo'), titulo), el('p', { className: 'nota', textContent: t('inicio.tituloNota') })],
    async () => {
      await di('pagina-titula', { url: p.url, titulo: titulo.value });
      pendiente = true;
    },
  );
}
const FONDOS = [
  ['violeta', t('inicio.fondo.violeta')],
  ['oceano', t('inicio.fondo.oceano')],
  ['bosque', t('inicio.fondo.bosque')],
  ['atardecer', t('inicio.fondo.atardecer')],
  ['cereza', t('inicio.fondo.cereza')],
  ['grafito', t('inicio.fondo.grafito')],
];
function cuadroVista() {
  const v = E.vista,
    pon = x => {
      Object.assign(v, x);
      di('inicio-vista', x);
      pinta();
      pendiente = true;
    },
    archivo = o => async () => {
      d.close();
      avisa(await di(o));
      trae();
    };
  const d = cuadro(t('inicio.personalizar'), [
    elige(
      t('inicio.densidad'),
      [
        ['compacta', t('inicio.compacta')],
        ['normal', t('inicio.normal')],
        ['amplia', t('inicio.amplia')],
      ],
      v.densidad,
      densidad => pon({ densidad }),
    ),
    elige(
      t('inicio.tamano'),
      [
        ['pequeno', t('inicio.pequeno')],
        ['normal', t('inicio.normal')],
        ['grande', t('inicio.grande')],
      ],
      v.tamano,
      tamano => pon({ tamano }),
    ),
    elige(
      t('inicio.fondoDe'),
      FONDOS.map(([k, t]) => [k, el('i', { data: { fondo: k } }), t]),
      v.fondo,
      fondo => pon({ fondo }),
      'fondos',
    ),
    eligeColor(t('inicio.colorDetalles'), v.acento, acento => pon({ acento }), [['', '–', t('inicio.elDeSerie')]]),
    el(
      'div',
      { className: 'campo' },
      el('span', { textContent: t('inicio.llevarlo') }),
      el(
        'div',
        { className: 'op' },
        el('button', { type: 'button', textContent: t('inicio.guardarArchivo'), onclick: archivo('columnas-saca') }),
        el('button', { type: 'button', textContent: t('inicio.traerArchivo'), onclick: archivo('columnas-trae') }),
      ),
    ),
  ]);
}
