'use strict';
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  { app } = require('./fake-electron'),
  D = app('storage/data.js'),
  A = app('storage/addresses.js');
const ANA = {
  etiqueta: 'Casa',
  nombre: 'Ana',
  apellidos: 'García López',
  correo: 'ana@correo.test',
  telefono: '+34 600 11 22 33',
  direccion: 'Calle Mayor 1',
  direccion2: '2.º B',
  cp: '28013',
  ciudad: 'Madrid',
  provincia: 'Madrid',
  pais: 'ES',
};
const limpia = () => {
  A.lista().forEach(x => A.quita(x.id));
};
test('datos de contacto: se guardan cifrados y no se pierden', () => {
  assert.equal(A.pon({ ...ANA, otra: 'cosa' }), '');
  const t = fs.readFileSync(A.archivo(), 'utf8');
  assert.doesNotMatch(t, /Ana|Mayor|600|28013|Casa/);
  assert.equal(fs.statSync(A.archivo()).mode & 0o777, 0o600);
  A.deCero();
  const [x] = A.lista();
  assert.equal(x.direccion, 'Calle Mayor 1');
  assert.equal(x.otra, undefined, 'solo lo conocido');
  assert.equal(A.pon({ ...x, ciudad: 'Getafe' }), '');
  assert.deepEqual(
    A.lista().map(y => y.ciudad),
    ['Getafe'],
    'se cambia la misma',
  );
  assert.match(A.pon({ pais: 'ES' }), /Escribe algún dato/);
  limpia();
});
test('datos de contacto: sin llavero ni se guardan ni se leen', () => {
  const de = D.claves.posible;
  D.claves.posible = () => false;
  A.deCero();
  assert.match(A.pon(ANA), /No hay llavero/);
  assert.deepEqual(A.lista(), []);
  D.claves.posible = de;
});
test('datos de contacto: lo que no se puede descifrar se aparta, no se pisa', () => {
  fs.writeFileSync(A.archivo(), '{"cifrado":"AAAA"}');
  A.deCero();
  const e = console.error;
  console.error = () => {};
  assert.deepEqual(A.lista(), []);
  console.error = e;
  assert.ok(fs.existsSync(A.archivo() + '.roto'));
});
test('datos de contacto: qué va en cada campo', () => {
  assert.deepEqual(A.para(ANA, ['nombre', 'cp']), { nombre: 'Ana García López', cp: '28013' });
  assert.deepEqual(A.para(ANA, ['nombre', 'apellidos']), { nombre: 'Ana', apellidos: 'García López' });
  assert.deepEqual(A.para(ANA, ['apellido1', 'apellido2']), { apellido1: 'García', apellido2: 'López' });
  assert.deepEqual(A.para({ ...ANA, apellidos: 'de la Fuente Gil' }, ['apellido1', 'apellido2']), {
    apellido1: 'de la Fuente Gil',
  });
  assert.equal(A.para(ANA, ['direccion']).direccion, 'Calle Mayor 1, 2.º B');
  assert.equal(A.para(ANA, ['direccion', 'direccion2']).direccion, 'Calle Mayor 1');
  assert.deepEqual(A.para(ANA, ['telefono-prefijo', 'telefono-local']), {
    'telefono-prefijo': '+34',
    'telefono-local': '600 11 22 33',
  });
  assert.deepEqual(A.para(ANA, ['nif', 'empresa', 'inventado']), {}, 'lo que no hay no sale');
  assert.equal(A.queRellena(['nombre', 'apellido1', 'apellido2', 'cp']), 'nombre, apellidos, código postal');
});
test('datos de contacto: qué se ofrece guardar de un formulario', () => {
  limpia();
  const f = A.deFormulario({ completo: 'Ana García López', direccion: 'C/ Sol 3', cp: '08001', 'telefono-local': '1' });
  assert.deepEqual(f, { nombre: 'Ana García López', telefono: '1', direccion: 'C/ Sol 3', cp: '08001' });
  assert.equal(A.deFormulario({ correo: 'a@b.test', completo: 'Ana' }), null, 'muy poco');
  assert.equal(A.deFormulario({ correo: { toString: null }, completo: 7 }), null);
  A.pon(ANA);
  const igual = {
    completo: 'Ana Garcia Lopez',
    direccion: 'calle mayor, 1, 2.º B',
    cp: '28013',
    telefono: '600112233',
  };
  assert.equal(A.novedad(A.deFormulario(igual)), null, 'ya está');
  const n = A.novedad(A.deFormulario({ ...igual, nif: '00000000T' }));
  assert.equal(n.id, A.lista()[0].id, 'se completa la que hay');
  assert.equal(n.nif + n.apellidos, '00000000TGarcía López');
  assert.equal(
    A.novedad(A.deFormulario({ ...igual, direccion: 'Otra 9' })).id,
    undefined,
    'otra dirección, otra ficha',
  );
  limpia();
});
