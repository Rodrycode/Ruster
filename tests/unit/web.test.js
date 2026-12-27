const { test } = require('node:test'),
  assert = require('node:assert/strict');
const version = (tag_name, mas = {}) => ({
  tag_name,
  draft: false,
  prerelease: true,
  html_url: `https://github.com/x/releases/${tag_name}`,
  assets: ['Linux.deb', 'Mac-Chip-Apple.dmg', 'Windows-10-11.exe'].map(f => ({
    name: `Ruster-${tag_name.slice(1)}-${f}`,
    size: 170e6,
    browser_download_url: `https://github.com/x/${tag_name}/${f}`,
  })),
  ...mas,
});
test('la landing ofrece la última publicada, aunque sea una versión previa', async () => {
  const { elige } = await import('../../scripts/web.mjs');
  const l = [
    version('v0.9.0'),
    version('v0.10.0'),
    version('v0.11.0', { draft: true }),
    version('otra'),
    version('v0.12.0', { assets: [] }),
  ];
  assert.equal(elige(l).tag_name, 'v0.10.0');
  assert.equal(elige(l, true).tag_name, 'v0.11.0', 'para verla antes, vale el borrador');
  assert.equal(elige([]), null);
});
test('cada sistema lleva a su archivo, y sin archivo no sale', async () => {
  const { descargas } = await import('../../scripts/web.mjs');
  const { boton, lista } = descargas(version('v0.7.0'));
  assert.match(lista, /data-s="linux"[^]*v0\.7\.0\/Linux\.deb[^]*170 MB/);
  assert.match(lista, /Descargar<span class="oculto"> para Linux/);
  assert.equal(lista.match(/<li /g).length, 3);
  assert.doesNotMatch(lista, /Android|Windows 7/);
  assert.match(boton, /en desarrollo/);
  assert.doesNotMatch(descargas(version('v1.0.0')).boton, /en desarrollo/);
});
test('sin ninguna publicada lo dice, y no hay enlaces rotos', async () => {
  const { descargas } = await import('../../scripts/web.mjs');
  const { boton, lista } = descargas(null);
  assert.match(lista, /Todavía no hay ninguna versión publicada/);
  assert.doesNotMatch(boton + lista, /Descargar Ruster|undefined|null/);
});
test('la landing no lleva ninguna versión escrita a mano', () => {
  const t = require('node:fs').readFileSync(`${__dirname}/../../web/index.html`, 'utf8');
  assert.doesNotMatch(t, /releases\/(tag|download)\/|Ruster-\d|Versión \d/);
});
