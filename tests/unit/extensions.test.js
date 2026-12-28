const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  fs = require('node:fs'),
  path = require('node:path'),
  zlib = require('node:zlib');
const { app, carpeta } = require('./fake-electron.js');
const X = app('extensions/crx.js'),
  Q = app('extensions/permissions.js'),
  { quitaAnuncios } = app('extensions/ad-blockers.js');

const n32 = n => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n);
    return b;
  },
  varint = n => {
    const r = [];
    for (; n > 127; n = Math.floor(n / 128)) r.push((n % 128) | 128);
    return Buffer.from([...r, n]);
  },
  campo = (n, b) => Buffer.concat([varint(n * 8 + 2), varint(b.length), b]);
function zip(o) {
  const l = [],
    c = [];
  let donde = 0;
  for (const [n, t] of Object.entries(o)) {
    const d = Buffer.from(t),
      z = zlib.deflateRawSync(d),
      k = Buffer.from(n),
      a = Buffer.alloc(30),
      b = Buffer.alloc(46);
    a.writeUInt32LE(0x04034b50, 0);
    a.writeUInt16LE(k.length, 26);
    b.writeUInt32LE(0x02014b50, 0);
    b.writeUInt16LE(8, 10);
    b.writeUInt32LE(z.length, 20);
    b.writeUInt32LE(d.length, 24);
    b.writeUInt16LE(k.length, 28);
    b.writeUInt32LE(donde, 42);
    l.push(a, k, z);
    c.push(b, k);
    donde += 30 + k.length + z.length;
  }
  const dir = Buffer.concat(c),
    f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50, 0);
  f.writeUInt16LE(Object.keys(o).length, 10);
  f.writeUInt32LE(donde, 16);
  return Buffer.concat([...l, dir, f]);
}
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }),
  clave = publicKey.export({ type: 'spki', format: 'der' }),
  suyo = crypto.createHash('sha256').update(clave).digest().subarray(0, 16);
function crx(z, { id = suyo } = {}) {
  const f = campo(1, id),
    firma = crypto.sign('sha256', Buffer.concat([Buffer.from('CRX3 SignedData\0'), n32(f.length), f, z]), privateKey),
    h = Buffer.concat([campo(2, Buffer.concat([campo(1, clave), campo(2, firma)])), campo(10000, f)]);
  return Buffer.concat([Buffer.from('Cr24'), n32(3), n32(h.length), h, z]);
}
const M = { manifest_version: 3, name: 'x', version: '1' };

