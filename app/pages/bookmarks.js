// ruster://favoritos/
pagina(async () => {
  const l = await di('favoritos'),
    pon = async () => {
      await di('favoritos-pon', l);
      ver();
    };
  return [
    el(
      'div',
      { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px' },
      bot('Importar de otro navegador…', async () => {
        avisa(await di('favoritos-trae'));
        ver();
      }),
      bot('Guardar en un archivo…', async () => avisa(await di('favoritos-saca'))),
    ),
    l.length
      ? el(
          'section',
          {},
          l.map((f, i) => {
            const r = fila(
              ico(f),
              web(f),
              quita('Subir', () => {
                if (i) {
                  l.splice(i, 1);
                  l.splice(i - 1, 0, f);
                  pon();
                }
              }),
              quita('Editar', () => {
                const t = el('input', { type: 'text', value: f.titulo, style: 'flex:1;min-width:120px' }),
                  u = el('input', { type: 'text', value: f.url, style: 'flex:2;min-width:160px' });
                r.replaceChildren(
                  t,
                  u,
                  bot('Guardar', () => {
                    f.titulo = t.value;
                    f.url = u.value;
                    pon();
                  }),
                );
              }),
              quita('Quitar', () => {
                l.splice(i, 1);
                pon();
              }),
            );
            return r;
          }),
        )
      : nada('Pulsa la estrella de la barra y marca Marcadores para tener aquí una web'),
  ];
});
