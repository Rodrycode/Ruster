// Un Tor de mentira que no pasa del 4 % mientras recuerde su punto de entrada, como el de verdad cuando se atasca.
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { carpeta, app } = require('./fake-electron');
const T = app('network/tor.js'),
  VERSION = /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../../app/network/tor.js'), 'utf8'))[1];

const pon = guion => {
  const dir = path.join(carpeta, 'tor', VERSION);
  fs.mkdirSync(path.join(dir, 'tor'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'listo'), '');
  fs.writeFileSync(path.join(dir, 'tor', 'tor'), '#!/bin/sh\n' + guion, { mode: 0o755 });
  const datos = path.join(carpeta, 'tor', 'prueba');
  fs.mkdirSync(datos, { recursive: true });
  fs.writeFileSync(path.join(datos, 'state'), 'Guard malo');
  fs.writeFileSync(path.join(datos, 'veces'), '');
  return datos;
};
const INICIO = `while [ "$1" != --DataDirectory ]; do shift; done; D="$2"; echo x >> "$D/veces"
echo 'Opened Socks listener connection (ready) on 127.0.0.1:4321'; echo 'Bootstrapped 4% (conn)'\n`,
  veces = d => fs.readFileSync(path.join(d, 'veces'), 'utf8').trim().split('\n').length;

test(
  'atascado al principio, olvida su entrada y conecta con otra',
  { skip: process.platform === 'win32' },
  async () => {
    T.mandos.atasco = 400;
    // Al cerrarse vuelve a guardar su entrada, como el de verdad.
    const d = pon(
      INICIO +
        `if [ -f "$D/state" ]; then trap 'echo malo > "$D/state"; exit 0' TERM; while :; do sleep 0.05; done; fi
echo 'Bootstrapped 100% (done)'; exec sleep 20\n`,
    );
    const nacidos = [],
      r = await T.aparte('prueba', [], { nace: p => nacidos.push(p) });
    assert.equal(r.socks, 4321);
    assert.equal(veces(d), 2);
    assert.equal(nacidos.length, 2, 'quien lo pide sabe cuál es el de ahora');
    r.proceso.kill();
  },
);
test(
  'si ya ha hablado con alguien, no se toca aunque vaya despacio',
  { skip: process.platform === 'win32' },
  async () => {
    T.mandos.atasco = 300;
    const d = pon(
      INICIO + `echo 'Bootstrapped 30% (loading)'; sleep 1; echo 'Bootstrapped 100% (done)'; exec sleep 20\n`,
    );
    const r = await T.aparte('prueba', []);
    assert.equal(veces(d), 1);
    assert.ok(fs.existsSync(path.join(d, 'state')));
    r.proceso.kill();
  },
);
test('si lo cierra quien lo pidió, no se vuelve a abrir', { skip: process.platform === 'win32' }, async () => {
  T.mandos.atasco = 5000;
  const d = pon(INICIO + 'exec sleep 20\n');
  await assert.rejects(T.aparte('prueba', [], { nace: p => setTimeout(() => p.kill(), 200) }), /se ha cerrado/);
  assert.equal(veces(d), 1);
});
