const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');
const L = app('reading/list.js'),
  D = app('storage/data.js');
const U = 'https://diario.test/noticia',
  A = {
    url: U,
    titulo: 'T',
    minutos: 3,
    cuerpo: [
      ['p', null, ['Una frase cualquiera para que haya artículo. '.repeat(4)]],
      ['figure', null, [['img', { src: 'https://diario.test/a.png' }, []]]],
      ['img', { src: 'https://diario.test/b.svg' }, []],
      ['img', { src: 'https://anuncios.test/c.png' }, []],
    ],
  },
  archivos = () => fs.readdirSync(path.join(carpeta, 'lecturas'));

test('se guarda, se marca y se quita', () => {
  assert.equal(L.guarda(U + '#comentarios', 'Noticia'), true);
  assert.equal(L.busca(U).titulo, 'Noticia');
  assert.equal(L.articulo(U), null, 'aún sin artículo');
  L.guardaArticulo(U, A);
  assert.equal(L.articulo(U).cuerpo.length, 4);
  if (process.platform !== 'win32') {
    const f = path.join(carpeta, 'lecturas', archivos()[0]);
    assert.equal(fs.statSync(f).mode & 0o777, 0o600);
    assert.ok(!f.includes('diario'), 'el nombre no dice qué web es');
  }
  L.marca(U, true);
  assert.equal(L.busca(U).leida, true);
  L.guarda(U, 'Otra vez');
  assert.deepEqual([L.lista().length, L.busca(U).leida, L.busca(U).articulo], [1, false, true]);
  L.quita(U);
  assert.deepEqual([L.lista().length, archivos().length], [0, 0]);
  assert.equal(L.guardaArticulo(U, A), false, 'si se quita mientras bajan las imágenes, no vuelve');
});
test('solo webs, y nunca las de Acceso privado', () => {
  for (const u of ['ruster://ajustes/', 'file:///etc/passwd', 'javascript:alert(1)', 'about:blank'])
    assert.equal(L.guarda(u, 'x'), false, u);
  D.datos().listaMayores = [{ url: 'https://secreta.test/', modo: 'tor' }];
  assert.equal(L.guarda('https://secreta.test/x', 'x'), false);
  L.guarda(U, 'x');
  D.datos().listaMayores = [{ url: 'https://diario.test/', modo: 'tor' }];
  D.olvidaReservadas();
  assert.equal(L.lista().length, 0, 'al añadirla a esa lista, sale de esta');
  D.datos().listaMayores = null;
});
test('lo que haya en el archivo se vuelve a limpiar', () => {
  L.guarda(U, 'x');
  L.guardaArticulo(U, { ...A, cuerpo: [...A.cuerpo, ['script', {}, ['x']], ['a', { href: 'javascript:x' }, ['y']]] });
  assert.doesNotMatch(JSON.stringify(L.articulo(U)), /script/);
  fs.writeFileSync(path.join(carpeta, 'lecturas', archivos()[0]), '{roto');
  assert.equal(L.articulo(U), null);
});
test('las imágenes van dentro, menos las que no convienen', async () => {
  const pedidas = [],
    trae = async u => {
      pedidas.push(u);
      if (/anuncios/.test(u)) return null; // La corta el escudo.
      const t = u.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
      return new Response(Buffer.from('foto'), { headers: { 'content-type': t } });
    };
  const c = await L.conFotos(A, trae),
    s = JSON.stringify(c);
  assert.match(s, /data:image\/png;base64,Zm90bw==/);
  assert.match(s, /b\.svg/);
  assert.equal(A.cuerpo[1][2][0][1].src, 'https://diario.test/a.png', 'el de antes no cambia');
  assert.equal(pedidas.length, 3);
  const falla = await L.conFotos(A, async () => {
    throw Error('sin red');
  });
  assert.deepEqual(falla, A);
  const grande = await L.conFotos(
    A,
    async () => new Response(Buffer.alloc(L.FOTOS.una + 1), { headers: { 'content-type': 'image/png' } }),
  );
  assert.deepEqual(grande, A);
});
test('cuando se llena se van las leídas', () => {
  D.datos().leerLuego = [];
  for (let i = 0; i <= L.TOPE; i++) {
    L.guarda(`https://w.test/${i}`, 'x');
    if (i === 7) L.marca('https://w.test/7', true);
  }
  assert.equal(L.lista().length, L.TOPE);
  assert.equal(L.busca('https://w.test/7'), undefined);
  assert.ok(L.busca('https://w.test/0'));
});
