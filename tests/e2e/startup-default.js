// La forma de abrir elegida en Ajustes: con Tor desde el arranque, y después de incógnito y normal.
process.env.OPENS = 'tor';
const fs = require('fs'),
  path = require('path');
require('./harness')(async ({ R, ok, dor, hasta, va, mira, tam, TAMS, U }) => {
  const son = () =>
      R(() =>
        [...R.V.ventanas].map(v => ({
          m: v.tor ? 'tor' : v.privada ? 'incognito' : 'normal',
          l: v.pestanas.map(p => p.url),
        })),
      ),
    segunda = (...l) => R(({ app }, l) => void app.emit('second-instance', {}, ['ruster', ...l], '/'), l),
    enlace = u => R(({ app }, u) => void app.emit('open-url', { preventDefault() {} }, u), u),
    modos = async n => {
      await hasta(async () => (await son()).length === n);
      await dor(400);
      return (await son()).map(v => v.m).join();
    };
  ok('arranca con Tor y sin ninguna normal', (await modos(1)) === 'tor', await son());
  await enlace(U + '/dos');
  await dor(600);
  let s = await son();
  ok('un enlace de fuera va a la de Tor', s.length === 1 && s[0].l.includes(U + '/dos'), s);
  await segunda();
  ok('abrir otra vez da otra con Tor', (await modos(2)) === 'tor,tor', await son());
  await R(() => R.cierra([...R.V.ventanas].at(-1)));

  const p = await va('ruster://ajustes/#general'),
    sel = p.getByLabel('Al abrir Ruster, usar');
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('general ' + w, p);
  }
  ok('Ajustes enseña la elegida', (await sel.inputValue()) === 'tor');
  await sel.selectOption('incognito');
  await dor(300);
  await enlace(U + '/dos?a');
  ok('de incógnito, no se mete en la de Tor', (await modos(2)) === 'tor,incognito', await son());
  await R(() => R.D.ya());
  const datos = fs
    .readdirSync(process.env.DATA_DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => fs.readFileSync(path.join(process.env.DATA_DIR, f), 'utf8'))
    .join('');
  ok('se guarda', /"formaAbrir":\s*"incognito"/.test(datos));
  await R(() => R.D.datos().historial?.length).then(n => ok('nada en el historial', !n, String(n)));
  await sel.selectOption('normal');
  await dor(300);
  await enlace(U + '/dos?b');
  ok('normal, en una normal', (await modos(3)) === 'tor,incognito,normal', await son());
  await R(() => (R.D.datos().formaAbrir = 'tor'));
  await segunda('--nueva');
  ok('«Nueva ventana» del icono es normal', (await modos(4)) === 'tor,incognito,normal,normal', await son());
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
  await R(() => (R.D.datos().formaAbrir = 'normal'));
  await segunda('--tor');
  ok('--tor sigue mandando', (await modos(4)) === 'tor,incognito,normal,tor', await son());
});
