// npm run test:humo: abre Ruster en este sistema y comprueba lo básico en unos segundos. Es lo que se pasa en Mac y Windows en cada cambio.
// En Linux sin pantalla: xvfb-run npm run test:humo
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright-core';
import { RAIZ, programaMotor } from '../tareas/comun.mjs';
import { montar } from '../tareas/montar.mjs';

montar();
const DATOS = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'ruster-humo-')),
  dor = ms => new Promise(s => setTimeout(s, ms));
let mal = 0;
const ok = (n, c, x = '') => {
  if (!c) mal++;
  console.log(c ? 'bien' : 'MAL ', n, c ? '' : x);
};
const hasta = async (f, ms = 15000) => {
  const t = Date.now();
  let r;
  do {
    r = await f();
    if (r) return r;
    await dor(100);
  } while (Date.now() - t < ms);
  return r;
};
const web = http.createServer((q, r) => {
  if (/^\/archivo/.test(q.url)) {
    r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment' });
    return r.end(Buffer.alloc(5000));
  }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  r.end('<!doctype html><title>Prueba</title><h1>Hola</h1><a id=baja href=/archivo.zip>bajar</a>');
});
await new Promise(s => web.listen(0, '127.0.0.1', s));
const U = `http://localhost:${web.address().port}/`;

const env = { ...process.env, APP: path.join(RAIZ, 'app'), DATOS };
delete env.ELECTRON_RUN_AS_NODE;
const a = await _electron.launch({
  executablePath: programaMotor(),
  args: ['--use-mock-keychain', path.join(RAIZ, 'pruebas', 'arranca.js')],
  env,
  timeout: 60000,
});
try {
  const pag = q => hasta(() => a.windows().find(p => !p.isClosed() && p.url().startsWith(q))),
    va = async u => {
      await a.evaluate((_, u) => {
        const v = [...globalThis.R.V.ventanas][0];
        v.carga(v.actual, u);
      }, u);
      return pag(u);
    };
  ok('sale la página de inicio', await pag('ruster://inicio'));
  for (const n of ['ajustes', 'historial', 'favoritos', 'descargas', 'claves']) {
    const p = await va(`ruster://${n}/`);
    ok(`se abre ${n}`, p && (await hasta(async () => (await p.innerText('main').catch(() => '')).length > 5)));
  }
  const p = await va(U);
  ok('abre una web', p && (await p.innerText('h1')) === 'Hola');
  await p.click('#baja');
  const bajado = await hasta(() => fs.existsSync(path.join(DATOS, 'bajadas', 'archivo.zip')));
  ok(
    'baja un archivo',
    bajado,
    await a.evaluate(({ app }) => {
      const { bajadas } = process.mainModule.require(process.env.APP + '/main.js');
      return [app.getPath('downloads'), bajadas.map(b => [b.estado, b.ruta, b.nota, b.error])];
    }),
  );
  if (!bajado) {
    for (const n of ['archivo.txt', 'archivo.bin']) {
      await p.evaluate(n => {
        window.location.href = '/' + n;
      }, n);
      await dor(4000);
    }
    console.log(
      'PRUEBA',
      JSON.stringify(
        await a.evaluate(() =>
          process.mainModule
            .require(process.env.APP + '/main.js')
            .bajadas.map(b => [b.estado, b.nombre, b.recibido, b.total]),
        ),
      ),
      fs.readdirSync(path.join(DATOS, 'bajadas')),
    );
  }
  const e = await a.evaluate(() => {
    const E = process.mainModule.require(process.env.APP + '/escudo.js'),
      B = process.mainModule.require(process.env.APP + '/bajar.js'),
      d = u => E.decide(u, 'https://www.marca.com/', 'script');
    return {
      corta: d('https://securepubads.g.doubleclick.net/tag/js/gpt.js'),
      pasa: d('https://www.marca.com/app.js'),
      videos: B.posible(),
      caidas: globalThis.R.caidas,
      consola: globalThis.R.consola,
    };
  });
  ok('el escudo corta un anuncio', !!e.corta, e.corta);
  ok('y deja pasar lo demás', !e.pasa, e.pasa);
  ok('están las herramientas para bajar vídeos', e.videos);
  ok('nada se ha caído', !e.caidas.length, e.caidas);
  ok('sin errores de consola', !e.consola.length, e.consola);
} finally {
  await Promise.race([a.evaluate(({ app }) => app.exit(0)).catch(() => {}), dor(3000)]);
  a.process().kill();
  web.closeAllConnections();
  web.close();
  await dor(300);
  // Windows tarda en soltar los archivos de un programa recién cerrado, y no es motivo para darlo por malo.
  try {
    fs.rmSync(DATOS, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch (e) {
    console.log('aviso:', e.message);
  }
}
console.log(mal ? `\n${mal} cosas mal` : '\nTodo bien');
process.exit(mal ? 1 : 0);
