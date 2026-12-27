const { test, after } = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  { fork } = require('node:child_process');
const { app } = require('./fake-electron.js');
const M = app('sync/merge.js'),
  X = app('sync/crypto.js');

// --- el cifrado ---
test('la frase: ocho palabras, se entiende como se escriba y se nota si está mal', () => {
  for (let i = 0; i < 200; i++) {
    const s = X.nuevoSecreto(),
      f = X.escribe(s);
    assert.match(f, /^([a-z]{6} ){7}[a-z]{6}$/);
    assert.ok(X.lee(f).equals(s));
    assert.ok(X.lee(`  ${f.toUpperCase().replaceAll(' ', '\n - ')} `).equals(s));
    assert.ok(X.lee(f.replace(/a/g, 'á')).equals(s));
  }
  const f = X.escribe(Buffer.alloc(16, 7));
  for (const mal of [
    '',
    null,
    f.slice(1),
    f + ' bababa',
    f.split(' ').slice(1).join(' '),
    f.replace(/^../, x => (x === 'ba' ? 'be' : 'ba')),
  ])
    assert.equal(X.lee(mal), null, String(mal));
});
test('un archivo solo se abre entero, con su clave y con su nombre', async () => {
  const s = X.nuevoSecreto(),
    sal = X.nuevaSal(),
    k = await X.clave(s, sal),
    dato = Buffer.from('hola'.repeat(30)),
    b = X.cierra(k, sal, 'a'.repeat(16), dato);
  assert.ok(X.abre(k, 'a'.repeat(16), b).equals(dato));
  assert.ok(X.salDe(b).equals(sal));
  assert.equal((b.length - 53) % X.BLOQUE, 0, 'el tamaño no dice cuánto hay');
  assert.equal(b.includes('hola'), false);
  assert.throws(() => X.abre(k, 'b'.repeat(16), b), 'con el nombre de otro equipo');
  const otra = await X.clave(X.nuevoSecreto(), sal);
  assert.throws(() => X.abre(otra, 'a'.repeat(16), b));
  // Un bit cualquiera: la marca, la versión, la sal, el nonce, lo cifrado y el sello.
  for (const i of [0, 8, 9, 24, 25, 36, 37, 5000, b.length - 17, b.length - 16, b.length - 1]) {
    const c = Buffer.from(b);
    c[i] ^= 1;
    assert.throws(() => X.abre(k, 'a'.repeat(16), c), `byte ${i}`);
  }
  for (const n of [0, 8, 9, 36, 53, 1000, b.length - 1])
    assert.throws(() => X.abre(k, 'a'.repeat(16), b.subarray(0, n)));
  assert.throws(() => X.abre(k, 'a'.repeat(16), Buffer.concat([b, Buffer.alloc(X.BLOQUE)])));
});
test('nunca dos veces el mismo nonce, aunque se guarde lo mismo', async () => {
  const sal = X.nuevaSal(),
    k = await X.clave(X.nuevoSecreto(), sal),
    vistos = new Set();
  for (let i = 0; i < 500; i++)
    vistos.add(X.cierra(k, sal, 'x', Buffer.from('igual')).subarray(25, 37).toString('hex'));
  assert.equal(vistos.size, 500);
});
test('la clave, contra la de otra implementación', async () => {
  // python3: hashlib.scrypt(bytes(16), salt=bytes(16), n=2**17, r=8, p=1, maxmem=2**28, dklen=32)
  const k = await X.clave(Buffer.alloc(16), Buffer.alloc(16));
  assert.equal(k.toString('hex'), '26542685d1b587e3e1661c5af91f266799473c5d5ed49ba99872e6f2ed819c13');
});

// --- la unión: propiedades ---
/// Al azar, pero siempre igual: si falla, se puede repetir.
const azar = semilla => () => {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return semilla / 2147483648;
};
const EQ = ['a', 'b', 'c'].map(x => x.repeat(16)),
  clave = i => 'r:' + String(i).padStart(22, '0');
function alAzar(r) {
  const e = new Map(),
    momento = () => [Math.floor(r() * 5), Math.floor(r() * 2), EQ[Math.floor(r() * 3)]];
  for (let i = 0; i < 4; i++) {
    if (r() < 0.3) continue;
    const f = {};
    for (const n of ['_', 'titulo', 'sitio'])
      if (r() < 0.7) f[n] = [n === '_' ? ['c', 'https://x.test'] : 'v' + Math.floor(r() * 3), ...momento()];
    // Pasa por donde pasa todo lo que llega.
    const [[k, x] = []] = M.mete([[clave(i), r() < 0.4 ? momento() : 0, f]]);
    if (k) e.set(k, x);
  }
  return e;
}
const copia = e => M.mete(JSON.parse(JSON.stringify(M.saca(e)))),
  junta = (...l) => {
    const e = new Map();
    for (const x of l) M.une(e, copia(x));
    return e;
  },
  texto = e => JSON.stringify(M.saca(e).map(([k, m, f]) => [k, m, Object.entries(f).sort()]));
