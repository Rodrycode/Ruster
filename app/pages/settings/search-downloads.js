// El buscador y dónde se guarda lo que se baja.
/// Los que se usan con un atajo. El mismo formulario añade y cambia.
const propios = d => {
  const campo = (placeholder, ariaLabel, style) =>
      el('input', { type: 'text', placeholder, ariaLabel, style, spellcheck: false }),
    nombre = campo('Nombre', 'Nombre del buscador', 'width:150px'),
    atajo = campo('Atajo', 'Atajo', 'width:80px'),
    url = campo(
      'https://ejemplo.com/buscar?q=%s',
      'Dirección, con %s donde va lo que se busca',
      'flex:1;min-width:220px',
    ),
    guarda = el('button', { className: 'b', textContent: 'Añadir' }),
    deja = el('button', {
      type: 'button',
      className: 'b',
      textContent: 'Cancelar',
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
    titulo.textContent = b ? `Cambiar ${b.nombre}` : 'Añadir un buscador';
    guarda.textContent = b ? 'Guardar' : 'Añadir';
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
        quita('Cambiar', () => pon(b)),
        quita('Quitar', async () => {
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
          textContent:
            'En la dirección, pon %s donde va lo que se busca. Para usarlo, escribe su atajo, un espacio y lo que quieras',
        }),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:8px' }, nombre, atajo, url, guarda, deja),
      ),
    ),
  );
};
seccion('busqueda', 'Búsqueda y descargas', d => {
  const sel = el(
    'select',
    { onchange: e => aj('buscador', e.target.value) },
    d.buscadores.map(b => el('option', { textContent: b, selected: b === d.buscador })),
  );
  return [
    el('section', {}, fila(txt('Buscador'), sel)),
    el('h2', { textContent: 'Buscadores con atajo' }),
    propios(d),
    el('h2', { textContent: 'Descargas' }),
    el(
      'section',
      {},
      fila(
        txt('Carpeta de descargas', d.carpeta),
        bot('Cambiar…', async () => {
          await di('carpeta');
          ver();
        }),
      ),
      ...[
        ['tor', 'con Tor', d.carpetaTor],
        ['incognito', 'de incógnito', d.carpetaIncognito],
      ].map(([k, q, v]) => {
        const c = el('input', {
            type: 'text',
            value: v,
            placeholder: 'La misma de arriba',
            ariaLabel: 'Carpeta de descargas ' + q,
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
            txt('Carpeta de descargas ' + q, 'Aparte de las demás. Vale una oculta, y si no existe se crea', 1),
            el(
              'div',
              { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:8px' },
              c,
              el('button', {
                type: 'button',
                className: 'b',
                textContent: 'Elegir…',
                onclick: async () => {
                  const x = await di('carpeta-suya-elige', k);
                  if (x) {
                    c.value = x;
                    g();
                  }
                },
              }),
              el('button', { className: 'b', textContent: 'Guardar' }),
            ),
          ),
        );
      }),
      d.gestores.length > 1 &&
        fila(
          txt('Abrir la carpeta con'),
          el('select', { onchange: e => aj('gestor', e.target.value) }, [
            el('option', { value: '', textContent: 'El del sistema' }),
            ...d.gestores.map(g => el('option', { value: g.id, textContent: g.nombre, selected: g.id === d.gestor })),
          ]),
        ),
      int(d, 'preguntar', 'Preguntar dónde guardar cada archivo'),
    ),
  ];
});
