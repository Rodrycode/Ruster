// Los perfiles: crearlos, cambiarles el nombre o el color, abrirlos y borrarlos.
seccion('perfiles', 'Perfiles', () => {
  const caja = el('div'),
    campo = (p, x) =>
      el('input', { type: 'text', maxLength: 40, autocomplete: 'off', placeholder: p, ariaLabel: p, ...x });
  /// Su redondel. Con `f`, se pulsa y pasa al color siguiente.
  const redondel = (p, colores, f) =>
    el('button', {
      type: 'button',
      className: 'per',
      textContent: p.letra,
      title: 'Cambiar el color',
      ariaLabel: `Cambiar el color de ${p.nombre || 'perfil'}`,
      style: `background:${p.color}`,
      onclick: () => f(colores[(colores.indexOf(p.color) + 1) % colores.length]),
    });
  const cambia = async x => {
    await di('perfil-cambia', x);
    pinta();
  };
  const uno = (p, d) => {
    const nombre = campo('Nombre', { value: p.nombre, onchange: () => cambia({ id: p.id, nombre: nombre.value }) }),
      icono = campo('Icono', {
        value: p.icono,
        placeholder: p.letra,
        className: 'signo',
        title: 'Una letra o un emoji. Vacío, la inicial',
        onchange: () => cambia({ id: p.id, icono: icono.value }),
      });
    return fila(
      redondel(p, d.colores, color => cambia({ id: p.id, color })),
      el('div', { className: 'campos' }, nombre, icono),
      p.actual ? el('small', { textContent: 'Este' }) : bot('Abrir', () => di('perfil-abre', p.id)),
      !p.actual &&
        p.id !== 'principal' &&
        quita('Borrar', async () => {
          avisa(await di('perfil-borra', p.id));
          pinta();
        }),
    );
  };
  async function pinta() {
    const d = await di('perfiles'),
      varios = d.lista.length > 1,
      nombre = campo('Nombre, por ejemplo Trabajo');
    caja.replaceChildren(
      el(
        'section',
        {},
        fila(
          txt(
            'Trabajo, personal o lo que haga falta, por separado',
            'Cada perfil tiene sus cuentas, historial, marcadores, contraseñas, extensiones y ajustes. No protege de otra persona que use tu misma cuenta del equipo',
            1,
          ),
        ),
        varios && d.lista.map(p => uno(p, d)),
        d.caben &&
          el(
            'form',
            {
              className: 'f',
              onsubmit: async e => {
                e.preventDefault();
                const mal = await di('perfil-crea', { nombre: nombre.value });
                avisa(mal || 'Perfil creado. Se abre en su propia ventana');
                if (!mal) pinta();
              },
            },
            txt('Perfil nuevo'),
            nombre,
            el('button', { className: 'b', textContent: 'Crear' }),
          ),
      ),
      ...(varios
        ? [
            el(
              'section',
              {},
              fila(
                txt('Los enlaces de otras aplicaciones', 'En qué perfil se abren', 1),
                el(
                  'select',
                  { ariaLabel: 'Perfil para los enlaces', onchange: e => di('perfil-enlaces', e.target.value) },
                  [['', 'El último que se usó'], ...d.lista.map(p => [p.id, p.nombre])].map(([value, textContent]) =>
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