test('juntar da lo mismo en cualquier orden, de dos en dos y repetido', () => {
  const r = azar(1);
  for (let i = 0; i < 4000; i++) {
    const [a, b, c] = [alAzar(r), alAzar(r), alAzar(r)],
      t = texto(junta(a, b, c));
    for (const l of [
      [a, c, b],
      [b, a, c],
      [c, b, a],
      [a, b, a, c, b, c],
      [junta(a, b), c],
      [a, junta(b, c)],
      [junta(a, b, c), a],
    ])
      assert.equal(texto(junta(...l)), t);
    assert.equal(texto(copia(junta(a, b, c))), t, 'guardarlo no cambia nada');
    const e = junta(a, b, c);
    assert.equal(M.une(e, copia(a)), false, 'uno viejo no cambia nada, y se dice');
    assert.equal(texto(e), t);
  }
});
test('entre dos sitios siempre cabe otro, y el orden se respeta', () => {
  const r = azar(2);
  for (let v = 0; v < 200; v++) {
    let l = [],
      s = new Map();
    for (let i = 0; i < 60; i++) {
      const x = r();
      if (x < 0.6 || l.length < 2) l.splice(Math.floor(r() * (l.length + 1)), 0, `k${v}-${i}`);
      else if (x < 0.85) l.splice(Math.floor(r() * l.length), 0, l.splice(Math.floor(r() * l.length), 1)[0]);
      else l.splice(Math.floor(r() * l.length), 1);
      s = M.sitios(l, s);
      const t = l.map(k => s.get(k));
      assert.ok(
        t.every((x, i) => /[1-9A-Za-z]$/.test(x) && (!i || t[i - 1] < x)),
        t.join(),
      );
    }
  }
  // Siempre en el mismo hueco no crece sin fin.
  let l = ['a', 'z'],
    s = M.sitios(l, new Map());
  for (let i = 0; i < 500; i++) {
    l = [l[0], 'n' + i, ...l.slice(1)];
    s = M.sitios(l, s);
  }
  assert.ok([...s.values()].every(x => x.length <= 40));
  // Mover una solo cambia la suya.
  const de = M.sitios([...'abcdefgh'], new Map()),
    a = M.sitios([...'habcdefg'], de);
  assert.deepEqual(
    [...'abcdefgh'].filter(k => de.get(k) !== a.get(k)),
    ['h'],
  );
});
test('de un archivo solo entra lo que se entiende', () => {
  const t = [1, 0, EQ[0]],
    P = ['marcadores', 'https://x.test'],
    bien = ['r:' + 'a'.repeat(22), 0, { _: [P, ...t] }];
  assert.equal(M.mete([bien]).size, 1);
  const malo = [
    null,
    [],
    ['z:' + 'a'.repeat(22), 0, {}],
    ['__proto__', 0, { _: [P, ...t] }],
    ['r:corta', 0, { _: [P, ...t] }],
    ['r:' + 'b'.repeat(22), [1, 2], {}],
    ['r:' + 'b'.repeat(22), 0, { _: [P, 1e300, 0, EQ[0]] }],
    ['r:' + 'b'.repeat(22), 0, { _: [P, 1, 0, 'otro'] }],
    ['r:' + 'b'.repeat(22), 0, { sitio: ['../', ...t] }],
    ['r:' + 'b'.repeat(22), 0, JSON.parse('{"__proto__":["x",1,0,"aaaaaaaaaaaaaaaa"]}')],
  ];
  assert.equal(M.mete([...malo, bien]).size, 1);
  // Cada campo, solo con lo que puede llevar.
  const k = 'k:' + 'a'.repeat(22),
    raro = { toString: 1, valueOf: 1 };
  for (const [n, v] of [
    ['nombre', raro],
    ['nombre', null],
    ['t', '1'],
    ['fija', 1],
    ['n', 1.5],
    ['n', -1],
    ['v', raro],
    ['m', ['tor']],
  ])
    assert.deepEqual(Object.keys(M.mete([[k, 0, { _: ['x', ...t], [n]: [v, ...t] }]]).get(k).f), ['_'], n);
  assert.deepEqual(M.mete([[k, 0, { _: ['x', ...t], n: [37, ...t] }]]).get(k).f.n[0], 37);
  assert.equal(M.mete([['r:' + 'a'.repeat(22), 0, { _: ['x', ...t] }]]).size, 0);
  for (const x of [null, {}, 'hola']) assert.throws(() => M.mete(x));
});

// --- equipos de verdad, cada uno en su proceso ---
const abiertos = [],
  carpetas = [];
after(() => {
  for (const p of abiertos) p.kill();
  for (const c of carpetas) fs.rmSync(c, { recursive: true, force: true });
});
function equipo(reloj = 0) {
  const p = fork(path.join(__dirname, 'devices/device.js'), { env: { ...process.env, RELOJ: String(reloj) } });
  abiertos.push(p);
  let cola = Promise.resolve();
  const e = (codigo, x) =>
    (cola = cola
      .catch(() => {})
      .then(
        () =>
          new Promise((si, no) => {
            p.once('message', m => (m.mal ? no(Error(m.mal)) : si(m.r)));
            p.send({ codigo: /return/.test(codigo) ? codigo : 'return ' + codigo, x });
          }),
      ));
  e.pon = (...l) => e('for (const u of x) C.pon({ url: "https://" + u, titulo: u, a: "marcadores" }); return 1', l);
  e.ya = () => e('return S.sincroniza(true)');
  e.urls = () => e('urls()');
  e.avisos = async () => (await e('S.ficha()')).avisos.map(a => a.que).join();
  return e;
}
const comun = () => {
    const c = fs.mkdtempSync(path.join(os.tmpdir(), 'ruster-comun-'));
    carpetas.push(c);
    return c;
  },
  archivos = c =>
    fs
      .readdirSync(path.join(c, 'Ruster sincronizado'))
      .filter(n => n.endsWith('.rus'))
      .map(n => path.join(c, 'Ruster sincronizado', n));
async function grupo(...l) {
  const c = comun();
  assert.equal(await l[0]('S.activa(x)', c), '');
  const frase = await l[0]('S.frase()');
  for (const e of l.slice(1)) assert.equal(await e('return S.une(x[0], x[1])', [c, frase]), '');
  await todos(...l);
  return { c, frase };
}
const todos = async (...l) => {
  for (let i = 0; i < 3; i++) for (const e of l) await e.ya();
};

