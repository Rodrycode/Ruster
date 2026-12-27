// Un yt-dlp de mentira que apunta con qué le llaman: los vídeos nunca salen por otro sitio que el que toca.
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { carpeta, app } = require('./fake-electron');
process.resourcesPath ||= carpeta;
const D = app('storage/data.js'),
  N = app('network/vpn.js'),
  P = app('network/proxy.js'),
  B = app('downloads/media-download.js');
const dir = path.join(carpeta, '.local/share/ruster/herramientas'),
  diario = path.join(carpeta, 'diario'),
  lee = () =>
    fs
      .readFileSync(diario, 'utf8')
      .trim()
      .split('\n')
      .map(x => JSON.parse(x)),
  proxys = a => a.flatMap((x, i) => (x === '--proxy' ? [a[i + 1]] : [])),
  dor = t => new Promise(z => setTimeout(z, t));
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(
  path.join(dir, 'yt-dlp'),
  `import sys, json, time, os
a = sys.argv[1:]
open(${JSON.stringify(diario)}, 'a').write(json.dumps(a) + '\\n')
if '-U' in a: sys.exit(0)
if 'lento' in a[-1] and '--proxy' not in a: time.sleep(30)
open(os.path.join(a[a.index('-P') + 1], 'x.mp4'), 'w').write('x')
`,
);
const nada = { skip: process.platform !== 'linux' };
let puerto = 4000;
N.mandos.abre = async (_, __, { nace }) => {
  const p = Object.assign(new (require('node:events'))(), { kill() {} });
  nace(p);
  await dor(150);
  return { proceso: p, socks: ++puerto };
};

test('sin VPN, sin nada añadido', nada, async () => {
  await B.bajar('https://a.test/v', {}, false, () => {}).promesa;
  const l = lee();
  assert.equal(l.length, 2);
  for (const a of l) assert.ok(!a.includes('--proxy') && !a.includes('--downloader-args'));
});
test('si se enciende a medias, se corta y empieza otra vez por ella', nada, async () => {
  fs.writeFileSync(diario, '');
  const b = B.bajar('https://a.test/lento', {}, false, () => {});
  while (!fs.readFileSync(diario, 'utf8').includes('lento')) await dor(20);
  await N.pon('dk');
  await b.promesa;
  const l = lee().filter(a => /lento/.test(a.at(-1)));
  assert.equal(l.length, 2);
  assert.deepEqual(proxys(l[1]), ['socks5h://127.0.0.1:' + puerto], 'espera a que haya conectado');
  assert.equal(l[1][l[1].indexOf('--downloader-args') + 1], 'ffmpeg_i:-protocol_whitelist file,crypto,data,pipe');
});
test('en una ventana con Tor, hasta la actualización va por Tor', nada, async () => {
  fs.writeFileSync(diario, '');
  await N.pon('');
  fs.rmSync(path.join(dir, 'yt-dlp.fecha'), { force: true });
  await B.bajar('https://a.test/v', {}, 'socks5h://127.0.0.1:9', () => {}).promesa;
  const l = lee();
  assert.ok(l[0].includes('-U'));
  for (const a of l) {
    assert.equal(proxys(a).at(-1), 'socks5h://127.0.0.1:9');
    assert.ok(a.includes('--downloader-args'));
  }
});
test('cancelar no lo vuelve a empezar', nada, async () => {
  fs.writeFileSync(diario, '');
  const b = B.bajar('https://a.test/lento', {}, false, () => {});
  while (!fs.readFileSync(diario, 'utf8').includes('lento')) await dor(20);
  b.cancela();
  await assert.rejects(b.promesa, /Cancelada/);
  assert.equal(lee().filter(a => /lento/.test(a.at(-1))).length, 1);
  assert.equal(P.descargas(), '');
  assert.ok(D);
});
