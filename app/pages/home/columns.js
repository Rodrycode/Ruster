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
  const t = await di('deshacer');
  await trae();
  avisa(t ? 'Deshecho: ' + t : 'No hay nada que deshacer');
}
const abre = (url, donde) => di('pagina-abre', { url, donde });

function pinta() {
  const { tema, densidad, tamano, acento, fondo } = E.vista,
    raiz = document.documentElement;
  ponTema(tema);
  raiz.dataset.densidad = densidad;
  raiz.dataset.tamano = tamano;
  raiz.dataset.fondo = fondo;
  acento ? raiz.style.setProperty('--ac', acento) : raiz.style.removeProperty('--ac');
  $('deshacer').hidden = !E.deshacer;
  $('deshacer').title = 'Deshacer: ' + E.deshacer;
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
    mas = boton('puntos', 'Opciones de la columna', () => menuDe(mas, opcionesColumna(v.c))),
    cab = el('div', { className: 'cab', draggable: true }, ic, nom, num, mas),
    lista = el('div', { className: 'lista', role: 'list' }),
    tira = el('div', {
      className: 'tira',
      role: 'separator',
      tabIndex: 0,
      title: 'Arrastra para cambiar el ancho',
    }),
    pie = el(
      'button',
      { type: 'button', className: 'otra', onclick: () => cuadroPagina(v.c) },
      dibujo('mas'),
      'Añadir una página',
    ),
    e = el('section', { className: 'col', data: { id } }, el('div', { className: 'caja' }, cab, lista, pie), tira),
    v = { e, lista, c: null, n: TANDA, clave: '' };
  nom.setAttribute('aria-level', 2);
  tira.setAttribute('aria-orientation', 'vertical');
  tira.setAttribute('aria-label', 'Ancho de la columna');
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
    num.textContent = c.total.toLocaleString('es');
    ic.replaceChildren(icoColumna(c.icono));
    ic.title = (c.contraida ? 'Expandir ' : 'Contraer ') + c.nombre;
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
  historial: 'Aquí saldrán las webs que visites',
  frecuentes: 'Aquí saldrán las webs que más visites',
  marcadores: 'Pulsa la estrella de la barra, o arrastra aquí una página',
  propia: 'Arrastra aquí una página, o guárdala con la estrella',
};
function fila(p, v) {
  const a = el(
      'a',
      { href: p.url, title: `${p.titulo}\n${p.url}`, draggable: true },
      icono(p),
      el('span', { className: 't', textContent: p.titulo }),
      p.fija && el('span', { className: 'fi', title: 'Fijada' }, dibujo('chincheta')),
      el('small', { textContent: dominio(p.url) }),
    ),
    mas = boton('puntos', 'Opciones de la página', () => menuDe(mas, opcionesPagina(p, v.c))),
    e = el('div', { className: 'fila', role: 'listitem', data: { url: p.url } }, a, mas);
  alPulsar(a, p.url);
  e.oncontextmenu = m => {
    m.preventDefault();
    menu(m.clientX, m.clientY, opcionesPagina(p, v.c));
  };
  arrastraPagina(a, p, v);
  return e;
}
/// Los clics los lleva Ruster, y no el enlace: así las webs de Acceso privado se abren en su ventana.
function alPulsar(a, url) {
  a.onclick = m => {
    m.preventDefault();
    abre(url, m.shiftKey ? 'ventana' : m.ctrlKey || m.metaKey ? 'pestana' : 'aqui');
  };
  a.onauxclick = m => {
    if (m.button !== 1) return;
    m.preventDefault();
    abre(url, 'pestana');
  };
}