test('lo de dos equipos se junta al unirse, sin perder nada de ninguno', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test', 'dos.test');
  await a('C.nombraCarpeta(C.creaCarpeta("Cocina"), "Cocina")');
  await a(
    'return C.pon({ url: "https://tor.test", titulo: "tor", a: "marcadores", carpeta: C.carpetas()[0].id, modo: "tor", soloIcono: true })',
  );
  await a('C.crea({ nombre: "Viajes", color: "#123456" })');
  await a('D.datos().tema = "oscuro"');
  await b.pon('tres.test', 'dos.test');
  await b(
    'return C.pon({ url: "https://horno.test", titulo: "horno", a: "marcadores", carpeta: C.creaCarpeta("Cocina") })',
  );
  await b('D.claves.guarda("https://web.test", "ana", "secretisimo")');
  const { c, frase } = await grupo(a, b);
  const v = await a('ve()');
  assert.deepEqual(await b('ve()'), v);
  assert.deepEqual(
    v.map(x => x.nombre),
    ['Marcadores', 'Viajes'],
  );
  assert.deepEqual(v[0].paginas, [
    'https://uno.test uno.test',
    'https://dos.test dos.test',
    'https://tor.test tor Cocina solo tor',
    'https://tres.test tres.test',
    'https://horno.test horno Cocina',
  ]);
  assert.equal(await b('C.carpetas().length'), 1, 'la carpeta que se llama igual es la misma');
  assert.equal(await b('D.datos().tema'), 'oscuro', 'manda lo que ya había en el grupo');

  // Cambios en los dos sin verse, y a la vez.
  await a('C.titula("https://uno.test", "Primero")');
  await a('C.quita("https://dos.test", "marcadores")');
  await a('C.pon({ url: "https://tres.test", a: "marcadores", antes: "https://uno.test" })');
  await b('C.ajusta("marcadores", { color: "#abcdef" })');
  await b.pon('cuatro.test');
  await todos(a, b);
  assert.deepEqual(await b('ve()'), await a('ve()'));
  assert.deepEqual((await b('ve()'))[0].paginas, [
    'https://tres.test tres.test',
    'https://uno.test Primero',
    'https://tor.test tor Cocina solo tor',
    'https://horno.test horno Cocina',
    'https://cuatro.test cuatro.test',
  ]);
  assert.equal((await a('ve()'))[0].color, '#abcdef');

  // Quietos, no se escribe más.
  const antes = archivos(c).map(f => fs.statSync(f).mtimeMs);
  await todos(a, b);
  assert.deepEqual(
    archivos(c).map(f => fs.statSync(f).mtimeMs),
    antes,
  );

  // Qué hay dentro de verdad: nada de contraseñas, ni de lo que es de este equipo.
  const f = archivos(c)[0],
    lleno = fs.readFileSync(f),
    k = await X.clave(X.lee(frase), X.salDe(lleno)),
    claro = require('node:zlib')
      .gunzipSync(X.abre(k, path.basename(f, '.rus'), lleno))
      .toString();
  assert.match(claro, /uno\.test/);
  assert.doesNotMatch(
    claro,
    /secretisimo|web\.test|claves|passkey|proxy|permisos|carpetaTor|preguntar|"vpn|mayores|dos\.test/,
  );
});
test('una página añadida a una columna que otro borra no se pierde', async () => {
  const a = equipo(),
    b = equipo();
  await a('C.pon({ url: "https://uno.test", titulo: "uno", a: C.crea({ nombre: "Viajes" }) })');
  await grupo(a, b);
  await a('C.elimina(C.propias().at(-1).id)');
  await b('C.pon({ url: "https://nueva.test", titulo: "nueva", a: C.propias().at(-1).id })');
  await todos(a, b);
  for (const e of [a, b]) {
    assert.equal(await e.urls(), 'nueva.test');
    assert.deepEqual(await e('C.donde("https://nueva.test")'), ['marcadores']);
  }
  // Y se puede quitar: no vuelve.
  await a('C.quita("https://nueva.test", "marcadores")');
  await todos(a, b);
  assert.equal(await b.urls(), '');
  assert.equal(await a.urls(), '');
});
test('con el reloj torcido, lo último que se hace es lo que queda', async () => {
  const a = equipo(-400 * 864e5), // Un año atrás.
    b = equipo(9000 * 864e5); // Muchos años adelante.
  await a.pon('uno.test');
  await grupo(a, b);
  for (let i = 0; i < 3; i++) {
    await b('C.titula("https://uno.test", "de b " + x)', i);
    await todos(a, b);
    await a('C.titula("https://uno.test", "de a " + x)', i);
    await todos(a, b);
    assert.equal(await b('C.marcadores()[0].titulo'), 'de a ' + i);
  }
  await b('C.quita("https://uno.test", "marcadores")');
  await todos(a, b);
  assert.equal(await a.urls(), '');
  await a.pon('uno.test');
  await todos(a, b);
  assert.equal(await b.urls(), 'uno.test', 'lo borrado se puede volver a poner');
});
test('un archivo dañado, viejo, repetido o cambiado de nombre no quita nada', async t => {
  t.mock.method(console, 'error', () => {});
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test');
  await b.pon('dos.test');
  const { c } = await grupo(a, b);
  const id = await b('return JSON.parse(require("fs").readFileSync(carpeta + "/sincronizar.json")).id'),
    suyo = archivos(c).find(f => f.includes(id)),
    otro = archivos(c).find(f => f !== suyo),
    viejo = fs.readFileSync(suyo);
  await b.pon('tres.test');
  await b('C.quita("https://uno.test", "marcadores")');
  await todos(a, b);
  const nuevo = fs.readFileSync(suyo),
    queda = 'dos.test tres.test';
  assert.equal(await a.urls(), queda);
  const prueba = async (que, dato, aviso) => {
    fs.writeFileSync(suyo, dato);
    await a.ya();
    assert.equal(await a.urls(), queda, que);
    assert.equal(await a.avisos(), aviso, que);
  };
  await prueba('uno viejo', viejo, 'viejo');
  await prueba('vacío', '', 'malo');
  await prueba('a medias', nuevo.subarray(0, 40000), 'malo');
  await prueba('basura', crypto.randomBytes(80000), 'malo');
  const tocado = Buffer.from(nuevo);
  tocado[30000] ^= 1;
  await prueba('un bit', tocado, 'malo');
  await prueba('el de otro equipo con su nombre', fs.readFileSync(otro), 'frase');
  const mas = Buffer.from(nuevo);
  mas[8] = 2;
  await prueba('una versión más nueva', mas, 'nuevo');
  await prueba('otra vez el bueno', nuevo, '');
  // Lo que deja la nube cuando dos escriben a la vez, y otros archivos.
  fs.writeFileSync(suyo.replace('.rus', ' (copia en conflicto).rus'), viejo);
  fs.writeFileSync(path.join(path.dirname(suyo), 'notas.txt'), 'hola');
  await a.ya();
  assert.equal(await a.urls(), queda);
  assert.equal(await a.avisos(), '');
  // El suyo, estropeado, lo vuelve a escribir él.
  fs.writeFileSync(suyo, 'roto');
  await todos(b, a);
  assert.equal(await a.avisos(), '');
  // Y sin archivos no se borra nada en ninguna parte.
  for (const f of archivos(c)) fs.rmSync(f);
  await todos(a, b);
  assert.equal(await a.urls(), queda);
  assert.equal(await b.urls(), queda);
});
test('si la carpeta no está se avisa, no se crea, y luego se junta', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test');
  const { c } = await grupo(a, b),
    dentro = path.join(c, 'Ruster sincronizado');
  fs.renameSync(dentro, dentro + '-');
  await a.pon('dos.test');
  await a.ya();
  assert.equal(await a.avisos(), 'falta');
  assert.equal(fs.existsSync(dentro), false);
  assert.equal(await a.urls(), 'dos.test uno.test');
  await b('C.quita("https://uno.test", "marcadores")');
  await b.ya();
  fs.renameSync(dentro + '-', dentro);
  await todos(a, b);
  assert.equal(await a.urls(), 'dos.test');
  assert.equal(await b.urls(), 'dos.test');
});
test('perder los datos de un equipo no borra los de los demás', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test', 'dos.test');
  await grupo(a, b);
  // Como si datos.json se hubiera estropeado y Ruster empezara de cero.
  await b(
    'Object.assign(D.datos(), { columnas: null, paginas: [], sincronizado: undefined }); D.ya(); enciende(); return 1',
  );
  await todos(b, a);
  assert.equal(await a.urls(), 'dos.test uno.test');
  assert.equal(await b.urls(), 'dos.test uno.test');
  // O una copia de seguridad de hace tiempo.
  const copia = await b('return JSON.stringify(D.datos())');
  await b.pon('tres.test');
  await todos(b, a);
  await b('const v = JSON.parse(x); for (const k in v) D.datos()[k] = v[k]; D.ya(); enciende(); return 1', copia);
  await todos(b, a);
  assert.equal(await a.urls(), 'dos.test tres.test uno.test');
  assert.equal(await b.urls(), 'dos.test tres.test uno.test');
});
test('la carpeta de datos copiada entera a otro equipo: cada uno acaba con su archivo', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test');
  const { c } = await grupo(a);
  await a('return require("fs").cpSync(carpeta, x, { recursive: true })', await b('return carpeta'));
  await b(
    'const v = JSON.parse(require("fs").readFileSync(carpeta + "/datos.json")); for (const k in v) D.datos()[k] = v[k]; enciende(); return 1',
  );
  await a.pon('de-a.test');
  await a.ya();
  await b.pon('de-b.test');
  await todos(b, a);
  assert.equal(archivos(c).length, 2);
  assert.equal(await a.urls(), 'de-a.test de-b.test uno.test');
  assert.equal(await b.urls(), 'de-a.test de-b.test uno.test');
});
test('cambiar la frase y quitar un equipo', async () => {
  const a = equipo(),
    b = equipo(),
    d = equipo();
  await a.pon('uno.test');
  const { c, frase } = await grupo(a, b, d),
    mal = X.escribe(X.nuevoSecreto());
  assert.match(await equipo()('return S.une(x[0], x[1])', [c, mal]), /no abre/);
  assert.match(await equipo()('return S.une(x[0], x[1])', [c, 'hola']), /ocho palabras/);
  assert.match(await equipo()('return S.activa(x)', c), /ya se sincroniza/);
  const fuera = (await a('S.ficha()')).equipos.find(e => e.id).id,
    quien =
      (await b('return JSON.parse(require("fs").readFileSync(carpeta + "/sincronizar.json")).id')) === fuera ? b : d,
    sigue = quien === b ? d : b;
  await a('return S.quitaEquipo(x)', fuera);
  const nueva = await a('return S.cambiaFrase()');
  assert.notEqual(nueva, frase);
  await a.pon('secreta.test');
  await a.ya();
  await todos(quien, sigue);
  assert.equal(await quien.urls(), 'uno.test', 'el que se quitó ya no lee nada nuevo');
  assert.match(await quien.avisos(), /frase/);
  assert.match(await sigue('return S.ponFrase(x)', mal), /no abre/);
  assert.equal(await sigue('return S.ponFrase(x)', nueva), '');
  await sigue.pon('otra.test');
  await todos(sigue, a);
  assert.equal(await sigue.urls(), 'otra.test secreta.test uno.test');
  assert.equal(await a.urls(), 'otra.test secreta.test uno.test');
});
test('volver a como estaba, y recuperar lo que otro quitó de golpe', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon(...Array.from({ length: 40 }, (_, i) => `a${i}.test`));
  await b.pon('mia.test');
  await b('D.datos().tema = "claro"');
  await grupo(a, b);
  assert.equal(await b('C.marcadores().length'), 41);
  await a('C.vacia("marcadores")');
  await todos(a, b);
  assert.equal(await b.urls(), '');
  assert.ok((await b('S.ficha()')).borrado > 0);
  await b('return S.vuelve("borrado")');
  await todos(b, a);
  assert.equal(await a('C.marcadores().length'), 41, 'vuelve en todos');
  await b('return S.vuelve("antes")');
  assert.equal(await b.urls(), 'mia.test');
  assert.equal(await b('D.datos().tema'), 'claro');
  assert.equal((await b('S.ficha()')).activo, false);
  await a.ya();
  assert.equal(await a('C.marcadores().length'), 41, 'los demás no cambian');
});
test('el historial: apagado de serie, sin lo privado, y lo borrado se borra', async () => {
  const a = equipo(),
    b = equipo(),
    ve = e => e('return D.datos().historial.map(h => h.url.slice(8) + "x" + (h.n || 1)).join(" ")'),
    visita = (e, u) => e('return D.visita("https://" + x, x)', u);
  await visita(a, 'uno.test/');
  await visita(a, 'www.pornhub.com/');
  await a('D.datos().historial.unshift({ url: "https://viejo.test/", titulo: "", t: Date.now() - 200 * 864e5, n: 1 })');
  await visita(b, 'dos.test/');
  const { c } = await grupo(a, b);
  assert.equal(await ve(b), 'dos.test/x1');
  await a('S.ponHistorial(true)');
  await b('S.ponHistorial(true)');
  await todos(a, b);
  assert.equal(await ve(b), 'uno.test/x1 dos.test/x1');
  assert.equal(await ve(a), 'viejo.test/x1 uno.test/x1 dos.test/x1');
  await visita(b, 'uno.test/');
  await todos(b, a);
  assert.equal(await ve(a), 'viejo.test/x1 uno.test/x1 dos.test/x1 uno.test/x1');
  await a('D.datos().historial = D.datos().historial.filter(h => !h.url.includes("uno")); D.guardar(); return 1');
  await todos(a, b);
  assert.equal(await ve(b), 'dos.test/x1');
  // Apagarlo no lo borra en ninguna parte, y deja de estar en la carpeta.
  await a('S.ponHistorial(false)');
  await b('D.datos().alSalir = { historial: true }; D.datos().historial = []; D.guardar(); return 1');
  await todos(a, b);
  assert.equal(await ve(a), 'viejo.test/x1 dos.test/x1');
  assert.equal(archivos(c).length, 2);
});
/// SEMILLA=n para probar con otro azar.
test('tres equipos a la vez, al azar y viéndose a ratos: acaban igual', async () => {
  const relojes = [0, 5 * 36e5, -3 * 36e5],
    l = relojes.map(x => equipo(x));
  for (const [i, e] of l.entries()) await e.pon(`e${i}.test`, 'comun.test');
  await grupo(...l);
  const r = azar(+process.env.SEMILLA || 7),
    HACE = `
      const { r, n } = x, c = C.propias(), col = c[Math.floor(r[0] * c.length)].id,
        m = C.guardadas().map(p => p.url), u = m[Math.floor(r[1] * m.length)],
        q = Math.floor(r[2] * 11), ks = C.carpetas(), k = ks[Math.floor(r[3] * ks.length)];
      if (q < 3 || !u) C.pon({ url: 'https://n' + n + '.test', titulo: 'n' + n, a: col });
      else if (q === 3) C.quita(u, col);
      else if (q === 4) C.titula(u, 't' + n);
      else if (q === 5) C.pon({ url: u, a: col, antes: m[Math.floor(r[3] * m.length)] });
      else if (q === 6) C.crea({ nombre: 'c' + n });
      else if (q === 7 && n % 3 === 0) C.elimina(col);
      else if (q === 8) C.creaCarpeta('k' + (n % 4));
      else if (q === 9) C.pon({ url: u, a: 'marcadores', carpeta: k?.id || '', modo: r[0] < .5 ? 'tor' : '' });
      else if (q === 10) k && r[0] < .4 ? C.quitaCarpeta(k.id) : C.ajusta(col, { nombre: 'x' + n, orden: 'manual' });
      return 1`;
  for (let i = 0; i < 240; i++) {
    const e = l[Math.floor(r() * 3)];
    await e(HACE, { r: [r(), r(), r(), r()], n: i });
    if (r() < 0.3) await l[Math.floor(r() * 3)].ya();
  }
  await todos(...l);
  const [a, b, c] = await Promise.all(l.map(e => e('ve()')));
  assert.ok(a.flatMap(x => x.paginas).length > 10);
  assert.deepEqual(b, a);
  assert.deepEqual(c, a);
});

