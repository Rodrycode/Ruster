const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const M = require('../../app/updates/manifest.js');
const PUBLICA = path.join(__dirname, '../../app/updates/public-key.txt');
/// Un par de usar y tirar: el de verdad no está en el repositorio.
const par = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return [publicKey.export({ format: 'der', type: 'spki' }).toString('base64'), privateKey];
};
const [PUB, PRIV] = par(),
  firma = (b, k = PRIV) => crypto.sign(null, b, k).toString('base64') + '\n',
  sha256 = 'a'.repeat(64),
  hoja = x => Buffer.from(JSON.stringify(x));

test('las versiones se comparan como números', () => {
  for (const [a, b] of [
    ['0.10.0', '0.9.0'],
    ['0.6.10', '0.6.9'],
    ['1.0.0', '0.99.99'],
    ['v0.7.0', '0.6.0'],
  ]) {
    assert.ok(M.mayor(a, b), `${a} > ${b}`);
    assert.ok(!M.mayor(b, a), `${b} no es mayor que ${a}`);
  }
  assert.ok(!M.mayor('0.6.0', '0.6.0'), 'la misma no es mayor');
  for (const v of ['', null, '1.2', '1.2.3-beta', '1.2.3.4', 'x1.2.3', '-1.2.3', {}])
    assert.ok(!M.mayor(v, '0.0.1') && !M.mayor('9.9.9', v), `«${v}» no vale`);
});

test('qué instalador toca en cada equipo', () => {
  const e = (plataforma, arq, x) => M.edicion({ plataforma, arq, ...x });
  assert.equal(e('darwin', 'arm64'), 'Mac-Chip-Apple.dmg');
  assert.equal(e('darwin', 'x64', { rosetta: true }), 'Mac-Chip-Apple.dmg', 'la de Intel en un chip Apple');
  assert.equal(e('darwin', 'x64', { rosetta: false }), 'Mac-Intel.dmg');
  assert.equal(e('win32', 'x64', { electron: '45.5.0', sistema: '10.0.22631' }), 'Windows-10-11.exe');
  assert.equal(e('win32', 'x64', { electron: '22.3.27', sistema: '6.1.7601' }), 'Windows-7.exe');
  assert.equal(e('win32', 'x64', { electron: '22.3.27', sistema: '10.0.19045' }), '', 'un Windows 7 pasado al 10');
  assert.equal(e('linux', 'x64'), 'Linux.deb');
  assert.equal(e('linux', 'arm64'), '');
  assert.equal(e('freebsd', 'x64'), '');
});

test('solo se acepta un update.json firmado, entero y de esa versión', () => {
  const x = { version: '0.7.0', archivos: [{ nombre: 'Ruster-0.7.0-Linux.deb', tam: 5, sha256 }] },
    b = hoja(x),
    k = M.claves(`# un comentario\n\n${PUB}\n`);
  assert.deepEqual(M.archivo(M.abre(b, firma(b), k), '0.7.0', 'Linux.deb'), x.archivos[0]);
  assert.throws(() => M.abre(b, firma(b), []), /firma/, 'sin clave no se acepta nada');
  assert.throws(() => M.abre(b, firma(b, par()[1]), k), /firma/, 'firmado por otro');
  assert.throws(() => M.abre(hoja({ ...x, version: '0.8.0' }), firma(b), k), /firma/, 'cambiado después');
  for (const f of ['', 'nada', '<!doctype html>', firma(b).slice(4)]) assert.throws(() => M.abre(b, f, k), /firma/);
  assert.ok(M.abre(b, firma(b), M.claves(`${par()[0]}\n${PUB}`)), 'con dos claves vale cualquiera');
  assert.throws(() => M.archivo(x, '0.8.0', 'Linux.deb'), /es de la 0\.7\.0/, 'una versión vieja puesta en otra');
  assert.throws(() => M.archivo(x, '0.7.0', 'Mac-Intel.dmg'), /no hay instalador/);
  for (const mal of [{ tam: -1 }, { tam: '5' }, { tam: 1e12 }, { sha256: 'x' }, { sha256: undefined }])
    assert.throws(
      () => M.archivo({ ...x, archivos: [{ ...x.archivos[0], ...mal }] }, '0.7.0', 'Linux.deb'),
      /entiende/,
    );
});

test('la clave pública del repositorio se entiende', () => {
  assert.ok(Array.isArray(M.claves(fs.readFileSync(PUBLICA, 'utf8'))));
  assert.throws(() => M.claves('esto no es una clave'));
  const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey;
  assert.throws(() => M.claves(rsa.export({ format: 'der', type: 'spki' }).toString('base64')), /Ed25519/);
});

