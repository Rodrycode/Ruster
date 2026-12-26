// La versión, y las nuevas que haya.
const cuando = t =>
  new Date(t).toLocaleString('es', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
/// Lo que hay que saber de las versiones nuevas. Se repinta cada vez que cambia algo.
const versiones = el('section');
/// Bajarla, ver cómo va y reiniciar. Si aquí no se puede instalar sola, su página.
const megas = b => Math.round(b / 1e6);
function instalar(v, n) {
  if (!v.dentro)
    return fila(
      txt('Descargar el instalador', 'Se abre su página. Al acabar, ábrelo con Ruster cerrado', 1),
      bot('Descargar', () => di('version-pagina')),
    );
  if (v.paso === 'bajando')
    return fila(
      el(
        'div',
        {},
        el('p', { textContent: v.de ? `Bajando: ${megas(v.va)} de ${megas(v.de)} MB` : 'Preparando la descarga…' }),
        el('progress', { ariaLabel: 'Descarga', ...(v.de ? { max: v.de, value: v.va } : {}) }),
      ),
      bot('Cancelar', () => di('version-cancela')),
    );
  if (v.paso === 'instalando') return fila(txt('Instalando…', 'Ruster se cerrará y se volverá a abrir solo', 1));
  if (v.paso === 'lista')
    return fila(
      txt(`Ruster ${n.version} está lista`, 'Se cerrará y se volverá a abrir con tus pestañas', 1),
      bot('Reiniciar y actualizar', () => di('version-reinicia')),
    );
  return fila(
    txt('Instalar', 'Se baja y se comprueba. Antes de reiniciar te pregunta', 1),
    bot(v.fallo ? 'Reintentar' : 'Instalar', () => di('version-instala')),
  );
}
let solas; // El interruptor, que va siempre al final.
function pintaVersiones(v) {
  const n = v.nueva,
    dia = n?.fecha && new Date(n.fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
  versiones.replaceChildren(
    fila(
      el(
        'div',
        { role: 'status' },
        el('p', {
          className: 'largo',
          textContent: v.buscando
            ? 'Buscando…'
            : n
              ? `Hay una versión nueva: Ruster ${n.version}`
              : v.mirado
                ? 'Tienes la última versión'
                : 'Versiones nuevas',
        }),
        el('small', {
          className: 'largo',
          textContent: v.mal || (v.mirado ? `Última comprobación: ${cuando(v.mirado)}` : 'Todavía no se ha mirado'),
        }),
      ),
      el('button', {
        className: 'b',
        textContent: 'Buscar actualizaciones',
        disabled: v.buscando,
        onclick: () => di('version-busca'),
      }),
    ),
    ...(n
      ? [
          v.fallo && fila(el('div', { role: 'alert' }, el('p', { className: 'largo', textContent: v.fallo }))),
          instalar(v, n),
          fila(
            txt(`Novedades de la ${n.version}`, dia && `Publicada el ${dia}`),
            v.dentro && bot('Ver en GitHub', () => di('version-pagina')),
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
seccion('acerca', 'Acerca de', d => {
  solas = int(
    d,
    'versionesSolas',
    'Buscar actualizaciones automáticamente',
    'Al abrir Ruster y una vez al día. Se pregunta a GitHub, sin mandar nada tuyo',
  );
  pintaVersiones(d.versiones);
  return [
    el(
      'section',
      {},
      fila(
        txt(
          `Ruster ${d.version}`,
          `Motor Chromium ${d.chromium}. Escudo con el motor de Brave (adblock-rust) y las listas de EasyList, uBlock Origin y Brave.`,
          1,
        ),
      ),
    ),
    el('h2', { textContent: 'Actualizaciones' }),
    versiones,
  ];
});