// --- lo que encontró la revisión ---
const conf = e => e('return JSON.parse(require("fs").readFileSync(carpeta + "/sincronizar.json"))'),
  dentroDe = c => path.join(c, 'Ruster sincronizado'),
  veinte = (p, n = 40) => Array.from({ length: n }, (_, i) => `${p}${i}.test`),
  /// Si no acaba, se dice.
  aTiempo = (p, ms) => Promise.race([p.then(() => true), new Promise(s => setTimeout(s, ms, false))]);
test('recuperar lo que otro quitó no quita lo de después, ni cambia los ajustes', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon(...veinte('a'));
  await a('C.pon({ url: "https://viaje.test", titulo: "viaje", a: C.crea({ nombre: "Viajes" }) })');
  await grupo(a, b);
  await a('C.elimina(C.propias().at(-1).id)');
  await a('C.vacia("marcadores")');
  await todos(a, b);
  await a.pon('despues-a.test', 'a3.test');
  await b.pon('despues-b.test');
  await a('D.datos().tema = "oscuro"; D.guardar(); return 1');
  await todos(a, b);
  await b('return S.vuelve("borrado")');
  await todos(b, a);
  for (const e of [a, b]) {
    const u = (await e.urls()).split(' ');
    assert.equal(u.length, 43);
    assert.ok(u.includes('despues-a.test') && u.includes('despues-b.test') && u.includes('viaje.test'));
    assert.equal(await e('C.propias().at(-1).nombre'), 'Viajes');
    assert.equal(await e('D.datos().tema'), 'oscuro');
  }
  assert.equal((await b('S.ficha()')).borrado, 0);
});
test('la copia cuenta lo quitado aunque se ponga otro tanto, y una segunda vez no pisa la primera', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon(...veinte('a', 60));
  await grupo(a, b);
  await a('C.vacia("marcadores")');
  await a.pon(...veinte('z', 50));
  await todos(a, b);
  assert.ok((await b('S.ficha()')).borrado > 0);
  for (const de of [0, 15, 30]) {
    await a('for (let i = x; i < x + 15; i++) C.quita("https://z" + i + ".test", "marcadores"); return 1', de);
    await todos(a, b);
  }
  // Pasar una de columna no es quitarla.
  await a('C.pon({ url: "https://z49.test", a: C.crea({ nombre: "Otra" }), de: "marcadores" })');
  await todos(a, b);
  await b('return S.vuelve("borrado")');
  await todos(b, a);
  assert.equal(await a('C.guardadas().length'), 110);
  assert.deepEqual((await a('C.donde("https://z49.test")')).length, 1);
});
test('un enlace en la carpeta no hace escribir en otro sitio', { skip: process.platform === 'win32' }, async () => {
  const a = equipo(),
    { c } = await grupo(a),
    d = dentroDe(c),
    victima = path.join(c, 'victima.txt'),
    { id } = await conf(a);
  fs.writeFileSync(victima, 'valioso');
  const pid = await a('return process.pid');
  for (const n of [`.${id}.${pid}.tmp`, id + '.rus.tmp']) fs.symlinkSync(victima, path.join(d, n));
  fs.rmSync(path.join(d, id + '.rus'));
  fs.symlinkSync(victima, path.join(d, id + '.rus'));
  await a.pon('uno.test');
  await a.ya();
  assert.equal(fs.readFileSync(victima, 'utf8'), 'valioso');
  assert.ok(fs.lstatSync(path.join(d, id + '.rus')).isFile(), 'el enlace se cambia por el archivo');
  assert.deepEqual(
    fs.readdirSync(d).filter(n => /^\.[0-9a-f]{24}/.test(n)),
    [],
  );
  // La propia carpeta, cambiada por un enlace a otra.
  const otra = comun();
  fs.renameSync(d, d + '-');
  fs.symlinkSync(otra, d);
  await a.pon('dos.test');
  await a.ya();
  assert.equal(await a.avisos(), 'falta');
  assert.deepEqual(fs.readdirSync(otra), []);
});
test(
  'una tubería, un aparato o una carpeta con nombre de equipo no cuelgan nada',
  { skip: process.platform === 'win32' },
  async () => {
    const a = equipo(),
      b = equipo();
    await b.pon('uno.test');
    const { c } = await grupo(a, b),
      d = dentroDe(c);
    require('node:child_process').execFileSync('mkfifo', [path.join(d, 'f'.repeat(16) + '.rus')]);
    fs.symlinkSync('/dev/zero', path.join(d, 'e'.repeat(16) + '.rus'));
    fs.mkdirSync(path.join(d, 'd'.repeat(16) + '.rus'));
    await b.pon('dos.test');
    await b.ya();
    assert.ok(await aTiempo(a.ya(), 5000));
    assert.equal(await a.urls(), 'dos.test uno.test');
    // Cambiado por una tubería justo después de mirarlo.
    const F = app('sync/folder.js'),
      f = path.join(d, 'f'.repeat(16) + '.rus'),
      ve = fs.promises.lstat;
    fs.promises.lstat = async () => ({ isFile: () => true, size: 10 });
    try {
      assert.ok(await aTiempo(assert.rejects(F.lee(f)), 3000));
    } finally {
      fs.promises.lstat = ve;
    }
  },
);
test('una carpeta que no responde no para Ruster, y luego sigue', async () => {
  const a = equipo(),
    b = equipo(),
    { c } = await grupo(a, b);
  await b(
    'const F = require(x); F.mandos.corto = F.mandos.largo = 300; return 1',
    path.join(__dirname, '../../app/sync/folder.js'),
  );
  // Ni una sola llamada de las que paran el hilo principal toca la carpeta común.
  await b(
    `const fs = require('fs'); globalThis.mal = [];
     for (const k of Object.keys(fs)) if (/Sync$/.test(k)) { const de = fs[k]; fs[k] = (...a) => { if (a.some(y => typeof y === 'string' && y.startsWith(x))) mal.push(k); return de(...a); }; }
     globalThis.de = { ...fs.promises }; for (const k of ['lstat', 'readdir', 'open']) fs.promises[k] = () => new Promise(n => (globalThis.suelta = n));
     return 1`,
    c,
  );
  await b.pon('uno.test');
  const t = Date.now();
  await b.ya();
  assert.equal(await b.avisos(), 'colgada');
  await b.pon('dos.test');
  await b.ya();
  assert.equal(await b.avisos(), 'colgada');
  assert.ok(Date.now() - t < 3000);
  assert.match(await b('return S.ponFrase(S.frase())'), /no responde/);
  await b('S.alSalir(); return 1');
  assert.deepEqual(await b('mal'), []);
  await b(
    'Object.assign(require("fs").promises, de); suelta({ isDirectory: () => true }); return new Promise(n => setTimeout(n, 50, 1))',
  );
  await todos(b, a);
  assert.equal(await a.urls(), 'dos.test uno.test');
  assert.deepEqual(await b('mal'), []);
});
test('perder el estado de un equipo no devuelve lo viejo a los demás', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test', 'dos.test');
  const { c } = await grupo(a, b);
  await a('C.titula("https://uno.test", "Nuevo de a")');
  await a('C.quita("https://dos.test", "marcadores")');
  await a('D.datos().tema = "oscuro"; D.guardar(); return 1');
  await a.ya();
  const pierde =
    'D.ya(); require("fs").rmSync(carpeta + "/sincronizar-estado.json", { force: true }); enciende(); return 1';
  await b(pierde);
  // Con la carpeta sin conectar no hay a quién preguntar: se espera.
  fs.renameSync(dentroDe(c), dentroDe(c) + '-');
  await b.ya();
  fs.renameSync(dentroDe(c) + '-', dentroDe(c));
  await todos(b, a);
  for (const e of [a, b]) {
    assert.equal(await e.urls(), 'uno.test');
    assert.equal(await e('C.marcadores()[0].titulo'), 'Nuevo de a');
    assert.equal(await e('D.datos().tema'), 'oscuro');
  }
  // Solo queda el archivo propio: también vale.
  await b('C.titula("https://uno.test", "De b")');
  await todos(b, a);
  fs.rmSync(archivos(c).find(f => !f.includes('x')) && path.join(dentroDe(c), (await conf(a)).id + '.rus'));
  await b('D.datos().paginas[0].propio = "Viejo"; return 1');
  await b(pierde);
  await b.ya();
  assert.equal(await b('C.marcadores()[0].titulo'), 'De b');
});
test('un corte al unirse deja el equipo como si no hubiera empezado', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test');
  const { c, frase } = await grupo(a);
  await b.pon('dos.test');
  const r = await b(
    `const fs = require('fs'), de = fs.renameSync; fs.renameSync = (a, f) => { if (/estado\\.json$/.test(f)) throw Error('corte'); return de(a, f); };
     const r = await S.une(x[0], x[1]); fs.renameSync = de; enciende(); return [r, S.activo(), fs.existsSync(carpeta + '/sincronizar.json')]`,
    [c, frase],
  );
  assert.ok(r[0]);
  assert.deepEqual(r.slice(1), [false, false]);
  assert.equal(archivos(c).length, 1);
});
test('poner la frase mientras salta la ronda del reloj', async () => {
  const a = equipo(),
    b = equipo();
  await b.pon('uno.test');
  const { c } = await grupo(a, b);
  const vieja = await b('S.frase()'),
    n = await a('return S.cambiaFrase()');
  await b.pon('dos.test');
  // La ronda empieza con la frase vieja mientras se comprueba la nueva, y acaba después: sus cálculos tardan más.
  await b(
    `const X = require(x[2]), de = X.clave, viejo = X.lee(x[1]).toString('hex'); let va;
     X.clave = async (s, sal) => {
       va ||= S.sincroniza();
       const r = await de(s, sal);
       if (Buffer.from(s).toString('hex') === viejo) await new Promise(n => setTimeout(n, 1500));
       return r;
     };
     await S.ponFrase(x[0]); await va; X.clave = de; return S.sincroniza(true)`,
    [n, vieja, path.join(__dirname, '../../app/sync/crypto.js')],
  );
  const { id } = await conf(b),
    f = fs.readFileSync(path.join(dentroDe(c), id + '.rus'));
  X.abre(await X.clave(X.lee(n), X.salDe(f)), id, f);
  await a.ya();
  assert.equal(await a.urls(), 'dos.test uno.test');
});
test('con el reloj en otro año no se toca el historial, y al arreglarlo se pone al día', async () => {
  const a = equipo(),
    b = equipo(),
    ve = e => e('return D.datos().historial.map(h => h.url.slice(8, -1) + new Date(h.t).getFullYear()).join(" ")'),
    visita = (e, u) => e('return D.visita("https://" + x + "/", x)', u),
    hoy = new Date().getFullYear();
  await grupo(a, b);
  await a('S.ponHistorial(true)');
  await b('S.ponHistorial(true)');
  await a(
    'D.datos().historial.push({ url: "https://muchas.test/", titulo: "m", t: Date.now(), n: 37 }); D.guardar(); return 1',
  );
  await visita(a, 'uno.test');
  await todos(a, b);
  assert.equal(await b('D.datos().historial[0].n'), 37, 'cuántas veces se ha visto');
  await visita(b, 'uno.test');
  await todos(b, a);
  const antes = await ve(b);
  await visita(a, 'tres.test');
  await a.ya();
  await b('globalThis.r = Date.now; Date.now = () => r() - 25 * 365 * 864e5; await S.sincroniza(true); return 1');
  assert.equal(await ve(b), antes);
  await b('Date.now = r; await S.sincroniza(true); return 1');
  assert.equal(await ve(b), `${antes} tres.test${hoy}`);
  await todos(b, a);
  assert.match(await ve(a), /uno\.test.*tres\.test/);
});
test('los marcadores de Acceso privado no salen, ni se pierden, ni se borran en otro', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test', 'www.pornhub.com/x', 'dos.test');
  await a('C.pon({ url: "https://www.pornhub.com/y", titulo: "y", a: C.crea({ nombre: "Otra" }) })');
  const { c, frase } = await grupo(a, b);
  assert.equal(await b.urls(), 'dos.test uno.test');
  for (const f of archivos(c)) {
    const l = fs.readFileSync(f),
      t = require('node:zlib').gunzipSync(X.abre(await X.clave(X.lee(frase), X.salDe(l)), path.basename(f, '.rus'), l));
    assert.equal(t.includes('pornhub'), false);
  }
  await b.pon('tres.test');
  await todos(b, a);
  assert.deepEqual(await a('C.marcadores().map(m => m.url.slice(8))'), [
    'uno.test',
    'www.pornhub.com/x',
    'dos.test',
    'tres.test',
  ]);
  // Una que estaba sincronizada y se mete luego en la lista: aquí se queda, y en el otro también.
  await a('D.datos().listaMayores = [{ url: "https://uno.test/", modo: "tor", cat: "" }]; D.guardar(); return 1');
  await a('C.quita("https://dos.test", "marcadores")');
  await todos(a, b);
  assert.match(await b.urls(), /uno\.test/);
  assert.match(await a.urls(), /uno\.test/);
  // La columna que la llevaba, borrada en otro: pasa a Marcadores.
  await b('C.elimina(C.propias().at(-1).id)');
  await a('D.datos().listaMayores = null; D.guardar(); return 1');
  await todos(b, a);
  assert.deepEqual(await a('C.donde("https://www.pornhub.com/y")'), ['marcadores']);
});
test('quien controla la carpeta no puede llenarla de equipos ni dejar fuera a uno', async () => {
  const a = equipo(),
    b = equipo();
  await a.pon('uno.test');
  const { c, frase } = await grupo(a, b),
    d = dentroDe(c),
    { id } = await conf(a),
    f = path.join(d, id + '.rus'),
    viejo = fs.readFileSync(f);
  // El nuestro, de hace mucho.
  await a(
    'const f = carpeta + "/sincronizar.json", fs = require("fs"); D.escribir(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), n: 5000, testigo: "t0", anterior: Array.from({ length: 200 }, (_, i) => "t" + i) })); enciende(); return 1',
  );
  for (let i = 0; i < 3; i++) {
    fs.writeFileSync(f, viejo);
    await a.ya();
    assert.equal(await a.avisos(), 'viejo');
  }
  assert.equal((await conf(a)).id, id);
  assert.equal(archivos(c).length, 2);
  // Relleno que va delante por nombre, uno de ellos con buena pinta.
  const relleno = i => path.join(d, String(i).padStart(16, '0') + '.rus');
  for (let i = 0; i < 80; i++) fs.writeFileSync(relleno(i), 'x');
  for (let i = 0; i < 5; i++)
    fs.writeFileSync(relleno(i), X.cierra(crypto.randomBytes(32), X.nuevaSal(), 'x', Buffer.from('x')));
  await a.pon('nuevo.test');
  await todos(a, b);
  assert.equal(await b.urls(), 'nuevo.test uno.test');
  const e = equipo();
  await e.pon('tercero.test');
  assert.equal(await e('return S.une(x[0], x[1])', [c, frase]), '');
  for (let i = 0; i < 6; i++) await todos(a);
  assert.match(await a.urls(), /tercero/, 'uno nuevo acaba entrando');
  assert.ok((await a('S.ficha()')).avisos.length <= 3);
  assert.ok(JSON.stringify(await conf(a)).length < 12000, 'el relleno no se apunta');
});
test('si un archivo se va y vuelve más viejo, se dice', async () => {
  const a = equipo(),
    b = equipo();
  await b.pon('uno.test');
  const { c } = await grupo(a, b),
    f = path.join(dentroDe(c), (await conf(b)).id + '.rus'),
    viejo = fs.readFileSync(f);
  await b.pon('dos.test');
  await todos(b, a);
  fs.rmSync(f);
  await a.ya();
  assert.equal((await a('S.ficha()')).equipos.length, 0);
  fs.writeFileSync(f, viejo);
  await a.ya();
  assert.equal(await a.avisos(), 'viejo');
  assert.equal(await a.urls(), 'dos.test uno.test');
});
test('una dirección torcida no entra ni a mano ni de otro equipo', async () => {
  const a = equipo();
  await a.pon('uno.test');
  assert.equal(await a('C.pon({ url: "http://[", titulo: "x", a: "marcadores" })'), false);
  const { c, frase } = await grupo(a),
    f = archivos(c)[0],
    b = fs.readFileSync(f),
    sec = X.lee(frase),
    zlib = require('node:zlib'),
    j = JSON.parse(zlib.gunzipSync(X.abre(await X.clave(sec, X.salDe(b)), path.basename(f, '.rus'), b))),
    id = 'e'.repeat(16),
    t = [Date.now(), 0, id],
    g = Buffer.from(j.grupo, 'base64'),
    raro = { toString: 1, valueOf: 1 },
    u = ['marcadores', 'http://['],
    sal = X.nuevaSal();
  j.estado = [
    [X.nombra(g, 'r', ...u), 0, { _: [u, ...t], sitio: ['V', ...t] }],
    [X.nombra(g, 'k', 'carp'), 0, { _: ['carp', ...t], nombre: [raro, ...t] }],
    [X.nombra(g, 'c', 'col'), 0, { _: ['col', ...t], tipo: ['propia', ...t], nombre: [raro, ...t] }],
  ];
  fs.writeFileSync(
    path.join(dentroDe(c), id + '.rus'),
    X.cierra(await X.clave(sec, sal), sal, id, zlib.gzipSync(JSON.stringify({ ...j, n: 1, testigo: 'x' }))),
  );
  await a.ya();
  assert.equal(await a.avisos(), '');
  assert.equal(await a.urls(), 'uno.test');
  assert.equal(await a('D.sugerencias("http").length'), 1);
});
