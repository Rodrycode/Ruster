// El proxy.
seccion('conexion', t('conexion.titulo'), d => {
  return (() => {
    const p = d.proxy || {},
      i = (k, ph, w) =>
        el('input', {
          type: 'text',
          value: Array.isArray(p[k]) ? p[k].join(', ') : (p[k] ?? ''),
          placeholder: ph,
          style: `width:${w}px`,
          'data-k': k,
          spellcheck: false,
        }),
      opc = (v, dice, s) => el('option', { value: v, textContent: dice, selected: v === s });
    const modo = el(
        'select',
        { onchange: () => pinta() },
        [
          ['sistema', t('conexion.sistema')],
          ['no', t('conexion.no')],
          ['manual', t('conexion.manual')],
          ['auto', t('conexion.auto')],
        ].map(([v, t]) => opc(v, t, p.modo || 'sistema')),
      ),
      tipo = el(
        'select',
        {},
        Object.entries(d.tiposProxy).map(([v, t]) => opc(v, t, p.tipo || 'http')),
      ),
      host = i('host', t('conexion.servidorCasilla'), 150),
      puerto = i(t('conexion.puertoCasilla'), t('conexion.puertoCasilla'), 62),
      exc = i('excepto', t('conexion.ejemploExcepto'), 280),
      pac = i('pac', 'https://…/proxy.pac', 280);
    const man = [
        fila(
          txt(t('conexion.servidor')),
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;flex:0 1 auto' }, tipo, host, puerto),
        ),
        fila(txt(t('conexion.excepto'), t('conexion.exceptoNota')), exc),
      ],
      aut = [fila(txt(t('conexion.archivo')), pac)],
      res = el('small', { role: 'status' }),
      gu = el('button', {
        className: 'b',
        textContent: t('conexion.guardar'),
        onclick: async () => {
          gu.disabled = true;
          res.textContent = t('conexion.probando');
          const r = await di('proxy', {
            modo: modo.value,
            tipo: tipo.value,
            host: host.value,
            puerto: puerto.value,
            excepto: exc.value,
            pac: pac.value,
          });
          res.textContent = r.mal || r.bien;
          res.style.color = r.mal ? '#c5221f' : '#0b8457';
          gu.disabled = false;
        },
      });
    const pinta = () => {
      man.forEach(x => (x.style.display = modo.value === 'manual' ? '' : 'none'));
      aut.forEach(x => (x.style.display = modo.value === 'auto' ? '' : 'none'));
    };
    const s = el('section', {}, fila(txt('Proxy', t('conexion.proxyNota'), 1), modo), ...man, ...aut, fila(res, gu));
    pinta();
    return s;
  })();
});
