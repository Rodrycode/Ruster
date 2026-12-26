const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { createHash } = require('node:crypto'),
  { EventEmitter } = require('node:events'),
  fs = require('node:fs'),
  https = require('node:https'),
  os = require('node:os'),
  path = require('node:path'),
  { Readable } = require('node:stream');

test('una descarga cortada a medias se reintenta, y se comprueba su huella', async t => {
  const { baja } = await import('../../scripts/common.mjs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'baja-')),
    f = path.join(d, 'x.bin'),
    todo = Buffer.alloc(200000, 7),
    sha = createHash('sha256').update(todo).digest('hex');
  let veces = 0;
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  t.mock.method(https, 'get', (url, _, da) => {
    const q = Object.assign(new EventEmitter(), { setTimeout() {}, destroy() {} });
    let r;
    if (/uno/.test(url)) r = Object.assign(Readable.from([]), { statusCode: 302, headers: { location: '/dos' } });
    else if (++veces === 1)
      r = Readable.from(
        (async function* () {
          yield todo.subarray(0, 1000);
          throw Error('aborted');
        })(),
      );
    else r = Readable.from([todo]);
    da(Object.assign(r, { statusCode: r.statusCode ?? 200, headers: r.headers ?? {} }));
    return q;
  });
  await baja('https://a.test/uno', f, sha);
  assert.equal(veces, 2);
  assert.ok(fs.readFileSync(f).equals(todo));
  assert.deepEqual(fs.readdirSync(d), ['x.bin'], 'sin restos a medias');
  fs.rmSync(f);
  await assert.rejects(baja('https://a.test/dos', f, 'otra'), /huella/);
  assert.ok(!fs.existsSync(f));
});
