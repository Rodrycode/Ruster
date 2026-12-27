// Las cookies de terceros, bloqueadas desde que se abre Ruster. Con a.localhost y b.localhost: son webs distintas y dejan usar Secure.
process.env.SAVED = JSON.stringify({ bloqueaTerceros: true });
const http = require('http');
require('./harness')(async ({ R, ok, hasta, va }) => {
  const llega = {},
    s = http
      .createServer((q, w) => {
        llega[q.headers.host.split(':')[0] + q.url] = q.headers.cookie || '';
        w.setHeader('content-type', 'text/html');
        w.setHeader('set-cookie', `${q.url === '/dentro' ? 'dentro' : 'suya'}=1; SameSite=None; Secure`);
        const dentro = `<!doctype html><title>Dentro</title><button id=b style="width:200px;height:60px">pide</button><script>document.cookie='js=1; SameSite=None; Secure';b.onclick=()=>document.requestStorageAccess().then(()=>b.textContent='dado '+document.cookie,()=>b.textContent='negado')</script>`,
          fuera = `<!doctype html><title>Fuera</title><h1>Fuera</h1>${q.headers.host.startsWith('b') ? '' : `<iframe width=300 height=120 src="http://b.localhost:${s.address().port}/dentro"></iframe>`}`;
        w.end(q.url === '/dentro' ? dentro : fuera);
      })
      .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const W = h => `http://${h}.localhost:${s.address().port}/`;
  ok('está puesto', await R(() => process.mainModule.require(process.env.APP + '/network/third-party.js').activo));
  let p = await va(W('b'));
  ok('en su web, las suyas funcionan', /suya=1/.test(await p.evaluate(() => document.cookie)));
  const marco = () => hasta(() => p.frames().find(f => f.url().endsWith('/dentro')));
  // El escudo no deja que una web pida cosas a este equipo.
  await R((_, o) => R.D.datos().sinEscudo.push(o), new URL(W('a')).origin);
  p = await va(W('a'));
  let m = await marco();
  await m.waitForSelector('#b');
  ok('dentro de otra no le llegan', llega['b.localhost/dentro'] === '', llega);
  ok('ni las ve, ni las pone', (await m.evaluate(() => document.cookie)) === '');
  await m.click('#b');
  ok('si las pide, se le dice que no', await hasta(async () => (await m.innerText('#b')) === 'negado'));
  ok('sin preguntar nada', !(await R(() => [...R.V.ventanas][0].actual.pedidos.length)));
  s.closeAllConnections();
  s.close();
});
