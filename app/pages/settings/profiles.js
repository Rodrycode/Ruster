// Los perfiles: crearlos, cambiarles el nombre o el color, abrirlos y borrarlos.
seccion('perfiles', t('perfiles.titulo'), () => {
  const caja = el('div'),
    campo = (p, x) =>
      el('input', { type: 'text', maxLength: 40, autocomplete: 'off', placeholder: p, ariaLabel: p, ...x });
  /// Su redondel. Con `f`, se pulsa y pasa al color siguiente.
  const redondel = (p, colores, f) =>
    el('button', {
      type: 'button',
      className: 'per',
      textContent: p.letra,
      title: t('perfiles.cambiarColor'),
      ariaLabel: t('perfiles.cambiarColorDe', { nombre: p.nombre }),
      style: `background:${p.color}`,
      onclick: () => f(colores[(colores.indexOf(p.color) + 1) % colores.length]),
    });
  const cambia = async x => {
    await di('perfil-cambia', x);
    pinta();
  };
  const uno = (p, d) => {
    const nombre = campo(t('comun.nombre'), {
        value: p.nombre,
        onchange: () => cambia({ id: p.id, nombre: nombre.value }),
      }),
      icono = campo(t('perfiles.icono'), {
        value: p.icono,
        placeholder: p.letra,
        className: 'signo',
        title: t('perfiles.iconoNota'),
        onchange: () => cambia({ id: p.id, icono: icono.value }),
      });
    return fila(
      redondel(p, d.colores, color => cambia({ id: p.id, color })),
      el('div', { className: 'campos' }, nombre, icono),
      p.actual
        ? el('small', { textContent: t('perfiles.este') })
        : bot(t('comun.abrir'), () => di('perfil-abre', p.id)),
      !p.actual &&
        p.id !== 'principal' &&
        quita(t('comun.borrar'), async () => {
          avisa(await di('perfil-borra', p.id));
          pinta();
        }),
    );
  };
  async function pinta() {
    const d = await di('perfiles'),
      varios = d.lista.length > 1,
      nombre = campo(t('perfiles.nombreHueco'));
    caja.replaceChildren(
      el(
        'section',
        {},
        fila(txt(t('perfiles.porSeparado'), t('perfiles.porSeparadoNota'), 1)),
        varios && d.lista.map(p => uno(p, d)),
        d.caben &&
          el(
            'form',
            {
              className: 'f',
              onsubmit: async e => {
                e.preventDefault();
                const mal = await di('perfil-crea', { nombre: nombre.value });
                avisa(mal || t('perfiles.creado'));
                if (!mal) pinta();
              },
            },
            txt(t('perfiles.nuevo')),
            nombre,
            el('button', { className: 'b', textContent: t('comun.crear') }),
          ),
      ),
      ...(varios
        ? [
            el(
              'section',
              {},
              fila(
                txt(t('perfiles.enlaces'), t('perfiles.enlacesNota'), 1),
                el(
                  'select',
                  { ariaLabel: t('perfiles.paraEnlaces'), onchange: e => di('perfil-enlaces', e.target.value) },
                  [['', t('perfiles.ultimoUsado')], ...d.lista.map(p => [p.id, p.nombre])].map(([value, textContent]) =>
                    el('option', { value, textContent, selected: value === d.enlaces }),
                  ),
                ),
              ),
            ),
          ]
        : []),
    );
  }
  pinta();
  return caja;
});
