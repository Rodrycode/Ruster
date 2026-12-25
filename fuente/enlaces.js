// Al pulsar un enlace a otra web: se salta el intermediario que rastrea y se quitan los parámetros que identifican a la persona.
// Reglas de Brave (github.com/brave/adblock-lists, MPL 2.0).
{
  const PAR = __PARAMETROS__,
    REB = __REBOTES__;
  const er = p => {
    const m = /^(\*|https?):\/\/([^/]*)(\/.*)$/.exec(p);
    if (!m) return null;
    const e = s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(
      '^' +
        (m[1] === '*' ? 'https?' : m[1]) +
        '://' +
        (m[2].startsWith('*.') ? '([^/]+\\.)?' + e(m[2].slice(2)) : e(m[2]).replace('.*', '[^/]*')) +
        e(m[3]) +
        '$',
    );
  };
  const casa = (l, u) => l.some(p => p === '*://*/*' || (er(p)?.test(u) ?? false));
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
  const limpia = u => {
    const [b, h] = u.split(/#(.*)/s),
      i = b.indexOf('?');
    if (i < 0) return u;
    const fuera = new Set(PAR.filter(r => casa(r.include, u) && !casa(r.exclude || [], u)).flatMap(r => r.params));
    const q = b.slice(i + 1).split('&'),
      k = q.filter(p => {
        const n = p.split('=')[0];
        return !(fuera.has(n) || (n === 'mkt_tok' && !/unsubscribe|emailWebview/i.test(u)));
      });
    return k.length === q.length
      ? u
      : b.slice(0, i) + (k.length ? '?' + k.join('&') : '') + (h === undefined ? '' : '#' + h);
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
