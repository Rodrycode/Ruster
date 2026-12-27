// El tema, dónde van las pestañas y el icono de Ruster.
seccion('aspecto', t('aspecto.titulo'), d => {
  return (() => {
    const caja = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:10px' }),
      pinta = async () => {
        const { cual, lista } = await di('iconos');
        caja.replaceChildren(
          ...lista.map(i => {
            const b = el(
              'button',
              {
                title: i.nombre,
                ariaLabel: i.nombre,
                ariaPressed: String(i.id === cual),
                style: `width:76px;height:76px;padding:7px;border-radius:16px;cursor:pointer;background:none;border:3px solid ${i.id === cual ? '#1a73e8' : 'transparent'}`,
                onclick: async () => {
                  await di('icono', i.id);
                  pinta();
                },
              },
              el('img', { src: i.foto, alt: '', style: 'width:100%;height:100%;display:block' }),
            );
            return b;
          }),
        );
      };
    pinta();
    return el(
      'section',
      {},
      fila(
        txt(t('aspecto.tema'), t('aspecto.temaNota'), 1),
        el(
          'select',
          { ariaLabel: t('aspecto.tema'), onchange: e => aj('tema', e.target.value) },
          [
            ['sistema', t('aspecto.automatico')],
            ['claro', t('aspecto.claro')],
            ['oscuro', t('aspecto.oscuro')],
          ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.tema })),
        ),
      ),
      fila(
        txt(t('aspecto.pestanas'), t('aspecto.pestanasNota'), 1),
        el(
          'select',
          { ariaLabel: t('aspecto.pestanas'), onchange: e => aj('ladoPestanas', e.target.value) },
          [
            ['arriba', t('aspecto.arriba')],
            ['izquierda', t('aspecto.izquierda')],
          ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.ladoPestanas })),
        ),
      ),
      fila(
        el(
          'div',
          { style: 'flex:1' },
          el('p', { textContent: t('aspecto.icono') }),
          el('small', {
            textContent: d.linux ? t('aspecto.iconoLinux') : t('aspecto.iconoOtros'),
          }),
          caja,
        ),
      ),
      fila(
        txt(t('aspecto.imagen'), t('aspecto.imagenNota')),
        bot(t('comun.elegir'), async () => {
          const m = await di('icono-mio');
          if (m) avisa(m);
          pinta();
        }),
      ),
    );
  })();
});
