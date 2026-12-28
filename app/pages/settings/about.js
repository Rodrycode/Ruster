// La versión, y las nuevas que haya.
/// Lo que hay que saber de las versiones nuevas. Se repinta cada vez que cambia algo.
const versiones = el('section');
/// Bajarla, ver cómo va y reiniciar. Si aquí no se puede instalar sola, su página.
const megas = b => Math.round(b / 1e6);
function instalar(v, n) {
  if (!v.dentro)
    return fila(
      txt(t('acerca.descargarInstalador'), t('acerca.descargarNota'), 1),
      bot(t('comun.descargar'), () => di('version-pagina')),
    );
  if (v.paso === 'bajando')
    return fila(
      el(
        'div',
        {},
        el('p', {
          textContent: v.de ? t('acerca.bajando', { va: megas(v.va), de: megas(v.de) }) : t('acerca.preparando'),
        }),
        el('progress', { ariaLabel: t('acerca.descarga'), ...(v.de ? { max: v.de, value: v.va } : {}) }),
      ),
      bot(t('comun.cancelar'), () => di('version-cancela')),
    );
  if (v.paso === 'instalando') return fila(txt(t('acerca.instalando'), t('acerca.instalandoNota'), 1));
  if (v.paso === 'lista')
    return fila(
      txt(t('acerca.lista', { version: n.version }), t('acerca.listaNota'), 1),
      bot(t('acerca.reiniciar'), () => di('version-reinicia')),
    );
  return fila(
    txt(t('acerca.instalar'), t('acerca.instalarNota'), 1),
    bot(v.fallo ? t('descargas.reintentar') : t('acerca.instalar'), () => di('version-instala')),
  );
}
let solas; // El interruptor, que va siempre al final.
function pintaVersiones(v) {
  const n = v.nueva,
    dia = n?.fecha && t.fecha(n.fecha, { day: 'numeric', month: 'long', year: 'numeric' });
  versiones.replaceChildren(
    fila(
      el(
        'div',
        { role: 'status' },
        el('p', {
          className: 'largo',
          textContent: v.buscando
            ? t('acerca.buscando')
            : n
              ? t('acerca.hayNueva', { version: n.version })
              : v.mirado
                ? t('acerca.tienesLaUltima')
                : t('acerca.nuevas'),
        }),
        el('small', {
          className: 'largo',
          textContent:
            v.mal || (v.mirado ? t('acerca.ultimaVez', { cuando: t.momento(v.mirado) }) : t('acerca.sinMirar')),
        }),
      ),
      el('button', {
        className: 'b',
        textContent: t('acerca.buscar'),
        disabled: v.buscando,
        onclick: () => di('version-busca'),
      }),
    ),
    ...(n
      ? [
          v.fallo && fila(el('div', { role: 'alert' }, el('p', { className: 'largo', textContent: v.fallo }))),
          instalar(v, n),
          fila(
            txt(t('acerca.novedades', { version: n.version }), dia && t('acerca.publicada', { dia })),
            v.dentro && bot(t('acerca.verEnGitHub'), () => di('version-pagina')),
          ),
          n.notas && fila(el('div', { className: 'notas', tabIndex: 0, textContent: n.notas })),
        ].filter(Boolean)
      : []),
    solas,
  );
}
ruster.oye(d => {
  if (d.versiones) pintaVersiones(d.versiones);
});
seccion('acerca', t('acerca.titulo'), d => {
  solas = int(d, 'versionesSolas', t('acerca.solas'), t('acerca.solasNota'));
  pintaVersiones(d.versiones);
  return [
    el('section', {}, fila(txt(`Ruster ${d.version}`, t('acerca.motor', { version: d.chromium }), 1))),
    el('h2', { textContent: t('acerca.actualizaciones') }),
    versiones,
  ];
});
