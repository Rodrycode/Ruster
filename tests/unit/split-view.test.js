'use strict';
// Dos webs a la vez: cómo se reparten el sitio y cómo vuelven de una sesión guardada.
const test = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron');
const { reparte, empareja, parteDe } = app('windows/split-view.js');

const Z = { x: 48, y: 84, width: 1000, height: 700 };
test('las dos mitades llenan el sitio sin pisarse', () => {
  for (const parte of [0.5, 0.2, 0.8, 0, 1, NaN, 'x', undefined]) {
    const [a, b] = reparte(Z, parte);
    assert.equal(a.x, 48);
    assert.ok(a.x + a.width < b.x);
    assert.equal(b.x + b.width, 1048);
    assert.ok(a.width >= 220 && b.width >= 220, `${parte}: ${a.width} y ${b.width}`);
    assert.deepEqual([a.height, b.height, a.y, b.y], [700, 700, 84, 84]);
  }
  const [a, b] = reparte(Z, 0.5);
  assert.equal(a.width, b.width);
});
test('si no caben, ninguna', () => {
  assert.equal(reparte({ ...Z, width: 440 }, 0.5), null);
  assert.ok(reparte({ ...Z, width: 448 }, 0.9));
});
test('la parte guardada puede no valer', () => {
  assert.deepEqual([null, '0.4', -3, 9, {}].map(parteDe), [0.15, 0.4, 0.15, 0.85, 0.5]);
});
test('las parejas vuelven, y la que se ha quedado sin la suya va sola', () => {
  const g = [
      { par: { id: 'a', lado: 1, parte: 0.3 } },
      {},
      { par: { id: 'a', lado: 0, parte: 0.3 } },
      { par: { id: 'b', lado: 0, parte: 0.5 } },
      { par: { id: 'c', lado: 0 } },
      { par: { id: 'c', lado: 0 } },
      { par: 'roto' },
    ],
    p = g.map((_, i) => ({ i }));
  empareja(g, p);
  assert.deepEqual(
    p[0].par.l.map(x => x.i),
    [2, 0],
  );
  assert.equal(p[0].par, p[2].par);
  assert.equal(p[0].par.parte, 0.3);
  for (const i of [1, 3, 4, 5, 6]) assert.equal(p[i].par, undefined, String(i));
});