/// `c` es la columna en la que está, o nada si sale del buscador.
function opcionesPagina(p, c) {
  const { url } = p,
    otras = propias().filter(x => x !== c),
    pon = (x, de) =>
      haz('pagina-pon', { url, titulo: p.titulo, a: x.id, de }, de ? `Movida a ${x.nombre}` : `Añadida a ${x.nombre}`),
    nueva = de => ({ t: 'Nueva columna…', f: () => cuadroColumna(null, id => pon({ id, nombre: 'la columna' }, de)) });
  return [
    { t: 'Abrir', f: () => abre(url) },
    { t: 'Abrir en una pestaña nueva', f: () => abre(url, 'pestana') },
    { t: 'Abrir en una ventana nueva', f: () => abre(url, 'ventana') },
    { t: 'Copiar dirección', f: () => di('pagina-copia', url).then(() => avisa('Dirección copiada')) },
    '-',
    { t: 'Editar título mostrado…', f: () => cuadroTitulo(p) },
    c && {
      t: p.fija ? 'Dejar de fijar' : 'Fijar arriba',
      f: () => haz('pagina-fija', { url, c: c.id, si: !p.fija }),
    },
    '-',
    c &&
      !c.auto && {
        t: 'Mover a otra columna',
        sub: () => [...otras.map(x => ({ t: x.nombre, f: () => pon(x, c.id) })), '-', nueva(c.id)],
      },
    {
      t: c ? 'Añadir a otra columna' : 'Columnas donde está',
      // Las que ya la tienen salen marcadas, y pulsarlas la quita.
      sub: () => [
        ...otras.map(x => ({
          t: x.nombre,
          si: esta(x, url),
          f: () => (esta(x, url) ? haz('pagina-quita', { url, c: x.id }, `Quitada de ${x.nombre}`) : pon(x, undefined)),
        })),
        '-',
        nueva(),
      ],
    },
    c && '-',
    c && {
      t: c.auto ? 'Ocultar en esta columna' : 'Eliminar de esta columna',
      mal: !c.auto,
      f: () => haz('pagina-quita', { url, c: c.id }, `${c.auto ? 'Oculta en' : 'Eliminada de'} ${c.nombre}`),
    },
  ].filter(Boolean);
}
/// En cualquier hueco: crear una columna, o cambiar el aspecto.
const opcionesFondo = () => [
  { t: 'Añadir columna…', f: () => cuadroColumna() },
  '-',
  { t: 'Personalizar el inicio…', f: cuadroVista },
  { t: 'Igualar el ancho de las columnas', no: !E.columnas.some(c => c.ancho), f: () => haz('columnas-iguala') },
  { t: 'Deshacer', no: !E.deshacer, f: deshaz },
];
addEventListener('contextmenu', m => {
  // Los campos conservan su menú, y las páginas y las cabeceras ya han abierto el suyo.
  if (m.defaultPrevented || document.body.classList.contains('privada') || m.target.closest('input,.menu,dialog,#res'))
    return;
  m.preventDefault();
  const c = vistas.get(m.target.closest('.caja')?.parentNode.dataset.id)?.c;
  menu(m.clientX, m.clientY, [
    ...(c && !c.auto ? [{ t: `Añadir una página a ${c.nombre}…`, f: () => cuadroPagina(c) }] : []),
    ...opcionesFondo(),
  ]);
});
const ORDEN = [
  ['manual', 'A mi manera'],
  ['nombre', 'Alfabético'],
  ['fecha', 'Por fecha, las últimas antes'],
];
function opcionesColumna(c) {
  const i = E.columnas.indexOf(c),
    ajusta = x => haz('columna-ajusta', { id: c.id, ...x }),
    mueve = antes => haz('columna-mueve', { id: c.id, antes });
  return [
    {
      nodo: muestras('Color', c.color, color => {
        cierraMenu();
        ajusta({ color });
      }),
    },
    '-',
    { t: 'Nombre, icono y color…', f: () => cuadroColumna(c) },
    !c.auto && { t: 'Añadir una página…', f: () => cuadroPagina(c) },
    !c.auto && {
      t: 'Ordenar',
      sub: () => ORDEN.map(([k, t]) => ({ t, si: c.orden === k, f: () => ajusta({ orden: k }) })),
    },
    c.tipo === 'historial' && { t: 'Ver el historial entero', f: () => abre('ruster://historial/') },
    c.tipo === 'marcadores' && { t: 'Importar y gestionar…', f: () => abre('ruster://favoritos/') },
    c.auto && {
      t: `Mostrar las ocultas (${c.ocultas})`,
      no: !c.ocultas,
      f: () => haz('columna-ocultas', c.id, 'Vuelven a verse'),
    },
    '-',
    { t: 'Añadir columna…', f: () => cuadroColumna() },
    { t: c.contraida ? 'Expandir' : 'Contraer', f: () => ajusta({ contraida: !c.contraida }) },
    { t: 'Ancho de serie', no: !c.ancho, f: () => ajusta({ ancho: 0 }) },
    { t: 'Mover a la izquierda', no: !i, f: () => mueve(E.columnas[i - 1].id) },
    {
      t: 'Mover a la derecha',
      no: i === E.columnas.length - 1,
      f: () => mueve(E.columnas[i + 2]?.id ?? null),
    },
    !c.auto && '-',
    !c.auto && {
      t: 'Vaciar',
      mal: true,
      no: !c.total,
      f: () => haz('columna-vacia', c.id, `${c.nombre}: vacía`),
    },
    c.tipo === 'propia' && {
      t: 'Eliminar columna',
      mal: true,
      f: () => haz('columna-elimina', c.id, `Columna eliminada: ${c.nombre}`),
    },
  ].filter(Boolean);
}

