'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { createHash } = require('node:crypto'),
  { carpeta, app } = require('./fake-electron');
const V = path.join(__dirname, '../../app/windows/window.js');
require.cache[V] = { id: V, filename: V, loaded: true, exports: { deWC: new Map(), Ventana: {} } };
require('electron').ipcMain = { handle() {} };
const X = app('windows/pdf.js');

test('la copia nunca se propone encima de nada', () => {
  const d = path.join(carpeta, 'pdf');
  fs.mkdirSync(d);
  assert.equal(X.propone(d, 'Contrato.pdf', true), path.join(d, 'Contrato (con notas).pdf'));
  fs.writeFileSync(path.join(d, 'Contrato (con notas).pdf'), '');
  assert.equal(X.propone(d, 'Contrato.pdf', true), path.join(d, 'Contrato (con notas) (1).pdf'));
  assert.equal(path.dirname(X.propone(d, '../../../etc/x.pdf', false)), d, 'ni fuera de la carpeta');
  assert.equal(X.propone(d, '', false), path.join(d, 'documento.pdf'));
});
test('se reconoce el original aunque llegue por otro camino', () => {
  const d = path.join(carpeta, 'pdf'),
    f = path.join(d, 'a.pdf');
  fs.writeFileSync(f, 'a');
  fs.writeFileSync(path.join(d, 'b.pdf'), 'a');
  fs.linkSync(f, path.join(d, 'duro.pdf'));
  assert.ok(X.mismo(f, path.join(d, '..', 'pdf', 'a.pdf')));
  assert.ok(X.mismo(f, path.join(d, 'duro.pdf')));
  assert.ok(!X.mismo(f, path.join(d, 'b.pdf')));
  assert.ok(!X.mismo(f, path.join(d, 'nuevo.pdf')));
});
test('pdf-lib es la que publicaron sus autores', () => {
  const b = fs.readFileSync(path.join(__dirname, '../../app/pdf/pdf-lib.min.js'));
  assert.equal(
    createHash('sha256').update(b).digest('hex'),
    '278627f3a5e3efa95e77ab565f10831d3cdb9cbb617ef8388d6ff4bf962d4887',
  );
});
