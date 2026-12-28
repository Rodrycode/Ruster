'use strict';
const test = require('node:test'),
  assert = require('node:assert'),
  { app } = require('./fake-electron'),
  D = app('storage/data.js'),
  F = app('storage/leaks.js');
test('contraseñas filtradas: solo sale del equipo un trozo de la huella', async () => {
  const de = { claves: D.claves.todas, abre: D.claves.abre, posible: D.claves.posible, trae: F.mandos.trae },
    pedidos = [];
  D.claves.posible = () => true;
  D.claves.todas = () => [
    { o: 'https://a.test', u: 'ana', p: '123456' },
    { o: 'https://b.test', u: 'ana', p: '123456' },
    { o: 'https://c.test', u: 'ana', p: 'buena-de-verdad' },
    { o: 'https://d.test', u: 'ana', p: 'sin-red' },
  ];
  D.claves.abre = x => x.p;
  F.mandos.trae = async p => {
    pedidos.push(p);
    if (p === F.huella('sin-red').slice(0, 5)) throw Error('sin red');
    // El relleno llega con cero veces: no cuenta.
    return `${F.huella('123456').slice(5)}:37\r\n${F.huella('buena-de-verdad').slice(5)}:0`;
  };
  try {
    D.datos().filtradas = false;
    assert.deepEqual(await F.mira(), { lista: [] });
    assert.equal(pedidos.length, 0, 'apagado no pregunta');
    D.datos().filtradas = true;
    const r = await F.mira();
    assert.deepEqual(r.lista.map(x => x.o).sort(), ['https://a.test', 'https://b.test']);
    assert.equal(r.fallos, 1);
    assert.equal(pedidos.length, 3, 'las repetidas, una vez');
    assert.ok(pedidos.every(p => /^[0-9A-F]{5}$/.test(p)));
  } finally {
    D.datos().filtradas = false;
    Object.assign(D.claves, { todas: de.claves, abre: de.abre, posible: de.posible });
    F.mandos.trae = de.trae;
  }
});
