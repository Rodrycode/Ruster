const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process');
const { app, carpeta } = require('./fake-electron.js');
const E = require('electron').app,
  P = app('profiles/profiles.js'),
  K = app('profiles/locks.js'),
  I = app('profiles/badge.js');
const LISTA = path.join(carpeta, 'perfiles', 'lista.json'),
  ID = /^[0-9a-f]{12}$/;
let puesta;
Object.assign(E, {
  setPath: (_, x) => (puesta = x),
  setDesktopName() {},
  setAppUserModelId() {},
  commandLine: { hasSwitch: () => false },
  getAppPath: () => '/app',
  exit() {},
});
/// Elige como si Ruster se acabara de abrir con esas órdenes. Devuelve la carpeta que ha puesto, o nada si es la de siempre.
const elige = (...a) => {
  puesta = undefined;
  P.elige(['ruster', ...a]);
  return puesta;
};

test('sin perfiles no se crea ni se mueve nada', () => {
  assert.equal(elige(), undefined);
  assert.equal(elige('https://a.test/'), undefined);
  assert.equal(P.hay(), false);
  assert.equal(P.este(), null);
  P.usado();
  P.limpia();
  P.apuntaReabrir(['']);
  assert.deepEqual(fs.readdirSync(carpeta), []);
});
test('uno nuevo va en su carpeta, con un identificador que no sale del nombre', () => {
  const id = P.crea({ nombre: '../../Trabajo\n x', color: 'red', icono: '👩‍💻resto' });
  assert.match(id, ID);
  assert.equal(P.datosDe(id).nombre, '../../Trabajo x');
  assert.ok(P.COLORES.includes(P.datosDe(id).color));
  assert.equal(P.datosDe(id).icono, '👩‍💻', 'un emoji entero');
  assert.equal(P.crea({ nombre: '  ' }), '');
  assert.equal(elige('--perfil=' + id), path.join(carpeta, 'perfiles', id));
  assert.equal(P.actual(), id);
  assert.equal(P.raiz(), carpeta, 'lo común sigue en la del principal');
  assert.equal(P.este().nombre, '../../Trabajo x');
  if (process.platform !== 'win32') assert.equal(fs.statSync(P.carpeta(id)).mode & 0o777, 0o700);
  elige();
});
test('con uno que no existe no se abre el de otro', t => {
  const sale = t.mock.method(process, 'exit', () => {
    throw Error('sale');
  });
  t.mock.method(console, 'error', () => {});
  for (const x of ['ffffffffffff', '..', '../x', '', 'Trabajo']) assert.throws(() => elige('--perfil=' + x), /sale/, x);
  assert.equal(sale.mock.callCount(), 5);
  assert.equal(puesta, undefined);
});
test('los enlaces, al último usado o al que se elija; sin enlace, el principal', () => {
  const [a] = P.todos().slice(1),
    b = P.crea({ nombre: 'Personal' }),
    en = id => path.join(carpeta, 'perfiles', id);
  elige('--perfil=' + a.id);
  P.usado();
  assert.equal(elige('https://a.test/'), en(a.id));
  assert.equal(elige('--tor', 'magnet:?xt=1'), en(a.id));
  assert.equal(elige(), undefined);
  assert.equal(elige('--incognito'), undefined);
  assert.equal(elige('--app=whatsapp', 'https://a.test/'), undefined);
  assert.equal(elige('--perfil=principal', 'https://a.test/'), undefined);
  P.ponEnlaces(b);
  assert.equal(elige('https://a.test/'), en(b));
  P.ponEnlaces('principal');
  assert.equal(elige('https://a.test/'), undefined);
  P.ponEnlaces('../otro');
  assert.equal(P.enlaces(), 'principal');
  P.ponEnlaces('');
  elige();
});
test('al actualizar vuelven los que estaban abiertos, una sola vez', t => {
  const [, a, b] = P.todos().map(p => p.id),
    l = t.mock.method(P.mandos, 'spawn', () => ({ on: () => ({ unref() {} }) }));
  P.apuntaReabrir([a, '', b]);
  assert.equal(elige(), path.join(carpeta, 'perfiles', a));
  P.abrePendientes();
  assert.deepEqual(
    l.mock.calls.map(c => c.arguments[1].at(-1)),
    ['--perfil=principal', '--perfil=' + b],
  );
  assert.equal('CHROME_DESKTOP' in l.mock.calls[0].arguments[2].env, false);
  assert.equal(elige(), undefined);
});
test('si la lista se estropea, los perfiles siguen ahí', () => {
  const antes = P.todos()
    .map(p => p.id)
    .sort();
  for (const x of ['{"perfi', '[]', 'null']) {
    fs.writeFileSync(LISTA, x);
    assert.deepEqual(
      P.todos()
        .map(p => p.id)
        .sort(),
      antes,
    );
  }
  // Y lo que no sea un identificador no llega a ser una ruta.
  fs.writeFileSync(
    LISTA,
    JSON.stringify({ perfiles: [{ id: '../x', nombre: 'malo' }, { id: antes[0] }], ultimo: '../x' }),
  );
  assert.ok(P.todos().every(p => p.id === 'principal' || ID.test(p.id)));
  assert.equal(P.paraEnlaces(), '');
});
test('borrar uno conserva los demás, y nunca el que está abierto', () => {
  const a = P.crea({ nombre: 'Uno' }),
    b = P.crea({ nombre: 'Dos' });
  for (const id of [a, b]) fs.writeFileSync(path.join(P.carpeta(id), 'datos.json'), '{}');
  P.ponEnlaces(a);
  elige('--perfil=' + b);
  assert.equal(P.borra(b), false);
  assert.equal(P.borra('../..'), false);
  assert.equal(P.borra(a), true);
  assert.equal(P.existe(a), false);
  assert.equal(P.enlaces(), '');
  assert.equal(fs.existsSync(P.carpeta(a)), false);
  assert.ok(fs.existsSync(path.join(P.carpeta(b), 'datos.json')));
  elige();
});
test('el lanzador no deja colar órdenes en el nombre', () => {
  const id = P.crea({ nombre: 'Casa\nExec=malo \\n' }),
    t = I.texto(id);
  assert.equal(t.match(/^Exec=/gm).length, 1);
  assert.match(t, /^Name=Ruster \(Casa Exec=malo \\\\n\)$/m);
  assert.match(t, new RegExp(`^Exec=/usr/bin/ruster --perfil=${id} %U$`, 'm'));
});
test('el punto de color, solo en su esquina', () => {
  const b = I.pinta(Buffer.alloc(64 * 64 * 4), 64, '#112233'),
    p = (x, y) => [...b.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
  assert.deepEqual(p(49, 49), [0x33, 0x22, 0x11, 255]);
  assert.deepEqual(p(10, 10), [0, 0, 0, 0]);
});

const nodo = codigo =>
  new Promise(si => {
    let t = '';
    const p = spawn(process.execPath, ['-e', codigo], { stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', x => (t += x));
    p.on('close', () => si(t));
  });
test('varios procesos escribiendo a la vez no pierden nada', async () => {
  const f = path.join(carpeta, 'cuenta'),
    modulo = JSON.stringify(path.resolve(__dirname, '../../app/profiles/locks.js'));
  fs.writeFileSync(f, '0');
  await Promise.all(
    Array.from({ length: 5 }, () =>
      nodo(`const K = require(${modulo}), fs = require('fs'), f = ${JSON.stringify(f)};
        for (let i = 0; i < 40; i++) K.con(f + '.c', () => fs.writeFileSync(f, String(+fs.readFileSync(f, 'utf8') + 1)), 20000);`),
    ),
  );
  assert.equal(fs.readFileSync(f, 'utf8'), '200');
});
test('un candado de un proceso muerto no se queda para siempre', async () => {
  const f = path.join(carpeta, 'viejo'),
    pid = await nodo('console.log(process.pid)');
  fs.writeFileSync(f, pid.trim() + ' abc');
  fs.utimesSync(f, new Date(Date.now() - 5000), new Date(Date.now() - 5000));
  assert.equal(await K.conCalma(f, async () => 'hecho'), 'hecho');
  assert.equal(fs.existsSync(f), false);
  // Y uno vivo se respeta.
  fs.writeFileSync(f, process.ppid + ' abc');
  assert.throws(() => K.con(f, () => {}, 100), /Otro Ruster/);
  fs.rmSync(f);
});
