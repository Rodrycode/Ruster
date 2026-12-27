const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { createHash } = require('node:crypto'),
  fs = require('node:fs'),
  path = require('node:path'),
  zlib = require('node:zlib'),
  { Readable } = require('node:stream');
const { app, carpeta } = require('./fake-electron');
const P = app('language/pieces'),
  B = app('updates/download'),
  D = app('storage/data');
const h = b => createHash('sha256').update(b).digest('hex');
const dentro = Buffer.from('lo de dentro '.repeat(500)),
  // Un .tar con un solo archivo.
  cabeza = Buffer.alloc(512);
cabeza.write('dist/uno.bin');
cabeza.write(dentro.length.toString(8).padStart(11, '0'), 124);
const tgz = zlib.gzipSync(Buffer.concat([cabeza, dentro, Buffer.alloc(1536 - (dentro.length % 512))])),
  zst = zlib.zstdCompressSync?.(dentro);
const piezas = {
  uno: [{ n: 'x', u: 'p:uno', t: tgz.length, h: h(tgz), saca: { 'dist/uno.bin': h(dentro) } }],
  dos: [{ n: 'model', u: 'p:dos', t: dentro.length, h: h(dentro) }],
  ...(zst && { tres: [{ n: 'lex', u: 'p:tres.zst', t: zst.length, h: h(zst), d: h(dentro) }] }),
};
test('un archivo de un .tar', () => {
  const t = zlib.gunzipSync(tgz);
  assert.ok(P.deTar(t, 'dist/uno.bin').equals(dentro));
  assert.equal(P.deTar(t, 'otro').length, 0);
});
test('se guardan, se dicen y se borran', async t => {
  P.mandos.piezas = piezas;
  P.mandos.bases = { p: 'https://ejemplo.test/' };
  const electron = require('electron'),
    EventEmitter = require('node:events'),
    cuerpos = { uno: tgz, dos: dentro, 'tres.zst': zst },
    sesiones = [];
  let mala = false;
  electron.net = {
    request: o => {
      const e = new EventEmitter();
      sesiones.push(o.session);
      e.end = () => {
        const b = Buffer.from(cuerpos[o.url.split('/').pop()]);
        if (mala) b[3] ^= 1;
        const r = Readable.from([b]);
        r.statusCode = 200;
        setImmediate(() => e.emit('response', r));
      };
      e.abort = () => {};
      return e;
    },
  };
  t.after(() => delete electron.net);
  const suya = { setProxy: async () => {} },
    v = { ses: suya },
    todas = Object.keys(piezas),
    van = [];
  assert.deepEqual(P.faltan(todas), todas);
  await P.baja(todas, { v, avance: (a, b) => van.push([a, b]) });
  assert.deepEqual(P.faltan(todas), []);
  assert.ok(
    sesiones.every(s => s === suya),
    'por la salida de la ventana',
  );
  assert.equal(van.at(-1)[0], van.at(-1)[1]);
  for (const k of todas)
    for (const a of P.archivos(k)) {
      const b = fs.readFileSync(a.ruta);
      assert.equal(h(b), a.h);
      assert.ok(b.equals(dentro));
    }
  assert.deepEqual(
    P.guardadas().map(x => x.k),
    todas,
  );
  P.quita('uno');
  P.quita('../../datos');
  assert.deepEqual(P.faltan(todas), ['uno']);
  // Si no es lo que tenía que ser, no queda nada.
  mala = true;
  await assert.rejects(P.baja(['uno'], { v }), /no es lo esperado/);
  assert.deepEqual(P.faltan(todas), ['uno']);
  assert.ok(!fs.readdirSync(path.join(D.carpeta(), 'idiomas')).some(x => x.endsWith('.parte')));
  mala = false;
  await assert.rejects(P.baja(['uno'], { v, signal: AbortSignal.abort() }), /Cancelada/);
  // Lo de una ventana privada va aparte y se va con ella.
  await P.baja(['uno'], { v: { privada: true, ses: suya } });
  assert.deepEqual(P.faltan(['uno'], true), []);
  assert.deepEqual(P.faltan(['uno'], false), ['uno'], 'las normales no lo ven');
  P.olvida();
  assert.deepEqual(P.faltan(['uno'], true), ['uno']);
  assert.ok(!fs.readdirSync(carpeta).some(x => x.startsWith('ruster-idiomas-')));
  assert.ok(B.trae);
});
