// Los datos de contacto que Ruster rellena en los formularios: una ficha por dirección.
const PAISES = (() => {
  const n = new Intl.DisplayNames([t.locale], { type: 'region', fallback: 'none' }),
    l = [];
  for (let a = 65; a < 91; a++)
    for (let b = 65; b < 91; b++) {
      const c = String.fromCharCode(a, b);
      // Fuera los códigos viejos, que dan el nombre del país de ahora, y los que no son un país.
      if (['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ'].includes(c) || new Intl.Locale('und-' + c).region !== c) continue;
      const nombre = n.of(c);
      if (nombre) l.push([c, nombre]);
    }
  return l.sort((x, y) => t.compara(x[1], y[1]));
})();
/// Con el que empieza una ficha nueva: el del idioma del equipo, si lo dice.
const AQUI = /-([A-Z]{2})$/.exec(t.locale)?.[1] || (t.idioma === 'es' ? 'ES' : 'US');
seccion('datos', t('datos.titulo'), () => {
  const caja = el('div', {});
  /// El formulario de una ficha, nueva o la que hay.
  const formulario = (d, f) => {
    const ponle = (dice, i) => el('label', {}, dice, Object.assign(i, { ariaLabel: dice })),
      texto = (k, value, placeholder = '') =>
        el('input', { type: 'text', name: k, value: value || '', placeholder, spellcheck: false, autocomplete: 'off' }),
      etiqueta = texto('etiqueta', f?.etiqueta, t('datos.ejemplos')),
      l = d.campos.map(([k, dice]) => [
        k,
        dice,
        k === 'pais'
          ? el(
              'select',
              { name: k },
              ...PAISES.map(([value, textContent]) =>
                el('option', { value, textContent, selected: value === (f ? f.pais : AQUI) }),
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
          avisa(t('datos.guardados'));
        },
      },
      el(
        'div',
        { className: 'campos' },
        ponle(t('datos.nombreFicha'), etiqueta),
        ...l.map(([, dice, i]) => ponle(dice, i)),
      ),
      mal,
      el(
        'div',
        { className: 'acc' },
        el('button', { className: 'b', textContent: t('comun.guardar') }),
        Object.assign(bot(t('comun.cancelar'), pinta), { type: 'button' }),
      ),
    );
  };
  async function pinta() {
    const d = await di('direcciones');
    if (!d.posible) return caja.replaceChildren(nada(t('datos.sinLlavero')));
    const s = el('section', {});
    s.append(
      ...d.lista.map(f => {
        const x = fila(
          txt(f.etiqueta, f.resumen),
          quita(t('comun.editar'), () => x.replaceWith(formulario(d, f))),
          quita(t('comun.borrar'), async () => {
            await di('direccion-quita', f.id);
            pinta();
          }),
        );
        return x;
      }),
    );
    const pie = fila(
      txt(d.lista.length ? t('datos.otraFicha') : t('datos.rellenar'), t('datos.rellenarNota'), 1),
      bot(t('datos.anadir'), () => pie.replaceWith(formulario(d))),
    );
    s.append(pie);
    caja.replaceChildren(
      s,
      el('p', {
        className: 'nota',
        textContent: t('datos.nota'),
      }),
      ...(d.nunca.length
        ? [
            el('h2', { textContent: t('datos.noPreguntar') }),
            el(
              'section',
              {},
              d.nunca.map(o =>
                fila(
                  txt(o),
                  quita(t('datos.volverPreguntar'), async () => {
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
