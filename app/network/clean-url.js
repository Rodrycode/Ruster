'use strict';
// Quita de una dirección los parámetros que identifican a la persona. Lo usan la barra y, dentro de cada página, inject/links.js.
// Reglas de Brave (github.com/brave/adblock-lists, MPL 2.0).
const limpiador = PAR => {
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
  return { casa, limpia };
};
/// Brave deja los de las campañas, porque no dicen quién es la persona. En un enlace que se copia para dárselo a alguien sobran.
const CAMPANAS = {
  include: ['*://*/*'],
  params: ['source', 'medium', 'campaign', 'term', 'content', 'id', 'name'].map(n => 'utm_' + n),
};
const { limpia } = limpiador([...require('./tracking-params.json'), CAMPANAS]);
module.exports = { limpiador, limpia };