test('un paquete bueno se abre y se saca', () => {
  const p = X.abre(crx(zip({ 'manifest.json': JSON.stringify(M), 'js/a.js': 'hola', '_metadata/x': 'no' })), {
    deTienda: false,
  });
  assert.match(p.id, /^[a-p]{32}$/);
  assert.equal(p.id, X.letras(suyo));
  const d = path.join(carpeta, 'ext');
  assert.equal(X.saca(p, d).version, '1');
  assert.equal(fs.readFileSync(path.join(d, 'js/a.js'), 'utf8'), 'hola');
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'))).key, clave.toString('base64'));
  assert.ok(!fs.existsSync(path.join(d, '_metadata')));
});
test('uno tocado, de otro o que no es de la tienda, no', () => {
  const b = crx(zip({ 'manifest.json': JSON.stringify(M) }));
  assert.throws(() => X.abre(b), /Web Store/);
  for (const i of [b.length - 5, 60, 400]) {
    const c = Buffer.from(b);
    c[i] ^= 1;
    assert.throws(() => X.abre(c, { deTienda: false }), Error, String(i));
  }
  assert.throws(() => X.abre(crx(zip({}), { id: Buffer.alloc(16) }), { deTienda: false }), /quien hizo/);
  assert.throws(() => X.abre(Buffer.from('hola'), { deTienda: false }));
  assert.throws(() => X.abre(b.subarray(0, 100), { deTienda: false }));
});
test('las rutas que se salen de la carpeta no valen', () => {
  for (const n of ['../a.js', 'x/../../a', '/etc/a', 'C:/a', 'x\\..\\a'])
    assert.throws(() => X.archivos(zip({ [n]: 'x' })), /ruta/, n);
});
test('en qué webs puede actuar', () => {
  for (const [p, u, si] of [
    ['<all_urls>', 'https://a.test/', true],
    ['<all_urls>', 'ruster://claves/', false],
    ['<all_urls>', 'file:///etc/passwd', false],
    ['*://*.a.test/*', 'https://b.a.test/x', true],
    ['*://*.a.test/*', 'https://a.test/x', true],
    ['*://*.a.test/*', 'https://mala.test/', false],
    ['*://*.a.test/*', 'https://nota.test/?a.test/', false],
    ['http://a.test/*', 'https://a.test/', false],
    ['https://a.test/foo*', 'https://a.test/bar', false],
    ['*://*/*', 'http://x.test/', true],
  ])
    assert.equal(Q.casa(p, u), si, p + ' ' + u);
});
test('lo que se dice de los permisos', () => {
  const t = Q.explica({ permissions: ['storage', 'tabs', 'history'], host_permissions: ['https://*.a.test/*'] });
  assert.deepEqual(t.puede, ['Leer y cambiar lo que ves y escribes en a.test', 'Ver qué páginas tienes abiertas']);
  assert.deepEqual(t.falta, ['el historial']);
  assert.match(Q.explica({ content_scripts: [{ matches: ['*://*/*'] }] }).puede[0], /todas las webs/);
  assert.ok(Q.rechazo({ manifest_version: 2 }) && Q.rechazo({ manifest_version: 3, theme: {} }));
  assert.equal(Q.rechazo(M), '');
});
test('las que quitan anuncios se reconocen, y solo ellas', () => {
  const si = (name, m = {}, id = '') => quitaAnuncios(id, { name, ...m }),
    red = { permissions: ['declarativeNetRequest'] };
  for (const n of ['AdBlock — block ads', 'Super Ad Blocker', 'Adblock for Youtube™', 'Súper bloqueador de anuncios'])
    assert.equal(si(n, red), true, n);
  assert.equal(si('Adblock', { content_scripts: [{ matches: ['*://*.youtube.com/*'] }] }), true);
  assert.equal(si('Otro nombre', {}, 'ddkjiahejlhfcafbddmgiahcphecmpfh'), true); // uBlock Origin Lite, por su identificador.
  assert.equal(si('Adblock'), false); // Sin poder tocar las webs no es una de ellas.
  for (const n of [
    'Okta Browser Plugin', // Gestores de contraseñas, VPN y otras que piden los mismos permisos.
    'Hola VPN - Your Website Unblocker',
    'Meta Ads Data Advisor',
    'Block Site: Site Blocker & Focus Mode',
    'Popup Blocker (strict)', // Hacen algo que el escudo no.
    'Pop up blocker for Chrome™ - Poper Blocker',
    'Webmail Ad Blocker',
    'Coupert Guard - Ad blocker & Cash Back Guard',
  ])
    assert.equal(si(n, red), false, n);
});
test('una versión nueva solo pregunta si pide más', () => {
  assert.deepEqual(Q.deMas(['storage'], ['storage', 'tabs']), ['tabs']);
  assert.deepEqual(Q.deMas(['<all_urls>'], ['<all_urls>', 'https://a.test/*']), []);
  assert.deepEqual(Q.deMas(['https://a.test/*'], ['<all_urls>']), ['<all_urls>']);
  assert.deepEqual(Q.deMas(['http://*/*'], ['https://banco.test/*']), ['https://banco.test/*']);
  assert.deepEqual(Q.deMas(['http://*/*', 'https://*/*'], ['https://banco.test/*']), []);
});
