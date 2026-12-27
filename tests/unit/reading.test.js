const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  fs = require('node:fs'),
  path = require('node:path');
const { app } = require('./fake-electron.js');
const { limpia } = app('reading/article.js'),
  { deLectura, original } = app('reading/address.js'),
  { deFiar } = app('windows/shared.js'),
  { paginaDe } = app('shield/request-page.js'),
  { interna } = app('pages/serve.js');
const U = 'https://diario.test/noticia',
  LARGO = 'Una frase cualquiera para que haya artículo. '.repeat(5),
  con = (...cuerpo) => limpia({ titulo: 'T', cuerpo: [['p', {}, [LARGO]], ...cuerpo] }, U)?.cuerpo.slice(1),
  plano = x => JSON.stringify(x);

test('pasa lo que es de un artículo', () => {
  const a = limpia(
    {
      titulo: '  Un \n título ',
      autor: 'Ana',
      lang: 'es-ES',
      cuerpo: [
        ['h2', {}, ['Parte']],
        ['p', { class: 'x', id: 'body', style: 'position:fixed' }, [LARGO, ['a', { href: '/otra' }, ['enlace']]]],
        ['img', { src: 'foto.jpg', alt: 'Foto', width: '600', height: '10%' }, []],
        ['table', {}, [['tr', {}, [['td', { colspan: '2' }, ['a']]]]]],
      ],
    },
    U,
  );
  assert.equal(a.titulo, 'Un título');
  assert.equal(a.minutos, 1);
  assert.deepEqual(a.cuerpo[1], ['p', null, [LARGO, ['a', { href: 'https://diario.test/otra' }, ['enlace']]]]);
  assert.deepEqual(a.cuerpo[2], ['img', { src: 'https://diario.test/foto.jpg', alt: 'Foto', width: 600 }, []]);
  assert.deepEqual(a.cuerpo[3][2][0][2][0], ['td', { colspan: 2 }, ['a']]);
});
test('nada que se ejecute ni que pida cosas', () => {
  for (const e of 'script style object embed applet form input button textarea select svg link meta base template frame'.split(
    ' ',
  ))
    assert.deepEqual(con([e, { src: 'https://m.test/x', href: 'https://m.test/x' }, ['alert(1)']]), [], e);
  // Mayúsculas y nombres raros.
  assert.deepEqual(con(['SCRIPT', {}, ['alert(1)']]), []);
  assert.deepEqual(con(['ScRiPt', {}, ['x']], ['iframe', { src: 'javascript:alert(1)' }, []]), []);
  // Lo desconocido se queda en su texto.
  assert.deepEqual(con(['x-cosa', { onclick: 'alert(1)' }, ['texto']]), ['texto']);
  assert.deepEqual(con(['script\n', {}, ['x']], ['__proto__', {}, ['y']], ['constructor', {}, ['z']]), ['x', 'y', 'z']);
  const t = plano(
    con(['p', { onclick: 'a()', onerror: 'b()', style: 'c', srcdoc: 'd', id: 'e', name: 'f', class: 'g' }, ['h']]),
  );
  assert.equal(t, '[["p",null,["h"]]]');
});
test('enlaces e imágenes, solo de la web', () => {
  for (const u of [
    'javascript:alert(1)',
    ' \tjava\nscript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    'file:///etc/passwd',
    'ruster://ajustes/',
    'chrome://settings',
    'blob:https://diario.test/x',
    'view-source:https://diario.test/',
    'ruster-pieza://x/',
  ]) {
    assert.deepEqual(con(['a', { href: u }, ['x']]), ['x'], u);
    assert.deepEqual(con(['img', { src: u }, []]), [], u);
  }
  assert.equal(con(['a', { href: 'mailto:a@b.test' }, ['x']])[0][1].href, 'mailto:a@b.test');
  assert.equal(con(['a', { href: 'https://tu:clave@m.test/' }, ['x']])[0][1].href, 'https://m.test/');
  assert.deepEqual(con(['img', { src: 'data:image/svg+xml;base64,PHN2Zz4=' }, []]), []);
  assert.equal(con(['img', { src: 'data:image/png;base64,iVBORw0=' }, []]).length, 1);
  // Las de contar visitas.
  assert.deepEqual(con(['img', { src: 'https://m.test/p.gif', width: '1', height: '1' }, []]), []);
  assert.deepEqual(con(['iframe', { src: 'https://www.video.test/embed/1' }, []]), [
    ['p', null, [['a', { href: 'https://www.video.test/embed/1' }, ['Vídeo en video.test']]]],
  ]);
});
test('un artículo de Internet no toca los aparatos de casa', () => {
  for (const h of [
    '192.168.1.1',
    '127.0.0.1:8080',
    'localhost',
    '2130706433',
    '0x7f.1',
    '[::1]',
    'router.lan',
    '0.0.0.0',
  ])
    assert.deepEqual(con(['img', { src: `http://${h}/reinicia` }, []]), [], h);
  const a = limpia({ cuerpo: [LARGO, ['img', { src: '/f.png' }, []]] }, 'http://192.168.1.5/blog');
  assert.equal(a.cuerpo[1][1].src, 'http://192.168.1.5/f.png');
});
test('lo que no tiene la forma que toca no rompe nada', () => {
  for (const x of [null, 1, 'x', {}, { cuerpo: 'x' }, { cuerpo: [[]] }, { cuerpo: [null, 5, {}, [1, 2, 3]] }])
    assert.equal(limpia(x, U), null);
  assert.equal(limpia({ cuerpo: [LARGO] }, 'ruster://ajustes/'), null);
  assert.deepEqual(con(['a', { href: { toString: () => 'x' } }, ['y']], ['ol', { start: '1e9' }, []], ['p', 7, 'z']), [
    'y',
    ['ol', null, []],
    ['p', null, []],
  ]);
  const a = limpia({ titulo: { x: 1 }, autor: ['b'], lang: '"><script>', dir: 'x', cuerpo: [LARGO] }, U);
  assert.deepEqual([a.titulo, a.autor, a.lang, a.dir], ['diario.test', '', '', '']);
  // Los signos que dan la vuelta al texto hacen pasar una dirección por otra.
  assert.equal(limpia({ titulo: 'a\u202eb', cuerpo: [LARGO] }, U).titulo, 'a b');
});
test('lo enorme se corta, y se dice', () => {
  let hondo = ['p', {}, [LARGO]];
  for (let i = 0; i < 3000; i++) hondo = ['div', {}, [hondo]];
  assert.equal(limpia({ cuerpo: [LARGO, hondo] }, U).cortado, true);
  const ancho = limpia({ cuerpo: Array.from({ length: 70000 }, () => 'palabra ') }, U);
  assert.equal(ancho.cortado, true);
  assert.equal(limpia({ cuerpo: [LARGO] }, U).cortado, false);
});
test('la dirección de lectura solo lleva dentro la de una web', () => {
  assert.equal(original(deLectura(U + '?a=1&b=2#c')), U + '?a=1&b=2#c');
  for (const x of ['javascript:alert(1)', 'ruster://ajustes/', 'file:///x', ''])
    assert.equal(original(deLectura(x)), '', x);
  assert.equal(original('ruster://ajustes/?u=' + encodeURIComponent(U)), '');
  assert.equal(paginaDe(deLectura(U), null, ''), U, 'el escudo la trata como a su web');
});
test('la página de lectura no es de fiar y su política no deja correr nada', async () => {
  assert.equal(deFiar(deLectura(U)), false);
  assert.equal(deFiar('ruster://ajustes/'), true);
  const una = interna({ url: deLectura(U) }),
    otra = interna({ url: deLectura(U) }),
    p = una.headers.get('content-security-policy'),
    clave = /'nonce-([^']+)'/.exec(p)[1];
  assert.doesNotMatch(p, /unsafe/);
  assert.match(p, /default-src 'none'.*trusted-types 'none'/);
  assert.notEqual(p, otra.headers.get('content-security-policy'), 'la clave cambia cada vez');
  const t = await una.text();
  // Los de Ruster, todos con la clave: los textos, la función que los lee y el de la página. Ninguno sin ella ni con nada más.
  assert.ok(t.includes(`<script nonce="${clave}">`));
  assert.equal(t.replaceAll(`<script nonce="${clave}">`, '').match(/<script/g), null);
  assert.match(interna({ url: 'ruster://ajustes/' }).headers.get('content-security-policy'), /img-src data:;/);
});
test('Readability es la de Mozilla, sin tocar', () => {
  const huella = n =>
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(__dirname, '../../app/reading/readability', n)))
      .digest('hex');
  assert.equal(huella('Readability.js'), '34dcab3d0832d0019f02990eed6b6124e029e8c32b9f0c6f2550544ff8dff174');
  assert.equal(huella('Readability-readerable.js'), 'a98d28805804c1986ceed470678a3f409f150ee7f1d227f8c8239c005d21de65');
});
