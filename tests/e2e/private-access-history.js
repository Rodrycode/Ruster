// Una web de la lista abierta en una ventana NORMAL tampoco queda apuntada.
const fs = require('fs'),
  path = require('path');
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, va, U }) => {
  const S = 'sitio-secreto',
    X = U.replace('localhost', 'www.' + S + '.test'),
    O = U.replace('localhost', 'periodico.test'),
    D = process.env.DATA_DIR;
  const pr = await R(() => {
    const r = u => R.D.reservada(u);
    return {
      si: [
        'https://www.pornhub.com/view?x=1',
        'https://pornhub.com/',
        'http://es.pornhub.com/a',
        'https://es.xhamster.com/',
        'https://apuestas.codere.es/es',
        'https://www.bet365.com/',
        'https://nacionalloteria.mundodeportivo.com/x',
        'https://m.loteriasyapuestas.es/',
      ].filter(u => !r(u)),
      no: [
        'https://www.mundodeportivo.com/',
        'https://www.codere.es/',
        'https://mipornhub.com/',
        'https://pornhub.com.otra.es/',
        'https://www.google.com/search?q=pornhub.com',
        'https://caliente.mx/',
        'ruster://historial/',
        'nada',
      ].filter(r),
    };
  });
  ok('reconoce las de la lista', !pr.si.length, pr.si);
  ok('y no otras', !pr.no.length, pr.no);
  ok(
    'solo una parte de una web',
    await R(() => {
      const d = R.D.datos();
      d.listaMayores = [{ url: 'https://foro.test/sala/18', cat: 'x' }];
      const r = R.D.reservada,
        x = [
          r('https://foro.test/sala/18'),
          r('https://www.foro.test/sala/18/tema?p=2'),
          r('https://foro.test/sala/180'),
          r('https://foro.test/'),
        ];
      return x.join() === 'true,true,false,false';
    }),
  );
  ok(
    'las que se abren normal no son reservadas',
    await R(() => {
      R.D.datos().listaMayores = null;
      return (
        !R.D.reservada('https://www.netflix.com/es/login') && R.D.deLista('https://www.netflix.com/').cat === '@tele'
      );
    }),
  );
  // Lo que ya hubiera se borra al ponerla en la lista.
  await R(() => {
    R.D.datos().listaMayores = null;
    R.D.datos().mayores = true;
  });
  await va(X + '/dos');
  await dor(400);
  await va(O + '/dos');
  await dor(400);
  ok('antes de estar en la lista, sí queda', await R((_, s) => JSON.stringify(R.D.datos().historial).includes(s), S));
  let p = await va('ruster://ajustes/#acceso-privado');
  await dor(500);
  const f = p
    .locator('section')
    .filter({ has: p.locator('.tor') })
    .locator('form')
    .last();
  await f
    .locator('input')
    .first()
    .fill(S + '.test');
  await f.getByLabel('Cómo se abre').selectOption('incognito');
  await f.locator('button').click();
  await dor(500);
  const h = () => R(() => JSON.stringify([R.D.datos().historial, R.D.datos().sesion]));
  ok('al añadirla se borra lo que había', !(await h()).includes(S));
  ok('y lo demás sigue', (await h()).includes('periodico.test'));
  await va(X + '/');
  await dor(700);
  const w = await va(X + '/dos');
  await dor(500);
  await w.evaluate(() => {
    document.title = 'sitio-secreto título';
    history.pushState(0, '', '/otra-ruta');
  });
  await dor(500);
  ok('no queda en el historial ni en la sesión', !(await h()).includes(S), await h());
  ok('no se sugiere', !(await R(() => JSON.stringify(R.D.sugerencias('sitio')))).includes(S));
  ok('no sale en las recientes', !(await R(() => JSON.stringify(R.C.recientes(1e4)))).includes(S));
  p = await va('ruster://historial/');
  await dor(400);
  ok('no sale en Historial', !(await p.innerText('main')).includes(S) && /periodico/.test(await p.innerText('main')));
  await R(() => {
    R.D.guardar();
  });
  await dor(1200);
  const t = ['datos.json', 'iconos.json'].filter(f => {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
      delete j.listaMayores;
      return JSON.stringify(j).includes(S);
    } catch {
      return false;
    }
  });
  ok('no está en los archivos de Ruster', !t.length, t);
});