function cuadroColumna(c, luego) {
  const x = {
      nombre: c?.nombre || '',
      icono: c?.icono || 'carpeta',
      color: c ? c.color : (E.colores.find(([k]) => !E.columnas.some(y => y.color === k)) || E.colores[0])[0],
    },
    nombre = el('input', { type: 'text', value: x.nombre, maxLength: 60, placeholder: 'Trabajo, Compras…' }),
    propio = el('input', {
      type: 'text',
      className: 'emoji',
      maxLength: 8,
      placeholder: 'Emoji',
      ariaLabel: 'Otro icono: un emoji o una letra',
      value: Object.hasOwn(TRAZOS, x.icono) ? '' : x.icono,
    }),
    dibujos = elige(
      'Icono',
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
    c ? 'Personalizar columna' : 'Nueva columna',
    [campo('Nombre', nombre), dibujos, eligeColor('Color', x.color, k => (x.color = k))],
    async () => {
      x.nombre = nombre.value.trim();
      if (!x.nombre) return 'Ponle un nombre';
      if (c) await di('columna-ajusta', { id: c.id, ...x });
      else {
        const id = await di('columna-crea', x);
        pendiente = true;
        if (luego) await luego(id);
        else setTimeout(() => vistas.get(id)?.e.scrollIntoView({ inline: 'end', block: 'nearest' }), 250);
      }
      pendiente = true;
    },
    c ? 'Guardar' : 'Crear',
  );
}
function cuadroPagina(c) {
  const url = el('input', { type: 'text', placeholder: 'ejemplo.com', spellcheck: false }),
    titulo = el('input', { type: 'text', placeholder: 'El de la página' });
  cuadro(
    `Añadir a ${c.nombre}`,
    [campo('Dirección', url), campo('Título (opcional)', titulo)],
    async () => {
      const r = await di('pagina-pon', { url: url.value, escrita: true, titulo: titulo.value.trim(), a: c.id });
      if (!r) return 'Eso no es una dirección web';
      pendiente = true;
    },
    'Añadir',
  );
}
function cuadroTitulo(p) {
  const t = el('input', { type: 'text', value: p.titulo });
  cuadro(
    'Título mostrado',
    [
      campo('Título', t),
      el('p', { className: 'nota', textContent: 'Se verá así en todas las columnas. Vacío, vuelve el de la página.' }),
    ],
    async () => {
      await di('pagina-titula', { url: p.url, titulo: t.value });
      pendiente = true;
    },
  );
}
const FONDOS = [
  ['violeta', 'Violeta'],
  ['oceano', 'Océano'],
  ['bosque', 'Bosque'],
  ['atardecer', 'Atardecer'],
  ['cereza', 'Cereza'],
  ['grafito', 'Grafito'],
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
  const d = cuadro('Personalizar el inicio', [
    elige(
      'Tema',
      [
        ['sistema', 'El del sistema'],
        ['claro', 'Claro'],
        ['oscuro', 'Oscuro'],
      ],
      v.tema,
      tema => pon({ tema }),
    ),
    elige(
      'Densidad',
      [
        ['compacta', 'Compacta'],
        ['normal', 'Normal'],
        ['amplia', 'Amplia'],
      ],
      v.densidad,
      densidad => pon({ densidad }),
    ),
    elige(
      'Tamaño',
      [
        ['pequeno', 'Pequeño'],
        ['normal', 'Normal'],
        ['grande', 'Grande'],
      ],
      v.tamano,
      tamano => pon({ tamano }),
    ),
    elige(
      'Fondo',
      FONDOS.map(([k, t]) => [k, el('i', { data: { fondo: k } }), t]),
      v.fondo,
      fondo => pon({ fondo }),
      'fondos',
    ),
    eligeColor('Color de los detalles', v.acento, acento => pon({ acento }), [['', '–', 'El de serie']]),
    el(
      'div',
      { className: 'campo' },
      el('span', { textContent: 'Llevarlo a otro equipo' }),
      el(
        'div',
        { className: 'op' },
        el('button', { type: 'button', textContent: 'Guardar en un archivo…', onclick: archivo('columnas-saca') }),
        el('button', { type: 'button', textContent: 'Traer de un archivo…', onclick: archivo('columnas-trae') }),
      ),
    ),
  ]);
}
