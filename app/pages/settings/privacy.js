// Borrar lo guardado y lo que cada web tiene permitido.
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
  ];
});
