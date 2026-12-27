const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { spawnSync } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');

test('al empaquetar se cierran las puertas que sobran', { skip: process.platform !== 'linux' }, t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fusibles-')),
    f = path.join(d, 'x');
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const pasa = (fusibles, ...a) => {
    fs.writeFileSync(
      f,
      'antes dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX\x01' + String.fromCharCode(fusibles.length) + fusibles + 'despues',
    );
    const r = spawnSync('python3', ['-I', path.join(__dirname, '../../packaging/fuses.py'), f, ...a]);
    assert.equal(r.status, 0, String(r.stderr));
    return fs.readFileSync(f, 'latin1').slice(-7 - fusibles.length, -7);
  };
  assert.equal(pasa('101100011'), '000000001');
  assert.equal(pasa('101100011', '--node'), '100000001', 'en Linux hace falta usarlo como Node');
  assert.equal(pasa('10110'), '00000', 'el de Windows 7 tiene menos');
});
