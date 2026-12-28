'use strict';
// Lo que pregunta Chromium al entrar en una web: usuario y contraseña, certificado digital y certificados que no valen.
const { app } = require('electron');
const D = require('../storage/data'),
  { Ventana, deWC } = require('./window'),
  { t } = require('../i18n');
const clavesProxy = new Map();
app.on('login', async (e, wc, d, a, sigue) => {
  // La clave del proxy se recuerda hasta cerrar: si no, la pediría cada pestaña. Si la rechaza, se vuelve a preguntar.
  const y = wc && deWC.get(wc),
    k = a.isProxy && `${a.host}:${a.port}`,
    g = k && clavesProxy.get(k),
    id = wc?.id || 0;
  if (g && !g.dada.has(id)) {
    g.dada.add(id);
    setTimeout(() => g.dada.delete(id), 4000);
    e.preventDefault();
    return sigue(g.u, g.p);
  }
  if (!y?.p) return;
  e.preventDefault();
  const r = await y.v.pide(y.p, 'usuario', {
    origen: a.host + (a.isProxy ? ' (proxy)' : ''),
    segura: String(d.url).startsWith('https:'),
  });
  if (r && k) clavesProxy.set(k, { ...r, dada: new Set([id]) });
  r ? sigue(r.u, r.p) : sigue();
});
app.on('select-client-certificate', async (e, wc, url, l, sigue) => {
  e.preventDefault();
  const y = deWC.get(wc);
  if (!y?.p) return sigue();
  const i = await y.v.pide(
    y.p,
    'certificado',
    {
      origen: D.huesped(url) || url,
      lista: l.map(c => ({
        nombre: c.subjectName,
        de: c.issuerName,
        hasta: t.fecha(c.validExpiry * 1000),
      })),
    },
    true,
  );
  i === null || !l[i] ? sigue() : sigue(l[i]);
});
app.on('certificate-error', (e, wc, url, error, c, sigue, principal) => {
  const h = D.huesped(url),
    y = deWC.get(wc);
  if (Ventana.confiadas.has(h)) {
    e.preventDefault();
    return sigue(true);
  }
  if (principal && y?.p) y.p.malCertificado = h;
  sigue(false);
});
