// Los datos de contacto que Ruster rellena en los formularios: una ficha por dirección.
const PAISES = (() => {
  const n = new Intl.DisplayNames(['es'], { type: 'region', fallback: 'none' }),
    l = [];
  for (let a = 65; a < 91; a++)
    for (let b = 65; b < 91; b++) {
      const c = String.fromCharCode(a, b);
      // Fuera los códigos viejos, que dan el nombre del país de ahora, y los que no son un país.
      if (['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ'].includes(c) || new Intl.Locale('und-' + c).region !== c) continue;
      const t = n.of(c);
      if (t) l.push([c, t]);
    }
  return l.sort((x, y) => x[1].localeCompare(y[1], 'es'));
})();
seccion('datos', 'Tus datos', () => {
  const caja = el('div', {});
  /// El formulario de una ficha, nueva o la que hay.
  const formulario = (d, f) => {
    const ponle = (t, i) => el('label', {}, t, Object.assign(i, { ariaLabel: t })),
      texto = (k, value, placeholder = '') =>
        el('input', { type: 'text', name: k, value: value || '', placeholder, spellcheck: false, autocomplete: 'off' }),
      etiqueta = texto('etiqueta', f?.etiqueta, 'Casa, Trabajo…'),
      l = d.campos.map(([k, t]) => [
        k,
        t,
        k === 'pais'
          ? el(
              'select',
              { name: k },
              ...PAISES.map(([value, textContent]) =>
                el('option', { value, textContent, selected: value === (f ? f.pais : 'ES') }),
              ),
            )
          : texto(k, f?.[k]),
      ]),
      mal = el('small', { role: 'status', className: 'largo' });
    setTimeout(() => (f ? l[0][2] : etiqueta).focus(), 30);
    return el(
      'form',
      {
        className: 'edita',
        oninput: () => (mal.textContent = ''),
        onsubmit: async e => {
          e.preventDefault();
          const x = { id: f?.id, etiqueta: etiqueta.value };
          for (const [k, , i] of l) x[k] = i.value;
          mal.textContent = await di('direccion-pon', x);
          if (mal.textContent) return;
          await pinta();
          avisa('Datos guardados');
        },
      },
      el('div', { className: 'campos' }, ponle('Nombre de la ficha', etiqueta), ...l.map(([, t, i]) => ponle(t, i))),
      mal,
      el(
        'div',
        { className: 'acc' },
        el('button', { className: 'b', textContent: 'Guardar' }),
        Object.assign(bot('Cancelar', pinta), { type: 'button' }),
      ),
    );
  };
  async function pinta() {
    const d = await di('direcciones');
    if (!d.posible)
      return caja.replaceChildren(
        nada('Este equipo no tiene un llavero donde cifrarlos, así que Ruster no guarda tus datos.'),
      );
    const s = el('section', {});
    s.append(
      ...d.lista.map(f => {
        const x = fila(
          txt(f.etiqueta, f.resumen),
          quita('Editar', () => x.replaceWith(formulario(d, f))),
          quita('Borrar', async () => {
            await di('direccion-quita', f.id);
            pinta();
          }),
        );
        return x;
      }),
    );
    const pie = fila(
      txt(
        d.lista.length ? 'Otra ficha' : 'Rellenar formularios sin escribirlos cada vez',
        'Nombre, correo, teléfono y dirección. Quedan cifrados con el llavero de tu equipo',
        1,
      ),
      bot('Añadir…', () => pie.replaceWith(formulario(d))),
    );
    s.append(pie);
    caja.replaceChildren(
      s,
      el('p', {
        className: 'nota',
        textContent:
          'Al entrar en un campo sale la lista, y la web no recibe nada hasta que eliges. En una ventana de incógnito, con el botón derecho. Con Tor no se rellenan: dirían quién eres.',
      }),
      ...(d.nunca.length
        ? [
            el('h2', { textContent: 'No preguntar en' }),
            el(
              'section',
              {},
              d.nunca.map(o =>
                fila(
                  txt(o),
                  quita('Volver a preguntar', async () => {
                    await di('direccion-pregunta', o);
                    pinta();
                  }),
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
