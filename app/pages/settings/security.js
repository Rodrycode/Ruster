// Navegar desde otro país: la lista se comprueba, se ordena y quita sola los que no responden.
seccion('seguridad', 'Seguridad', () => {
  const s = el('section', {}),
    res = el('small', { role: 'status' }),
    gu = bot('Comprobar', async () => {
      const r = di('paises-comprueba');
      await pinta();
      const mal = await r;
      await pinta();
      if (mal) res.textContent = mal;
    }),
    hace = t => new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
  let reloj = null;
  async function pinta() {
    clearTimeout(reloj);
    const e = await di('paises');
    gu.disabled = e.comprobando;
    res.textContent = e.comprobando
      ? `Comprobando… ${e.hechos} de ${e.total}`
      : e.cuando
        ? 'Comprobado: ' + hace(e.cuando)
        : 'Todavía no se ha comprobado';
    s.replaceChildren(
      fila(
        el(
          'div',
          {},
          el('p', { className: 'largo', textContent: 'Navegar desde otro país' }),
          el('small', {
            className: 'largo',
            textContent:
              'Gratis y sin cuenta, por la red Tor: las webs ven una dirección de ese país. Va más lento, y algunas webs piden más captchas.',
          }),
        ),
      ),
      fila(el('div', {}, res), gu),
      ...e.lista.map((x, i) =>
        fila(
          txt(
            x.nombre + (i || e.comprobando ? '' : ' · Recomendado'),
            `Responde en ${(x.ms / 1000).toFixed(1).replace('.', ',')} s` +
              (x.fallos ? ', con algún fallo' : '') +
              (e.actual === x.pais ? ' · En uso' : ''),
          ),
          el('button', {
            className: 'b',
            textContent: 'Abrir',
            ariaLabel: 'Abrir ventana desde ' + x.nombre,
            disabled: e.comprobando,
            onclick: () => di('pais-abre', x.pais).then(pinta),
          }),
        ),
      ),
    );
    if (e.comprobando && s.isConnected) reloj = setTimeout(pinta, 900);
  }
  pinta();
  return [
    s,
    el('p', {
      className: 'nota',
      textContent:
        'El país vale para todas las ventanas con Tor abiertas, hasta que cierres la última. Si deja de responder, se quedan sin red: no salen por otro sitio.',
    }),
  ];
});
