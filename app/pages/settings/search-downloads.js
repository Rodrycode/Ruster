// El buscador y dónde se guarda lo que se baja.
/// Los que se usan con un atajo. El mismo formulario añade y cambia.
const propios = d => {
  const campo = (placeholder, ariaLabel, style) =>
      el('input', { type: 'text', placeholder, ariaLabel, style, spellcheck: false }),
    nombre = campo(t('comun.nombre'), t('busqueda.nombreBuscador'), 'width:150px'),
    atajo = campo(t('busqueda.atajo'), t('busqueda.atajo'), 'width:80px'),
    url = campo(t('busqueda.ejemplo'), t('busqueda.direccion'), 'flex:1;min-width:220px'),
    guarda = el('button', { className: 'b', textContent: t('comun.anadir') }),
    deja = el('button', {
      type: 'button',
      className: 'b',
      textContent: t('comun.cancelar'),
      hidden: true,
      onclick: () => pon(),
    }),
    titulo = el('p');
  let antes = '';
  const pon = b => {
    antes = b?.nombre || '';
    nombre.value = antes;
    atajo.value = b?.atajo || '';
    url.value = b?.url || '';
    titulo.textContent = b ? t('busqueda.cambiarEse', { nombre: b.nombre }) : t('busqueda.anadirUno');
    guarda.textContent = b ? t('comun.guardar') : t('comun.anadir');
    deja.hidden = !b;
    if (b) nombre.focus();
  };
  pon();
  return el(
    'section',
    {},
    d.propios.map(b =>
      fila(
        txt(b.nombre, `${b.atajo} · ${b.url.replace(/^https?:\/\/(www\.)?/, '')}`),
        quita(t('comun.cambiar'), () => pon(b)),
        quita(t('comun.quitar'), async () => {
          await di('buscador-quita', b.nombre);
          ver();
        }),
      ),
    ),
    fila(
      el(
        'form',
        {
          style: 'width:100%',
          onsubmit: async e => {
            e.preventDefault();
            const mal = await di('buscador-pon', { antes, nombre: nombre.value, atajo: atajo.value, url: url.value });
            if (mal) return avisa(mal);
            ver();
          },
        },
        titulo,
        el('small', {
          className: 'largo',
          textContent: t('busqueda.nota'),
        }),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:8px' }, nombre, atajo, url, guarda, deja),
      ),
    ),
  );
};
seccion('busqueda', t('busqueda.titulo'), d => {
  const sel = el(
    'select',
    { onchange: e => aj('buscador', e.target.value) },
    d.buscadores.map(b => el('option', { textContent: b, selected: b === d.buscador })),
  );
  return [
    el('section', {}, fila(txt(t('busqueda.buscador')), sel)),
    el('h2', { textContent: t('busqueda.conAtajo') }),
    propios(d),
    el('h2', { textContent: t('paginas.descargas') }),
    el(
      'section',
      {},
      fila(
        txt(t('busqueda.carpeta'), d.carpeta),
        bot(t('busqueda.cambiarMas'), async () => {
          await di('carpeta');
          ver();
        }),
      ),
      ...[
        ['tor', t('busqueda.carpetaTor'), d.carpetaTor],
        ['incognito', t('busqueda.carpetaIncognito'), d.carpetaIncognito],
      ].map(([k, q, v]) => {
        const c = el('input', {
            type: 'text',
            value: v,
            placeholder: t('busqueda.laMisma'),
            ariaLabel: q,
            spellcheck: false,
            style: 'flex:1;min-width:170px',
          }),
          g = async () => {
            const r = await di('carpeta-suya', { k, c: c.value });
            avisa(r.mal || r.bien);
            if (r.bien) ver();
          };
        return fila(
          el(
            'form',
            {
              style: 'width:100%',
              onsubmit: e => {
                e.preventDefault();
                g();
              },
            },
            txt(q, t('busqueda.carpetaNota'), 1),
            el(
              'div',
              { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:8px' },
              c,
              el('button', {
                type: 'button',
                className: 'b',
                textContent: t('comun.elegir'),
                onclick: async () => {
                  const x = await di('carpeta-suya-elige', k);
                  if (x) {
                    c.value = x;
                    g();
                  }
                },
              }),
              el('button', { className: 'b', textContent: t('comun.guardar') }),
            ),
          ),
        );
      }),
      d.gestores.length > 1 &&
        fila(
          txt(t('busqueda.abrirCon')),
          el('select', { onchange: e => aj('gestor', e.target.value) }, [
            el('option', { value: '', textContent: t('busqueda.delSistema') }),
            ...d.gestores.map(g => el('option', { value: g.id, textContent: g.nombre, selected: g.id === d.gestor })),
          ]),
        ),
      int(d, 'preguntar', t('busqueda.preguntar')),
    ),
  ];
});
