const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const { limpia } = app('network/clean-url.js'),
  D = app('storage/data.js');

test('se quita lo que rastrea y se deja lo demás', () => {
  for (const [a, b] of [
    ['https://a.test/x?utm_source=b&id=4&fbclid=z', 'https://a.test/x?id=4'],
    ['https://a.test/?utm_source=b', 'https://a.test/'],
    ['https://a.test/?utm_source=b#parte?x', 'https://a.test/#parte?x'],
    ['https://a.test/?q=a+b%20c&q=2#x', 'https://a.test/?q=a+b%20c&q=2#x'],
    ['https://a.test/utm_source=b', 'https://a.test/utm_source=b'],
    ['https://a.test/?mkt_tok=1', 'https://a.test/'],
    ['https://a.test/unsubscribe?mkt_tok=1', 'https://a.test/unsubscribe?mkt_tok=1'],
  ])
    assert.equal(limpia(a), b, a);
});
test('qué se abre y qué se busca', () => {
  for (const t of ['a.test', 'https://a.test/x y', 'localhost:80', ' magnet:?xt=urn:btih:' + 'a'.repeat(40)])
    assert.equal(D.esDireccion(t), true, t);
  for (const t of ['gatos', 'gatos grandes', 'qué es a.test']) assert.equal(D.esDireccion(t), false, t);
});
