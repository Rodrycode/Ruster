// Borrar lo guardado, ahora o al cerrar, y lo que cada web tiene permitido.
/// Lo que se borra solo al salir, y qué webs se libran.
const alSalir = d => {
  const s = { ...d.alSalir },
    menos = el('div', { className: 'sigue' }),
    casilla = (k, que, n) =>
      fila(
        txt(que, n, 1),
        el('input', {
          type: 'checkbox',
          className: 'i',
          checked: s[k],
          ariaLabel: t('privacidad.alCerrarBorrar', { que }),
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
    const web = el('input', {
      type: 'text',
      placeholder: t('comun.ejemplo'),
      ariaLabel: t('privacidad.webConservada'),
    });
    menos.replaceChildren(
      el(
        'form',
        {
          className: 'f',
          onsubmit: async e => {
            e.preventDefault();
            const n = await di('conserva', { web: web.value, si: true });
            if (!n) return avisa(t('privacidad.escribeWeb'));
            pinta([...new Set([...l, n])].sort());
          },
        },
        txt(t('privacidad.menosEn'), t('privacidad.menosEnNota'), 1),
        web,
        el('button', { className: 'b', textContent: t('comun.anadir') }),
      ),
      ...l.map(n =>
        fila(
          txt(n),
          quita(t('comun.quitar'), async () => {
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
    casilla('historial', t('privacidad.historial'), t('privacidad.historialNota')),
    casilla('cookies', t('privacidad.cookiesYDatos'), t('privacidad.cookiesYDatosNota')),
    casilla('cache', t('privacidad.temporales')),
    menos,
  );
};
/// Todas las que han dejado cookies. Pueden ser cientos: salen unas pocas y se busca.
const datosDeWebs = () => {
  const DE_UNA_VEZ = 10,
    busca = el('input', {
      type: 'search',
      placeholder: t('privacidad.buscarWeb'),
      ariaLabel: t('privacidad.buscarEntre'),
    }),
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
        quita(t('comun.borrar'), async () => {
          await di('web-borra', x);
          await trae();
        });
    lista.replaceChildren(
      ...l.slice(0, cuantas).map(x => fila(txt(x.web, t('privacidad.cookies', { n: x.cookies })), borra(x.web))),
      ...(l.length > cuantas
        ? [
            fila(
              bot(t('comun.verMas', { n: l.length - cuantas }), () => {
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
              ? fila(txt(q, t('privacidad.sinCookies'), 1), borra(q))
              : fila(txt(q ? t('privacidad.ningunaAsi') : t('privacidad.ninguna'))),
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
    fila(txt(t('privacidad.datosGuardados'), t('privacidad.datosGuardadosNota'), 1), busca),
    lista,
  );
};
const tercero = d => {
  const como = el('small', { className: 'largo' }),
    pinta = si =>
      (como.textContent =
        t('privacidad.tercerosNota') +
        (si === d.terceros.activo ? '' : si ? ' ' + t('privacidad.tercerosSi') : ' ' + t('privacidad.tercerosNo')));
  pinta(d.bloqueaTerceros);
  return fila(
    el('div', {}, el('p', { textContent: t('privacidad.terceros') }), como),
    el('input', {
      type: 'checkbox',
      className: 'i',
      checked: d.bloqueaTerceros,
      ariaLabel: t('privacidad.terceros'),
      onchange: e => {
        aj('bloqueaTerceros', e.target.checked);
        pinta(e.target.checked);
      },
    }),
  );
};
seccion('privacidad', t('privacidad.titulo'), d => {
  const c = { historial: 1, cookies: 0, cache: 1, permisos: 0 },
    marca = (k, que) =>
      el(
        'label',
        { style: 'margin-right:16px;display:inline-block' },
        el('input', { type: 'checkbox', checked: !!c[k], onchange: e => (c[k] = e.target.checked) }),
        ' ' + que,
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
          el('p', { textContent: t('privacidad.borrarDatos') }),
          el(
            'div',
            { style: 'margin-top:8px' },
            marca('historial', t('privacidad.historial')),
            marca('cookies', t('privacidad.cookiesSesiones')),
            marca('cache', t('privacidad.temporales')),
            marca('permisos', t('privacidad.permisos')),
          ),
        ),
        bot(t('comun.borrar'), () => di('borrar', c).then(ver)),
      ),
    ),
    el('h2', { textContent: t('privacidad.alCerrar') }),
    alSalir(d),
    el('h2', { textContent: t('privacidad.datosWebs') }),
    datosDeWebs(),
    d.terceros.posible && el('section', {}, tercero(d)),
    per.length > 0 && [
      el('h2', { textContent: t('privacidad.permisosWebs') }),
      el(
        'section',
        {},
        per.map(([k, v]) => {
          const [o, p] = k.split('|');
          return fila(
            txt(
              o.replace(/^https?:\/\//, ''),
              t(v ? 'privacidad.puede' : 'privacidad.noPuede', { que: d.nombres[p] || p }),
            ),
            quita(t('comun.quitar'), async () => {
              await di('permiso-quita', k);
              ver();
            }),
          );
        }),
      ),
    ],
    d.aparatos.length > 0 && [
      el('h2', { textContent: t('ajustes.aparatos') }),
      el(
        'section',
        {},
        d.aparatos.map(x =>
          fila(
            txt(x.o.replace(/^https?:\/\//, ''), t(`ajustes.aparato.${x.tipo}`, { nombre: x.nombre })),
            quita(t('comun.quitar'), async () => {
              await di('aparato-quita', x);
              ver();
            }),
          ),
        ),
      ),
    ],
  ];
});
