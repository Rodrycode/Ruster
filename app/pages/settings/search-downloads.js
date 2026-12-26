// El buscador y dónde se guarda lo que se baja.
seccion('busqueda', 'Búsqueda y descargas', d => {
  const sel = el(
    'select',
    { onchange: e => aj('buscador', e.target.value) },
    d.buscadores.map(b => el('option', { textContent: b, selected: b === d.buscador })),
  );
  return el(
    'section',
    {},
    fila(txt('Buscador'), sel),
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
  );
});
