// Cada web de la lista se abre como diga el usuario, y lo bajado va a la carpeta de cada modo. Tor se sustituye por la red local.
const fs = require('fs');
require('./harness')(async ({ a, R, ok, dor, hasta, barra, panel, foto, tam, mira, va, U, TAMS }) => {
  const XT = U.replace('localhost', 'conthor.test'),
    XI = U.replace('localhost', 'deincognito.test'),
    H = process.env.HOME,
    N = process.env.DATA_DIR + '/bajadas/';
  await R(() => {
    const r = process.mainModule.require,
      T = r(process.env.APP + '/network/tor.js'),
      P = r(process.env.APP + '/network/proxy.js');
    T.listo = async () => {};
    T.cifrada = () => ''; // Las webs de prueba no tienen https.
    P.aplicaTor = async () => {};
    R.D.datos().mayores = true;
  });
  ok(
    'de serie, de incógnito solo las de mayores',
    await R(
      () =>
        R.D.mayores().length === 148 &&
        R.D.mayores().every(x => x.modo === (/^@(adultos|apuestas)$/.test(x.cat) ? 'incognito' : 'normal')),
    ),
  );
  let p = await va('ruster://ajustes/#acceso-privado');
  await dor(600);
  const pie = p.locator('section').filter({ has: p.locator('.tor') }),
    nu = pie.locator('form').last(),
    fi = t => p.locator('.tor .f').filter({ hasText: t }),
    pon = async (u, m) => {
      await nu.locator('input').nth(0).fill(u);
      const q = nu.getByLabel('Categoría', { exact: true });
      if (await q.locator('option:has-text("Pruebas")').count()) await q.selectOption('=Pruebas');
      else {
        await q.selectOption('+');
        await nu.getByLabel('Nueva categoría').fill('Pruebas');
      }
      await nu.getByLabel('Cómo se abre').selectOption(m);
      await nu.locator('button').click();
      await dor(450);
    };
  await pon(XT, 'tor');
  await pon(XI, 'incognito');
  ok('al añadir propone normal', (await nu.getByLabel('Cómo se abre').inputValue()) === 'normal');
  ok(
    'se añaden con su modo',
    (await fi('conthor').getByLabel('Cómo se abre').inputValue()) === 'tor' &&
      (await fi('deincognito').getByLabel('Cómo se abre').inputValue()) === 'incognito',
  );
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('lista ' + w, p);
    await fi('conthor').evaluate(e => e.scrollIntoView({ block: 'center' }));
    foto('lista-' + w);
  }
  await tam(1200, 860);
  await fi('conthor').getByLabel('Cómo se abre').selectOption('incognito');
  await dor(450);
  ok('cambiar el modo se guarda', (await R((_, x) => R.D.deLista(x).modo, XT + '/')) === 'incognito');
  await fi('conthor').getByLabel('Cómo se abre').selectOption('tor');
  await dor(450);
  p = await va('ruster://ajustes/#busqueda');
  await dor(400);
  for (const [q, c] of [
    ['con Tor', '~/.uno/tor'],
    ['de incógnito', '~/.dos/inc'],
  ]) {
    const i = p.getByLabel('Carpeta de descargas ' + q);
    await i.fill(c);
    await i.press('Enter');
    await dor(500);
  }
  ok(
    'dos carpetas guardadas',
    (await R(() => [R.D.datos().carpetaTor, R.D.datos().carpetaIncognito].join())) ===
      H + '/.uno/tor,' + H + '/.dos/inc',
  );
  const ult = () =>
      R(() => {
        const l = [...R.V.ventanas],
          v = l.at(-1);
        return { n: l.length, tor: !!v.tor, privada: !!v.privada, url: v.wc?.getURL(), aviso: v.enPanel?.datos?.texto };
      }),
    cierra = async () => {
      await R(() => {
        return R.cierra(...[...R.V.ventanas].slice(1));
      });
      await dor(350);
    },
    escribe = async t => {
      await barra.fill('#u', t);
      await barra.press('#u', 'Enter');
    };
  await va(U + '/dos');
  await dor(400);
  for (const [n, x, tor, dir] of [
    ['Tor', XT, true, H + '/.uno/tor/'],
    ['incógnito', XI, false, H + '/.dos/inc/'],
  ]) {
    await escribe(x.replace('http://', 'http://www.') + '/');
    const v = await hasta(async () => {
      const u = await ult();
      return u.n === 2 && u.url?.startsWith(x.replace('http://', 'http://www.')) && u;
    });
    ok('escrita se abre en ' + n, v && v.tor === tor && v.privada, v || (await ult()));
    ok('lo dice, ' + n, /está en tu lista/.test(v?.aviso || ''), v?.aviso);
    await dor(300);
    foto('escrita-' + n);
    ok(
      'la normal no se mueve, ' + n,
      (await R(() => [...R.V.ventanas][0].wc.getURL())) === U + '/dos' &&
        !(await barra.inputValue('#u')).includes(x.slice(7, 15)),
      await barra.inputValue('#u'),
    );
    const w = a.windows().findLast(q => !q.isClosed() && q.url().startsWith(x.replace('http://', 'http://www.')));
    await w.click('#baja');
    ok(
      'baja a su carpeta, ' + n,
      (await hasta(() => fs.existsSync(dir + 'archivo.zip'))) && !fs.existsSync(N + 'archivo.zip'),
    );
    await cierra();
    p = await va('ruster://ajustes/#acceso-privado');
    await dor(600);
    await fi(x.slice(7, 15)).locator('button:has-text("Abrir")').click();
    ok(
      'con «Abrir», ' + n,
      await hasta(async () => {
        const u = await ult();
        return u.n === 2 && u.tor === tor && u.privada;
      }),
    );
    await cierra();
    await va(U + '/dos');
    await dor(300);
  }
  // El escudo de cada una: de serie encendido; se apaga en su fila, o desde el escudo de la barra.
  {
    const en = x =>
        R((_, x) => process.mainModule.require(process.env.APP + '/shield/shield.js').encendido(x), x + '/'),
      bo = async t => {
        p = await va('ruster://ajustes/#acceso-privado');
        await dor(500);
        return fi(t).getByLabel('Escudo en');
      };
    ok('escudo encendido de serie', (await en(XT)) && (await en(XI)));
    let b = await bo('conthor');
    await b.click();
    await dor(400);
    ok(
      'se apaga solo en esa',
      !(await en(XT)) && (await en(XI)) && (await (await bo('conthor')).getAttribute('aria-pressed')) === 'false',
    );
    await tam(1360, 900);
    await fi('conthor').evaluate(e => e.scrollIntoView({ block: 'center' }));
    foto('escudos');
    await tam(1200, 860);
    await fi('conthor').locator('.q:has-text("Editar")').click();
    await p.locator('.tor button:has-text("Guardar")').click();
    await dor(400);
    ok('editarla no lo cambia', !(await en(XT)));
    await va(U + '/dos');
    await dor(300);
    await escribe(XT + '/');
    await dor(900);
    ok(
      'la ventana sale con el escudo apagado',
      await R(() => {
        const v = [...R.V.ventanas].at(-1);
        return v.tor && !process.mainModule.require(process.env.APP + '/shield/shield.js').encendido(v.actual.url);
      }),
    );
    await R(() => {
      const v = [...R.V.ventanas].at(-1);
      process.mainModule.require(process.env.APP + '/shield/shield.js').cambiar(v.actual.url, true);
    });
    ok(
      'cambiarlo dentro vale por esa vez',
      (await en(XT)) && (await R((_, x) => R.D.deLista(x).escudo === false, XT + '/')),
    );
    await cierra();
    await dor(300);
    ok('y al cerrar vuelve a su preferencia', !(await en(XT)));
    await (await bo('conthor')).click();
    await dor(400);
    ok('se vuelve a encender', await en(XT));
    await R((_, x) => {
      process.mainModule.require(process.env.APP + '/shield/shield.js').cambiar(x, false);
    }, XI + '/');
    ok(
      'desde una ventana normal se guarda en la lista, no aparte',
      !(await en(XI)) &&
        (await R(() => !JSON.stringify([R.D.datos().sinEscudo, R.D.datos().conEscudo]).includes('deincognito'))),
    );
    await va(U + '/dos');
    await dor(300);
  }
  // Desde una ventana de Tor, una de incógnito no baja a la conexión normal; y desde una de incógnito, una de Tor sube.
  await R((_, u) => {
    R.V.conTor(u);
  }, U + '/dos');
  await dor(700);
  await R((_, x) => {
    [...R.V.ventanas].at(-1).ir(x);
  }, XI + '/');
  await dor(500);
  ok('en Tor se queda en Tor', (await ult()).n === 2 && (await ult()).tor);
  await cierra();
  await R((_, u) => {
    R.V.privada(u);
  }, U + '/dos');
  await dor(700);
  await R((_, x) => {
    [...R.V.ventanas].at(-1).ir(x);
  }, XT + '/');
  await dor(600);
  ok('de incógnito pasa a Tor', (await ult()).n === 3 && (await ult()).tor);
  await cierra();
  await R((_, x) => {
    R.C.anade([{ url: x, titulo: 'fav' }]);
    [...R.V.ventanas][0].pinta();
  }, XI + '/dos');
  await dor(400);
  await barra.click('#favoritos a');
  ok(
    'un marcador también',
    await hasta(async () => {
      const u = await ult();
      return u.n === 2 && u.privada && !u.tor;
    }),
  );
  await cierra();
  await escribe('localhost:' + U.split(':').pop() + '/dos');
  await dor(600);
  ok('las demás, como siempre', (await ult()).n === 1);
  const w = await va(U + '/');
  await dor(300);
  await w.click('#baja');
  ok('y a la carpeta normal', await hasta(() => fs.existsSync(N + 'archivo.zip')));
  await dor(300);
  const t = await R(() => JSON.stringify([R.D.datos().historial, R.D.datos().sesion]));
  ok('nada en el historial', !/conthor|deincognito/.test(t), t.slice(0, 300));
  ok(
    'con el apartado oculto no desvía',
    await R((_, x) => {
      R.D.datos().mayores = false;
      R.D.datos().catsOcultas = ['Pruebas'];
      return [...R.V.ventanas][0].porLista(x) === null && R.D.reservada(x);
    }, XT + '/'),
  );
});
