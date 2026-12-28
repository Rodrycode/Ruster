const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { execFileSync, spawnSync } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { MAC_SACA } = require('./fake-electron').app('updates/install.js');

/// Con el hdiutil de verdad: Finder abre imágenes que él rechaza, y así se publicó una que Ruster no podía instalar.
test('el .dmg que se empaqueta lo abre el guion que actualiza Ruster', { skip: process.platform !== 'darwin' }, t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dmg-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const dentro = d + '/disco/Ruster.app/Contents/MacOS';
  fs.mkdirSync(dentro, { recursive: true });
  fs.writeFileSync(dentro + '/Ruster', 'nueva', { mode: 0o755 });
  execFileSync('hdiutil', ['makehybrid', '-quiet', '-iso', '-joliet', '-o', d + '/x.iso', d + '/disco']);
  execFileSync('python3', ['-I', path.join(__dirname, '../../packaging/udif.py'), d + '/x.iso', d + '/x.dmg']);
  const r = spawnSync('/bin/sh', ['-c', MAC_SACA, 'ruster', d + '/x.dmg', d + '/nueva.app'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.readFileSync(d + '/nueva.app/Contents/MacOS/Ruster', 'utf8'), 'nueva');
});
