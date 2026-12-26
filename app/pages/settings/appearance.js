// El tema, dónde van las pestañas y el icono de Ruster.
seccion('aspecto', 'Aspecto', d => {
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
        txt('Tema', 'También se lo dice a las webs que tienen modo oscuro', 1),
        el(
          'select',
          { ariaLabel: 'Tema', onchange: e => aj('tema', e.target.value) },
          [
            ['sistema', 'Automático'],
            ['claro', 'Claro'],
            ['oscuro', 'Oscuro'],
          ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.tema })),
        ),
      ),
      fila(
        txt('Posición de las pestañas', 'En todas las ventanas. A la izquierda dejan más alto para la página', 1),
        el(
          'select',
          { ariaLabel: 'Posición de las pestañas', onchange: e => aj('ladoPestanas', e.target.value) },
          [
            ['arriba', 'Arriba'],
            ['izquierda', 'A la izquierda'],
          ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.ladoPestanas })),
        ),
      ),
      fila(
        el(
          'div',
          { style: 'flex:1' },
          el('p', { textContent: 'Icono de Ruster' }),
          el('small', {
            textContent: d.linux
              ? 'En la barra del escritorio puede no cambiar hasta que vuelvas a iniciar sesión'
              : 'Se cambia al momento',
          }),
          caja,
        ),
      ),
      fila(
        txt('Usar una imagen tuya', 'PNG o JPG; se recorta en cuadrado'),
        bot('Elegir…', async () => {
          const m = await di('icono-mio');
          if (m) avisa(m);
          pinta();
        }),
      ),
    );
  })();
});
