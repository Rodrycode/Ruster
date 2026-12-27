'use strict';
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { app, carpeta } = require('./fake-electron'),
  D = app('storage/data.js'),
  G = app('storage/password-generator.js'),
  U = app('storage/owner.js'),
  { leeCSV, escribeCSV } = app('storage/import-files.js');
const O = 'https://a.test',
  todas = () => D.claves.todas().map(x => [x.o, x.u, D.claves.abre(x)].join(' ')),
  vacia = () => D.claves.todas().forEach(x => D.claves.quita(x.o, x.u));
test('contraseñas: las propuestas', () => {
  const l = Array.from({ length: 300 }, () => G.genera());
  assert.equal(new Set(l).size, 300);
  for (const p of l) {
    assert.equal(p.length, 20);
    for (const r of [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/]) assert.match(p, r);
    assert.doesNotMatch(p, /[lIO01\s]/, 'sin las que se confunden');
  }
  assert.match(G.genera({ largo: 12, simbolos: false }), /^[a-zA-Z0-9]{12}$/);
  assert.equal(G.genera({ largo: 3 }).length, 8);
  assert.equal(G.genera({ largo: 900 }).length, 64);
  assert.equal(G.genera({ largo: 20 }, 16).length, 16, 'lo que cabe en el campo');
  assert.equal(G.genera({ largo: 'x' }).length, 20);
  // Cualquier carácter puede ir en cualquier sitio: el primero no delata el tipo.
  assert.ok(new Set(l.map(p => p[0])).size > 20);
});
test('contraseñas: al editar no queda la de antes', () => {
  vacia();
  D.claves.guarda(O, 'ana', '1');
  D.claves.guarda(O, 'eva', '2');
  D.claves.cambia({ o: O, u: 'ana' }, { o: O, u: 'ana2', p: '3' });
  assert.deepEqual(todas(), [`${O} eva 2`, `${O} ana2 3`]);
  D.claves.cambia({ o: O, u: 'ana2' }, { o: O, u: 'eva', p: '4' });
  assert.deepEqual(todas(), [`${O} eva 4`], 'si ya había una con ese usuario, queda una');
  D.claves.cambia({ o: O, u: 'eva' }, { o: 'https://b.test', u: 'eva', p: '4' });
  assert.deepEqual(todas(), ['https://b.test eva 4']);
  const t = fs.readFileSync(path.join(carpeta, 'claves.json'), 'utf8');
  assert.equal(JSON.parse(t).length, 1, 'tampoco en el disco');
});
test('contraseñas: la de una cuenta es la suya, también sin usuario', () => {
  vacia();
  D.claves.guarda(O, '', 'sin');
  D.claves.guarda(O, 'ana', 'con');
  assert.equal(D.claves.abre(D.claves.una(O, '')), 'sin');
  assert.equal(D.claves.una(O, 'nadie'), undefined);
  vacia();
});
test('contraseñas: el CSV va y vuelve igual', () => {
  const l = [
    { o: O, u: 'ana', p: 'normal' },
    { o: O, u: 'con, coma', p: 'co"mi"llas,\ny salto' },
    { o: 'https://b.test:8443', u: '', p: ' espacios ' },
    { o: O, u: 'ñandú', p: '=1+1' },
  ];
  assert.deepEqual(leeCSV(escribeCSV(l)), l);
});
test('quién es: vale un minuto, y cancelar o fallar es un no', async () => {
  let hora = 1e6,
    veces = 0,
    sale = true;
  U.mandos.ahora = () => hora;
  U.mandos.sistema = {
    hay: async () => true,
    pide: async () => {
      veces++;
      if (sale instanceof Error) throw sale;
      return sale;
    },
  };
  U.deCero();
  assert.equal(await U.eres('x'), true);
  assert.equal(await U.eres('x'), true);
  assert.equal(veces, 1);
  hora += 60e3;
  sale = false;
  assert.equal(await U.eres('x'), false, 'pasado el minuto, otra vez');
  const e = console.error;
  console.error = () => {};
  sale = Error('se ha roto');
  assert.equal(await U.eres('x'), false);
  console.error = e;
  assert.equal(veces, 3);
  sale = true;
  assert.deepEqual(await Promise.all([U.eres('a'), U.eres('b')]), [true, true]);
  assert.equal(veces, 4, 'dos a la vez, una pregunta');
  U.olvida();
  sale = false;
  assert.equal(await U.eres('x'), false, 'al bloquear el equipo se acaba');
});
test('quién es: si el sistema no puede preguntar, se sabe y no se simula', async () => {
  U.mandos.sistema = { hay: async () => false, pide: () => assert.fail('no se pregunta') };
  U.deCero();
  assert.equal(await U.posible(), false);
  assert.equal(await U.eres('x'), true);
  U.mandos.sistema = {
    hay: async () => {
      throw Error('no está');
    },
  };
  U.deCero();
  assert.equal(await U.posible(), false);
  // polkit está, pero el escritorio no tiene quien pregunte.
  U.mandos.sistema = { hay: async () => true, pide: async () => null };
  U.deCero();
  assert.equal(await U.posible(), true);
  assert.equal(await U.eres('x'), true);
  assert.equal(await U.posible(), false);
});
