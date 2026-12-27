// Borrar lo guardado, ahora o al cerrar, y lo que cada web tiene permitido.
/// Lo que se borra solo al salir, y qué webs se libran.
const alSalir = d => {
  const s = { ...d.alSalir },
    menos = el('div', { className: 'sigue' }),
    casilla = (k, t, n) =>
      fila(
        txt(t, n, 1),
        el('input', {
          type: 'checkbox',
          className: 'i',
          checked: s[k],
          ariaLabel: 'Al cerrar, borrar: ' + t,
          onchange: async e => {
            s[k] = e.target.checked;
            await di('al-salir', { k, v: s[k] });
            pinta(d.conservan);
          },
        }),
      );
  function pinta(l) {
    d.conservan = l;
    if (!s.cookies) return menos.replaceChildren();
    const web = el('input', { type: 'text', placeholder: 'ejemplo.com', ariaLabel: 'Web que se conserva' });
    menos.replaceChildren(
      el(
        'form',
        {
          className: 'f',
          onsubmit: async e => {
            e.preventDefault();
            const n = await di('conserva', { web: web.value, si: true });
            if (!n) return avisa('Escribe la dirección de una web');
            pinta([...new Set([...l, n])].sort());
          },
        },
        txt('Menos en estas webs', 'Conservan la sesión, con todas sus direcciones', 1),
        web,
        el('button', { className: 'b', textContent: 'Añadir' }),
      ),
      ...l.map(n =>
        fila(
          txt(n),
          quita('Quitar', async () => {
            await di('conserva', { web: n, si: false });
            pinta(l.filter(x => x !== n));
          }),
        ),
      ),
    );
  }
  pinta(d.conservan);
  return el(
    'section',
    {},
    casilla(
      'historial',
      'Historial',
      'También la lista de descargas y, si no sigues donde lo dejaste, las pestañas abiertas',
    ),
    casilla('cookies', 'Cookies y datos de las webs', 'Cierra tus sesiones. Al reiniciar para actualizar no se borra'),
    casilla('cache', 'Archivos temporales'),
    menos,
  );
};
/// Todas las que han dejado cookies. Pueden ser cientos: salen unas pocas y se busca.
const datosDeWebs = () => {
  const DE_UNA_VEZ = 10,
    busca = el('input', { type: 'search', placeholder: 'Buscar una web', ariaLabel: 'Buscar entre las webs' }),
    lista = el('div', { className: 'sigue' });
  let webs = [],
    cuantas = DE_UNA_VEZ;
  const pinta = () => {
    const q = busca.value
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, ''),
      l = webs.filter(x => x.web.includes(q) || q.endsWith('.' + x.web)),
      borra = x =>
        quita('Borrar', async () => {
          await di('web-borra', x);
          await trae();
        });
    lista.replaceChildren(
      ...l
        .slice(0, cuantas)
        .map(x => fila(txt(x.web, x.cookies === 1 ? '1 cookie' : `${x.cookies} cookies`), borra(x.web))),
      ...(l.length > cuantas
        ? [
            fila(
              bot(`Ver más (quedan ${l.length - cuantas})`, () => {
                cuantas += 50;
                pinta();
              }),
            ),
          ]
        : []),
      // Una web puede guardar cosas sin dejar cookies: esas no salen, pero se pueden borrar por su nombre.
      ...(!l.length
        ? [
            /^[^\s.]+(\.[^\s.]+)+$/.test(q)
              ? fila(txt(q, 'No tiene cookies, pero puede haber guardado otros datos', 1), borra(q))
              : fila(txt(q ? 'Ninguna con ese nombre' : 'Ninguna web ha dejado cookies')),
          ]
        : []),
    );
  };
  const trae = async () => {
    webs = await di('webs-datos');
    pinta();
  };
  busca.oninput = () => {
    cuantas = DE_UNA_VEZ;
    pinta();
  };
  trae();
  return el(
    'section',
    {},
    fila(txt('Cookies y datos guardados', 'Borrar los de una web cierra tu sesión solo en ella', 1), busca),
    lista,
  );
};
const tercero = d => {
  const como = el('small', { className: 'largo' }),
    pinta = si =>
      (como.textContent =
        'Las que deja una web metida dentro de otra, y que sirven para seguirte. Algún inicio de sesión, comentario o vídeo incrustado puede fallar. Vale para todas las webs.' +
        (si === d.terceros.activo
          ? ''
          : si
            ? ' Se bloquearán cuando vuelvas a abrir Ruster.'
            : ' Dejarán de bloquearse cuando vuelvas a abrir Ruster.'));
  pinta(d.bloqueaTerceros);
  return fila(
    el('div', {}, el('p', { textContent: 'Bloquear las cookies de terceros' }), como),
    el('input', {
      type: 'checkbox',
      className: 'i',
      checked: d.bloqueaTerceros,
      ariaLabel: 'Bloquear las cookies de terceros',
      onchange: e => {
        aj('bloqueaTerceros', e.target.checked);
        pinta(e.target.checked);
      },
    }),
  );
};
seccion('privacidad', 'Privacidad', d => {
  const c = { historial: 1, cookies: 0, cache: 1, permisos: 0 },
    marca = (k, t) =>
      el(
        'label',
        { style: 'margin-right:16px;display:inline-block' },
        el('input', { type: 'checkbox', checked: !!c[k], onchange: e => (c[k] = e.target.checked) }),
        ' ' + t,
      );
  const per = Object.entries(d.permisos);
  return [
    el(
      'section',
      {},
      fila(
        el(
          'div',
          {},
          el('p', { textContent: 'Borrar datos de navegación' }),
          el(
            'div',
            { style: 'margin-top:8px' },
            marca('historial', 'Historial'),
            marca('cookies', 'Cookies (cierra tus sesiones)'),
            marca('cache', 'Archivos temporales'),
            marca('permisos', 'Permisos'),
          ),
        ),
        bot('Borrar', () => di('borrar', c).then(ver)),
      ),
    ),
    el('h2', { textContent: 'Al cerrar Ruster' }),
    alSalir(d),
    el('h2', { textContent: 'Datos de las webs' }),
    datosDeWebs(),
    d.terceros.posible && el('section', {}, tercero(d)),
    per.length > 0 && [
      el('h2', { textContent: 'Permisos de las webs' }),
      el(
        'section',
        {},
        per.map(([k, v]) => {
          const [o, p] = k.split('|');
          return fila(
            txt(o.replace(/^https?:\/\//, ''), (v ? 'Puede ' : 'No puede ') + (d.nombres[p] || p)),
            quita('Quitar', async () => {
              await di('permiso-quita', k);
              ver();
            }),
          );
        }),
      ),
    ],
    d.aparatos.length > 0 && [
      el('h2', { textContent: 'Aparatos que usan las webs' }),
      el(
        'section',
        {},
        d.aparatos.map(x =>
          fila(
            txt(
              x.o.replace(/^https?:\/\//, ''),
              `Puede usar «${x.nombre}» (${{ usb: 'USB', hid: 'HID', serial: 'puerto serie' }[x.tipo]})`,
            ),
            quita('Quitar', async () => {
              await di('aparato-quita', x);
              ver();
            }),
          ),
        ),
      ),
    ],
  ];
});
