// ruster://descargas/ Las filas son las mismas que en el panel: ui/download-rows.js.
const filas = Filas.lista((o, id) => di('bajada', { o, id }));
ruster.oye(d => {
  if (d.descargas) ver(d.descargas);
});
pagina(async l => {
  l ||= await di('descargas');
  filas.pinta(l);
  const lim = l.some(b => b.estado !== 'progressing');
  return [
    el(
      'div',
      { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px' },
      bot(t('descargas.lista'), () => di('pega-lista')),
      bot(t('descargas.abrirCarpeta'), () => di('carpeta-descargas')),
      lim &&
        bot(t('descargas.vaciar'), async () => {
          await di('bajada', { o: 'limpia' });
          ver();
        }),
    ),
    l.length ? el('section', { className: 'des-s' }, filas) : nada(t('descargas.vacio')),
  ];
});
