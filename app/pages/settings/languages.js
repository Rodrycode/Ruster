// Traducir y los subtítulos: qué se ha elegido, qué se ha bajado y borrarlo.
seccion('idiomas', 'Idiomas', () => {
  const megas = n => (n / 1e6).toLocaleString('es', { maximumFractionDigits: 1 }) + ' MB',
    e = el('div'),
    pinta = async () => {
      const x = await di('idiomas');
      if (!x.posible)
        return e.replaceChildren(
          el(
            'section',
            {},
            fila(
              txt(
                'Traducir páginas y subtítulos automáticos',
                'En Windows 7 y 8 no se puede: su motor es demasiado antiguo',
              ),
            ),
          ),
        );
      const quien = (t, l) =>
        l.map(o =>
          fila(
            txt(o.nombre, o.que === 'siempre' ? 'Se traduce siempre' : 'No se ofrece traducir', 1),
            quita('Quitar', async () => {
              await di('idioma-elige', { t, k: o.k });
              pinta();
            }),
          ),
        );
      const elegidos = [...quien('idiomas', x.idiomas), ...quien('webs', x.webs)];
      e.replaceChildren(
        el(
          'section',
          {},
          fila(
            txt(
              'Ofrecer traducir',
              'Con un botón en la barra, si la página está en otro idioma. Se traduce en tu equipo',
              1,
            ),
            el('input', {
              type: 'checkbox',
              className: 'i',
              checked: x.ofrece,
              ariaLabel: 'Ofrecer traducir',
              onchange: v => aj('ofreceTraducir', v.target.checked),
            }),
          ),
          ...elegidos,
        ),
        el(
          'section',
          {},
          fila(
            txt('Bajado en este equipo', x.piezas.length ? '' : 'Nada. Cada idioma se baja la primera vez que lo usas'),
          ),
          ...x.piezas.map(p =>
            fila(
              txt(p.nombre, megas(p.tam), 1),
              bot('Borrar', async () => {
                await di('idioma-borra', p.k);
                pinta();
              }),
            ),
          ),
        ),
      );
    };
  pinta();
  return e;
});
