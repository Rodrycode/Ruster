const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { spawnSync } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  vm = require('node:vm');

const entero = (t, n) => {
  assert.doesNotMatch(
    t,
    /__(YOUTUBE|MEDIOS|VISUAL|CARTELES|DISIMULO|ENLACES|PARAMETROS|LIMPIADOR|REBOTES|FRAUDE|FLOTANTE|DIRECCIONES|ESCRITO|PDF|TRADUCIR|PASSKEYS)__/,
    `${n}: falta una pieza`,
  );
  assert.doesNotThrow(() => new vm.Script(t, { filename: n }), n);
};
test('lo que se mete en las páginas sale entero y sin errores', async () => {
  const { movil, ordenador } = await import('../../scripts/inject-bundle.mjs');
  entero(ordenador(), 'preload.js');
  for (const cual of ['android', 'iphone']) for (const [n, t] of Object.entries(movil(cual))) entero(t, `${cual}/${n}`);
});

const python = ['python3', 'python'].find(p => spawnSync(p, ['--version']).status === 0);
test('la edición de Windows 7 sigue encajando', { skip: !python && 'no hay Python' }, async t => {
  const { montar } = await import('../../scripts/inject.mjs');
  montar();
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'w7-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const r = spawnSync(python, ['-I', path.join(__dirname, '../../windows7/adapt.py'), path.join(d, 'app')], {
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  entero(fs.readFileSync(path.join(d, 'app/preload.js'), 'utf8'), 'preload.js de Windows 7');
});
