// Las listas del escudo, qué más quita y en qué webs se ha cambiado a mano.
seccion('escudo', t('escudo.titulo'), d => {
  const esc = [...d.sinEscudo.map(o => [o, t('escudo.apagado')]), ...d.conEscudo.map(o => [o, t('escudo.encendido')])];
  return [
    d.listas &&
      el(
        'section',
        {},
        fila(
          txt(
            t('escudo.listas'),
            d.listas.mirado
              ? t(d.listas.deBrave ? 'escudo.listasDeBrave' : 'escudo.listasRevisadas', {
                  n: d.listas.cuantas,
                  cuando: t.momento(d.listas.mirado),
                })
              : t('escudo.lasDeSerie'),
            1,
          ),
          bot(t('escudo.actualizarAhora'), async e => {
            e.target.disabled = true;
            e.target.textContent = t('escudo.actualizando');
            avisa(await di('listas-ya'));
            ver();
          }),
        ),
        int(d, 'listasSolas', t('escudo.solas'), t('escudo.solasNota')),
        int(d, 'sinCookies', t('escudo.cookies'), t('escudo.cookiesNota')),
        int(d, 'rechazaGoogle', t('escudo.rechaza'), t('escudo.rechazaNota')),
        int(d, 'sinAnunciosMedios', t('escudo.medios'), t('escudo.mediosNota')),
        int(d, 'patrocinados', t('escudo.patrocinados'), t('escudo.patrocinadosNota')),
      ),
    esc.length > 0 && [
      el('h2', { textContent: t('escudo.aMano') }),
      el(
        'section',
        {},
        esc.map(([o, como]) =>
          fila(
            txt(o.replace(/^https?:\/\//, ''), como),
            quita(t('comun.quitar'), async () => {
              await di('escudo-quita', o);
              ver();
            }),
          ),
        ),
      ),
    ],
  ];
});
