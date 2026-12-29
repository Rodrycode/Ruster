const { test } = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');
const { motor } = require('../../app/shield/engine.js');

// Sin su registro, Google no guarda lo que se elige en su aviso de cookies y no deja pasar a la web.
test('el registro de Google pasa en su aviso de cookies y en ningún otro sitio', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }); // El escudo vigila sus listas cada poco: aquí no.
  fs.writeFileSync(path.join(carpeta, 'escudo.motor'), motor().construir([['g', '||play.google.com/log?\n']]));
  const E = app('shield/shield.js');
  E.iniciar();
  const u = 'https://play.google.com/log?format=json',
    va = p => E.decide(u, p, 'xhr');
  assert.equal(va('https://consent.google.com/c/o?continue=x'), '');
  assert.equal(va('https://consent.google.co.uk/ml'), '');
  assert.equal(va('https://consent.youtube.com/m'), '');
  for (const p of [
    'https://web.com/',
    'https://consent.google.com.malo.net/',
    'https://web.com/?https://consent.google.com/',
  ])
    assert.notEqual(va(p), '', p);
});

// Una regla de las listas de cookies esconde el recuadro. En estas direcciones es la página entera: se quedaba en blanco (YouTube Music).
test('la página del aviso de Google no se esconde, y dentro de otra web sí', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  fs.writeFileSync(path.join(carpeta, 'escudo.motor'), motor().construir([['g', 'consent.youtube.com##.recuadro\n']]));
  const E = app('shield/shield.js');
  E.iniciar();
  const u = 'https://consent.youtube.com/m?continue=x',
    esconde = pagina => E.visual(JSON.stringify({ t: 'web' }), pagina, u).includes('.recuadro');
  assert.equal(esconde(u), false);
  assert.equal(esconde('https://web.com/'), true);

  const { datos } = app('storage/data.js');
  assert.equal(E.rechaza(u), true, 'de serie, se rechaza');
  assert.equal(E.rechaza('https://consent.google.es/m?continue=x'), true);
  assert.equal(E.rechaza('https://www.youtube.com/'), false);
  assert.equal(E.rechaza('https://consent.youtube.com.malo.net/m'), false);
  datos().rechazaGoogle = false;
  assert.equal(E.rechaza(u), false, 'apagado en Ajustes');
  datos().rechazaGoogle = true;
});
