const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  { spawn, spawnSync } = require('node:child_process');
const I = require('./fake-electron').app('updates/install.js');
const sitio = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'poner-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
};
const guion = (f, t) => fs.writeFileSync(f, '#!/bin/sh\n' + t, { mode: 0o755 });

test('solo se instala desde dentro donde se puede', { skip: process.platform === 'win32' }, t => {
  const d = sitio(t),
    exe = path.join(d, 'Ruster.app/Contents/MacOS/Ruster');
  fs.mkdirSync(path.dirname(exe), { recursive: true });
  assert.equal(I.modo({ plataforma: 'darwin', exe }), 'mac');
  assert.equal(I.modo({ plataforma: 'darwin', exe: '/no/existe/Ruster.app/Contents/MacOS/Ruster' }), '');
  assert.equal(I.modo({ plataforma: 'linux', exe: d + '/ruster' }), '', 'otra carpeta');
  assert.equal(I.modo({ plataforma: 'win32', exe: 'C:\\x\\Ruster\\ruster.exe' }), 'windows');
  assert.equal(I.modo({ plataforma: 'win32', exe: 'C:\\x\\electron.exe' }), '', 'desde el código');
});

// El cambio en Mac, con órdenes de mentira en lugar de las suyas.
const mac = { skip: process.platform === 'win32' };
function equipo(t, { abre = 'exit 0', ditto = 'cp -R "$1" "$2"' } = {}) {
  const d = sitio(t),
    bin = d + '/bin',
    app = (n, v) => {
      fs.mkdirSync(`${n}/Contents/MacOS`, { recursive: true });
      guion(`${n}/Contents/MacOS/Ruster`, v);
    };
  fs.mkdirSync(bin);
  // Al soltarlo se vacía, como el de verdad.
  guion(
    bin + '/hdiutil',
    `if [ "$1" = attach ]; then cp -R "${d}/disco/Ruster.app" "$6/"; else rm -rf "$2/Ruster.app"; fi`,
  );
  guion(bin + '/ditto', ditto);
  guion(bin + '/open', `echo "$1" >> "${d}/abierto"; ${abre}`);
  app(d + '/disco/Ruster.app', 'nueva');
  app(d + '/apps/Ruster.app', 'vieja');
  const env = { ...process.env, PATH: bin + ':' + process.env.PATH },
    cual = n => (fs.existsSync(n) ? fs.readFileSync(n + '/Contents/MacOS/Ruster', 'utf8').split('\n')[1] : 'nada');
  return {
    d,
    env,
    ahora: d + '/apps/Ruster.app',
    nueva: d + '/apps/.Ruster-nueva.app',
    vieja: d + '/apps/.Ruster-vieja.app',
    cual,
    sh: (g, ...a) => spawnSync('/bin/sh', ['-c', g, 'ruster', ...a], { env, encoding: 'utf8' }),
  };
}
test('Mac: se saca al lado sin tocar la que hay, y se cambia al cerrarse', mac, async t => {
  const e = equipo(t),
    r = e.sh(I.MAC_SACA, 'x.dmg', e.nueva);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(e.cual(e.nueva), 'nueva');
  assert.equal(e.cual(e.ahora), 'vieja');
  const ruster = spawn('sleep', ['1']),
    p = spawn('/bin/sh', ['-c', I.MAC_CAMBIA, 'ruster', ruster.pid, e.ahora, e.nueva, e.vieja], { env: e.env });
  await new Promise(s => setTimeout(s, 500));
  assert.equal(e.cual(e.ahora), 'vieja', 'espera a que se cierre');
  await new Promise(s => p.on('close', s));
  assert.equal(e.cual(e.ahora), 'nueva');
  assert.deepEqual(fs.readdirSync(e.d + '/apps'), ['Ruster.app'], 'sin restos');
  assert.equal(fs.readFileSync(e.d + '/abierto', 'utf8').trim(), e.ahora);
});
test('Mac: de principio a fin, tal como lo llama Ruster', mac, async t => {
  const e = equipo(t),
    antes = process.env.PATH,
    ruster = spawn('sleep', ['0.5']);
  t.after(() => (process.env.PATH = antes));
  process.env.PATH = e.env.PATH;
  const x = { exe: e.ahora + '/Contents/MacOS/Ruster', pid: String(ruster.pid) },
    alCerrar = await I.prepara('mac', 'x.dmg', {}, x);
  assert.equal(e.cual(e.ahora), 'vieja');
  alCerrar();
  for (let i = 0; i < 80 && !fs.existsSync(e.d + '/abierto'); i++) await new Promise(s => setTimeout(s, 100));
  assert.equal(e.cual(e.ahora), 'nueva');
});
test('Mac: si la nueva no se abre, vuelve la que había', mac, t => {
  const e = equipo(t, { abre: 'grep -q vieja "$1/Contents/MacOS/Ruster"' });
  assert.equal(e.sh(I.MAC_SACA, 'x.dmg', e.nueva).status, 0);
  e.sh(I.MAC_CAMBIA, 999999999, e.ahora, e.nueva, e.vieja);
  assert.equal(e.cual(e.ahora), 'vieja');
  assert.equal(
    fs
      .readFileSync(e.d + '/abierto', 'utf8')
      .trim()
      .split('\n').length,
    2,
    'y se abre',
  );
});
test('Mac: si falta la nueva, se queda la que había', mac, t => {
  const e = equipo(t);
  e.sh(I.MAC_CAMBIA, 999999999, e.ahora, e.nueva, e.vieja);
  assert.equal(e.cual(e.ahora), 'vieja');
});
test('Mac: una copia a medias no vale', mac, t => {
  const e = equipo(t, { ditto: 'mkdir -p "$2/Contents"' });
  assert.notEqual(e.sh(I.MAC_SACA, 'x.dmg', e.nueva).status, 0);
  assert.equal(e.cual(e.ahora), 'vieja');
});
