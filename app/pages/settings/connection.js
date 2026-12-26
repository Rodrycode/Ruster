// El proxy.
seccion('conexion', 'Conexión', d => {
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
      opc = (v, t, s) => el('option', { value: v, textContent: t, selected: v === s });
    const modo = el(
        'select',
        { onchange: () => pinta() },
        [
          ['sistema', 'El del sistema'],
          ['no', 'Sin proxy'],
          ['manual', 'A mano'],
          ['auto', 'Automático (PAC)'],
        ].map(([v, t]) => opc(v, t, p.modo || 'sistema')),
      ),
      tipo = el(
        'select',
        {},
        Object.entries(d.tiposProxy).map(([v, t]) => opc(v, t, p.tipo || 'http')),
      ),
      host = i('host', 'servidor', 150),
      puerto = i('puerto', 'puerto', 62),
      exc = i('excepto', 'localhost, *.miempresa.com', 280),
      pac = i('pac', 'https://…/proxy.pac', 280);
    const man = [
        fila(
          txt('Servidor'),
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;flex:0 1 auto' }, tipo, host, puerto),
        ),
        fila(txt('No usarlo en', 'Webs separadas por comas'), exc),
      ],
      aut = [fila(txt('Dirección del archivo'), pac)],
      res = el('small', { role: 'status' }),
      gu = el('button', {
        className: 'b',
        textContent: 'Guardar y probar',
        onclick: async () => {
          gu.disabled = true;
          res.textContent = 'Probando…';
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
    const s = el(
      'section',
      {},
      fila(txt('Proxy', 'Vale para todo Ruster, también las ventanas privadas', 1), modo),
      ...man,
      ...aut,
      fila(res, gu),
    );
    pinta();
    return s;
  })();
});
