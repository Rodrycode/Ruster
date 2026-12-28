const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { createHash } = require('node:crypto'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  { Readable } = require('node:stream');
const B = require('./fake-electron').app('updates/download.js');
const todo = Buffer.alloc(300000, 7),
  a = { tam: todo.length, sha256: createHash('sha256').update(todo).digest('hex') };
const sitio = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'version-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
};
/// Baja con una red de mentira y dice qué ha quedado en la carpeta.
const prueba = async (t, partes, x) => {
  const d = sitio(t),
    destino = path.join(d, 'Ruster.deb');
  let mal = null;
  await B.baja({ url: 'x', destino, a, pide: async () => Readable.from(partes()), ...x }).catch(e => (mal = e));
  return { mal, hay: fs.readdirSync(d), destino };
};
const trozos = function* (b = todo) {
  for (let i = 0; i < b.length; i += 65536) yield b.subarray(i, i + 65536);
};

test('una descarga buena', async t => {
  const van = [],
    { mal, hay, destino } = await prueba(t, trozos, { avance: n => van.push(n) });
  assert.equal(mal, null);
  assert.deepEqual(hay, ['Ruster.deb'], 'sin restos a medias');
  assert.ok(fs.readFileSync(destino).equals(todo));
  assert.equal(van.at(-1), todo.length);
});
test('una mala no deja nada, y se dice por qué', async t => {
  const otro = Buffer.from(todo);
  otro[1000] = 8;
  for (const [n, partes, dice, x] of [
    ['un byte cambiado', () => trozos(otro), /no es el que publicó/],
    ['más larga', () => [...trozos(), Buffer.from('x')], /no es el que publicó/],
    ['más corta', () => trozos(todo.subarray(0, 1000)), /se ha cortado/],
    [
      'cortada',
      async function* () {
        yield todo.subarray(0, 1000);
        throw Error('ERR_CONNECTION_RESET');
      },
      /se ha cortado/,
    ],
    [
      'sin sitio',
      async function* () {
        yield todo.subarray(0, 1000);
        throw Object.assign(Error('no space'), { code: 'ENOSPC' });
      },
      /No queda sitio/,
    ],
    [
      'parada',
      async function* () {
        yield todo.subarray(0, 1000);
        await new Promise(r => setTimeout(r, 300));
      },
      /se ha cortado/,
      { quieta: 50 },
    ],
  ]) {
    const r = await prueba(t, partes, x);
    assert.match(r.mal?.para || '', dice, n);
    assert.deepEqual(r.hay, [], n);
  }
});
test('cancelar a medias, y antes de empezar', async t => {
  const c = new AbortController(),
    r = await prueba(t, trozos, { signal: c.signal, avance: () => c.abort() });
  assert.ok(r.mal);
  assert.deepEqual(r.hay, []);
  const s = await prueba(t, trozos, { signal: c.signal });
  assert.ok(s.mal);
  assert.deepEqual(s.hay, []);
});
test('se comprueba el archivo que hay en el disco', async t => {
  const f = path.join(sitio(t), 'x');
  assert.equal(await B.vale(f, a), false, 'no está');
  fs.writeFileSync(f, todo);
  assert.equal(await B.vale(f, a), true);
  assert.equal(await B.vale(f, { ...a, tam: a.tam - 1 }), false);
  fs.appendFileSync(f, 'x');
  assert.equal(await B.vale(f, a), false, 'cambiado después');
});
test('el sitio que queda, también sin statfs', async t => {
  const d = sitio(t),
    { statfs } = fs.promises;
  t.after(() => (fs.promises.statfs = statfs));
  assert.equal(await B.cabe(d, 1), true);
  assert.equal(await B.cabe(d, 1e17), false);
  // Como en el motor de Windows 7.
  fs.promises.statfs = undefined;
  assert.equal(await B.cabe(d, 1000), true);
  assert.deepEqual(fs.readdirSync(d), [], 'suelta lo reservado');
});
test('se quita lo de otras veces', t => {
  const d = sitio(t);
  for (const n of ['a.deb', 'b.deb', 'b.deb.parte']) fs.writeFileSync(path.join(d, n), '');
  B.limpia(d, 'b.deb');
  assert.deepEqual(fs.readdirSync(d), ['b.deb']);
  B.limpia(d);
  assert.deepEqual(fs.readdirSync(d), []);
  B.limpia(path.join(d, 'no-existe'));
});