test('crear la clave y firmar los instaladores, de principio a fin', async t => {
  const { creaClave } = await import('../../scripts/release-key.mjs'),
    { firma: firmaTodo } = await import('../../scripts/release-sign.mjs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'firma-')),
    suya = path.join(d, 'clave', 'privada.pem'),
    publica = path.join(d, 'publica.txt');
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.writeFileSync(publica, '# vacía\n');
  creaClave(suya, publica);
  if (process.platform !== 'win32') assert.equal(fs.statSync(suya).mode & 0o777, 0o600, 'solo la lee su dueño');
  assert.throws(() => creaClave(suya, publica), { code: 'EEXIST' }, 'no pisa la que hay');
  assert.equal(M.claves(fs.readFileSync(publica, 'utf8')).length, 1);

  await assert.rejects(firmaTodo(d, '0.7.0', suya, publica), /Faltan instaladores/);
  for (const e of M.EDICIONES) fs.writeFileSync(path.join(d, M.nombre('0.7.0', e)), e);
  await firmaTodo(d, '0.7.0', suya, publica);
  const lee = n => fs.readFileSync(path.join(d, n)),
    x = M.abre(lee('update.json'), lee('update.json.sig'), M.claves(lee('publica.txt'))),
    a = M.archivo(x, '0.7.0', 'Linux.deb');
  assert.equal(a.tam, 9);
  assert.equal(a.sha256, crypto.createHash('sha256').update('Linux.deb').digest('hex'));

  fs.rmSync(path.join(d, 'update.json'));
  creaClave(path.join(d, 'otra.pem'), path.join(d, 'otra.txt'));
  await assert.rejects(firmaTodo(d, '0.7.0', path.join(d, 'otra.pem'), publica), /no aceptaría/);
  assert.ok(!fs.existsSync(path.join(d, 'update.json')), 'con una clave que no es la pareja no deja nada');
});

test('solo se firma lo que salió de la compilación de esa etiqueta', async t => {
  const { compara, deLaEtiqueta } = await import('../../scripts/release-sign.mjs'),
    d = fs.mkdtempSync(path.join(os.tmpdir(), 'compara-')),
    [a, b] = ['borrador', 'compilado'].map(n => path.join(d, n));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  for (const c of [a, b]) {
    fs.mkdirSync(c);
    for (const e of M.EDICIONES) fs.writeFileSync(path.join(c, M.nombre('0.9.0', e)), e);
  }
  await compara(a, b, '0.9.0');
  fs.writeFileSync(path.join(a, M.nombre('0.9.0', 'Linux.deb')), 'Linux.dex');
  await assert.rejects(compara(a, b, '0.9.0'), /no es el que salió/);
  fs.rmSync(path.join(b, M.nombre('0.9.0', 'Linux.deb')));
  await assert.rejects(compara(a, b, '0.9.0'), /no guardó/);

  const x = { databaseId: 7, headBranch: 'v0.9.0', headSha: 'aaa', event: 'push', conclusion: 'success' };
  assert.equal(deLaEtiqueta([x], '0.9.0', 'aaa'), 7);
  assert.throws(() => deLaEtiqueta([x], '0.9.0', 'bbb'), /se ha movido/);
  for (const y of [{ conclusion: 'failure' }, { event: 'workflow_dispatch' }, { headBranch: 'v0.8.3' }])
    assert.throws(() => deLaEtiqueta([{ ...x, ...y }], '0.9.0', 'aaa'), /No hay una compilación/);
});

const publicada = (tag, x = {}) => ({
  tag_name: tag,
  prerelease: true,
  body: '',
  assets: M.EDICIONES.map(e => ({ name: M.nombre(tag.replace(/^v/, ''), e) })),
  ...x,
});
test('de la lista de Releases se coge la más nueva que sirva aquí', () => {
  const n = (l, ed = 'Linux.deb') => M.laNueva(l, '0.6.0', ed)?.version;
  assert.equal(n([publicada('v0.9.0'), publicada('v0.10.0'), publicada('v0.7.0')]), '0.10.0', 'da igual el orden');
  assert.equal(n([publicada('v0.6.0'), publicada('v0.5.0')]), undefined, 'ni la misma ni las de antes');
  assert.equal(n([publicada('v0.8.0', { draft: true }), publicada('v0.7.0')]), '0.7.0', 'los borradores no cuentan');
  assert.equal(n([publicada('v0.8.0', { assets: [] }), publicada('v0.7.0')]), '0.7.0', 'sin el instalador de aquí, no');
  assert.equal(
    n([publicada('v0.8.0', { assets: [] })], ''),
    '0.8.0',
    'si no hay ninguno para este equipo, avisa igual',
  );
  assert.equal(n([publicada('v0.7.0-beta'), publicada('nightly'), null, {}]), undefined);
  for (const l of [null, {}, 'x', { message: 'rate limit' }]) assert.equal(n(l), undefined, 'otra respuesta');
});
test('las novedades se enseñan como texto', () => {
  const body = '<!-- generado -->\r\n## Cambios\r\n* **Uno** en [la web](https://a.test)\r\n\r\n\r\n\r\n* <b>Dos</b>';
  assert.equal(
    M.laNueva([publicada('v0.7.0', { body })], '0.6.0', '').notas,
    'Cambios\n• Uno en la web\n\n• <b>Dos</b>',
  );
  assert.equal(M.laNueva([publicada('v0.7.0', { body: null })], '0.6.0', '').notas, '');
});
test('cuándo toca preguntar', () => {
  const HORA = 3600e3,
    t = Date.now(),
    toca = x => M.toca(x, t);
  assert.ok(toca({}), 'nunca se ha mirado');
  assert.ok(!toca({ mirado: t - 2 * HORA }), 'ya se ha mirado hoy');
  assert.ok(toca({ mirado: t - 2 * HORA, abriendo: true }), 'al abrir');
  assert.ok(!toca({ mirado: t - HORA / 2, abriendo: true }), 'al abrir, pero se acaba de mirar');
  assert.ok(toca({ mirado: t - 25 * HORA }), 'ha pasado un día');
  assert.ok(!toca({ mirado: t - 25 * HORA, intento: t - HORA / 2 }), 'acaba de fallar');
  assert.ok(toca({ mirado: t + 99 * HORA }), 'con el reloj cambiado');
});
