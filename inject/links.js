// Al pulsar un enlace a otra web: se salta el intermediario que rastrea y se quitan los parámetros que identifican a la persona.
// Lo de quitar parámetros está en app/network/clean-url.js, que también usa la barra. Reglas de Brave (github.com/brave/adblock-lists, MPL 2.0).
{
  const PAR = __PARAMETROS__,
    REB = __REBOTES__;
  __LIMPIADOR__;
  const { casa, limpia } = limpiador(PAR);
  const sitio = h => h.split('.').slice(-2).join('.');
  const salta = u => {
    for (const r of REB) {
      if (!casa(r.include, u) || casa(r.exclude || [], u)) continue;
      try {
        const o = new URL(u);
        let d;
        if (r.action.startsWith('regex-path')) {
          const m = new RegExp(r.param).exec(o.pathname);
          if (!m) continue;
          d = r.redirect_url_template
            ? r.redirect_url_template.replace(/\$(\d)/g, (_, n) => m[n] ?? '')
            : decodeURIComponent(m.slice(1).join(''));
        } else {
          d = o.searchParams.get(r.param);
          if (d && r.action.startsWith('base64')) d = atob(d.replace(/-/g, '+').replace(/_/g, '/'));
        }
        if (!d) continue;
        if (r.prepend_scheme && !/^https?:\/\//.test(d)) d = r.prepend_scheme + '://' + d;
        const f = new URL(d);
        // Igual que Brave: solo a otra web de verdad, nunca a otra cosa que no sea http.
        if (/^https?:$/.test(f.protocol) && f.hostname.includes('.') && sitio(f.hostname) !== sitio(o.hostname))
          return f.href;
      } catch {}
    }
    return u;
  };
  const L = e => {
    const a = e.composedPath().find(n => n.tagName === 'A' && n.href);
    if (!a || !/^https?:/.test(a.href)) return;
    try {
      if (sitio(new URL(a.href).hostname) === sitio(location.hostname)) return;
    } catch {
      return;
    }
    const n = limpia(salta(a.href));
    if (n !== a.href) a.href = n;
  };
  addEventListener('click', L, true);
  addEventListener('auxclick', L, true);
}
