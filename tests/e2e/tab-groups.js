// Pestañas fijadas y grupos: ponerlos, moverlos, plegarlos y lo que pasa al cerrar.
const LADO = process.env.TABS === 'izquierda';
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, tam, foto, mira, caja, va, U, pag }) => {
  await tam(1200, 800);
  await R(({ Menu }) => {
    Menu.buildFromTemplate = t => {
      R.menu = t;
      return { popup() {} };
    };
  });
  await va(U + '/dos?a');
  await R((_, u) => {
    const v = (R.v = [...R.V.ventanas][0]);
    for (const x of 'bcdef') v.nueva(u + '/dos?' + x, { delante: false, dormida: true, titulo: x.toUpperCase() });
    v.pestanas[0].titulo = 'A';
    v.pinta();
  }, U);
  const /// En orden: «!» si está fijada y el número de su grupo detrás.
    es = () =>
      R(() =>
        R.v.pestanas
          .map(p => {
            const g = R.v.grupos.findIndex(x => x.id === p.grupo);
            return (p.fijada ? '!' : '') + p.url.slice(-1) + (g < 0 ? '' : g + 1);
          })
          .join(' '),
      ),
    queda = async (n, x) => ok(n, await hasta(async () => (await es()) === x, 3000), await es()),
    ficha = i => barra.locator('#pestanas .p').nth(i),
    rotulo = i => barra.locator('#pestanas .gr').nth(i),
    /// Del menú de una pestaña o de un grupo. Con «>», de un submenú.
    menu = async (donde, texto) => {
      await R(() => (R.menu = null));
      await donde.click({ button: 'right' });
      await hasta(() => R(() => !!R.menu));
      return R((_, t) => {
        let l = R.menu;
        for (const x of t.split('>')) {
          const m = l.find(y => y.label?.startsWith(x));
          if (!m) return false;
          if (!m.submenu) return (m.click(), true);
          l = m.submenu;
        }
      }, texto);
    },
    arrastra = async (de, a, lado = 0.5) => {
      const p = await de.boundingBox(),
        q = await a.boundingBox(),
        x = LADO ? p.x + 20 : q.x + q.width * lado,
        y = LADO ? q.y + q.height * lado : p.y + p.height / 2;
      await barra.mouse.move(p.x + Math.min(19, p.width / 2), p.y + p.height / 2);
      await barra.mouse.down();
      await barra.mouse.move(x, y, { steps: 14 });
      await barra.mouse.up();
      await dor(250);
    };
  await queda('de serie, sueltas', 'a b c d e f');

  // Fijar.
  await menu(ficha(2), 'Fijar');
  await queda('fijada, la primera', '!c a b d e f');
  await menu(ficha(4), 'Fijar');
  await queda('otra, detrás de la primera', '!c !e a b d f');
  const b0 = await ficha(0).boundingBox();
  ok('solo el icono', LADO || b0.width === 38, b0);
  ok('sin equis', !(await ficha(0).locator('.x').isVisible()) && (await ficha(2).locator('.x').isVisible()));
  ok('dice su título y que está fijada', /C|Dos/.test(await ficha(0).getAttribute('title')));
  await arrastra(ficha(0), ficha(1), 0.8);
  await queda('se ordenan entre ellas', '!e !c a b d f');
  await arrastra(ficha(0), ficha(4));
  await queda('sin mezclarse con las demás', '!c !e a b d f');
  await arrastra(ficha(4), ficha(0));
  await queda('ni las demás con ellas', '!c !e d a b f');
  await arrastra(ficha(2), ficha(4), 0.8);
  await queda('las demás se mueven como siempre', '!c !e a b d f');
  await ficha(0).click({ button: 'middle' });
  await dor(200);
  await queda('con la rueda no se cierra', '!c !e a b d f');
  await ficha(0).click();
  const tecla = k =>
    R((_, k) => {
      const v = R.v,
        mac = process.platform === 'darwin';
      v.wc.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: [mac ? 'meta' : 'control'] });
    }, k);
  await dor(500);
  await tecla('w');
  ok('con el teclado, pasa a otra sin cerrarla', await hasta(() => R(() => R.v.actual.url.endsWith('a'))));
  await queda('y sigue ahí', '!c !e a b d f');

  // Agrupar.
  await menu(ficha(3), 'Añadir a un grupo nuevo');
  await queda('un grupo nuevo', '!c !e a b1 d f');
  await hasta(() => panel.locator('.gru input').isVisible());
  await mira('grupo', panel);
  await caja('grupo');
  await panel.fill('.gru input', '  Mi   viaje ');
  await panel.locator('.gru .col').nth(2).click();
  await dor(200);
  foto('grupo-nuevo');
  await panel.click('.gru button.si');
  ok(
    'con su nombre y su color',
    await R(() => R.v.grupos[0].nombre === 'Mi viaje' && R.v.grupos[0].color === '#dc8fa3'),
  );
  ok('y su rótulo', await hasta(async () => (await rotulo(0).innerText()) === 'Mi viaje'));
  await menu(ficha(5), 'Añadir a un grupo>Mi viaje');
  await queda('otra se pone a su lado', '!c !e a b1 f1 d');
  await arrastra(ficha(5), ficha(4), 0.2);
  await queda('arrastrada entre dos, entra', '!c !e a b1 d1 f1');
  await arrastra(ficha(4), ficha(2), 0.2);
  await queda('y fuera, sale', '!c !e d a b1 f1');
  await arrastra(ficha(3), rotulo(0), 0.9);
  await queda('justo detrás del rótulo, también entra', '!c !e d a1 b1 f1');
  await menu(ficha(3), 'Sacar del grupo');
  await queda('se saca desde el menú', '!c !e d b1 f1 a');
  await R(() =>
    R.v.nueva(R.v.actual.url.slice(0, -1) + 'g', { tras: R.v.pestanas[3], delante: false, dormida: true, titulo: 'G' }),
  );
  await queda('un enlace abierto desde el grupo se queda en él', '!c !e d b1 g1 f1 a');

  // Plegar.
  await ficha(3).click();
  await rotulo(0).click();
  ok('plegado, no se ven', await hasta(async () => !(await ficha(3).isVisible()) && !(await ficha(5).isVisible())));
  ok(
    'dice cuántas hay',
    /3/.test(await rotulo(0).innerText()) && (await rotulo(0).getAttribute('aria-expanded')) === 'false',
  );
  ok('se pasa a una que se vea', await R(() => R.v.actual.url.endsWith('a')));
  foto('plegado');
  await mira('barra con grupos', barra);
  await R(() => R.v.elige(R.v.visibles()[2]));
  await dor(300);
  await tecla('9');
  ok(
    'los atajos se saltan las plegadas',
    await hasta(() => R(() => R.v.actual === R.v.visibles().at(-1) && R.v.grupos[0].plegado)),
  );
  await arrastra(ficha(6), ficha(2), 0.2);
  await queda('se salta entero al arrastrar', '!c !e a d b1 g1 f1');
  await arrastra(ficha(2), rotulo(0), 0.9);
  await queda('y hacia el otro lado', '!c !e d b1 g1 f1 a');
  await R(() => R.v.elige(R.v.pestanas[4]));
  ok('al elegir una de dentro, se despliega', await hasta(async () => ficha(3).isVisible()));
  foto('desplegado');
  for (const w of [700, 420]) {
    await tam(w, 700);
    await mira('barra a ' + w, barra);
    foto('ancho-' + w);
  }
  await tam(1200, 800);

  // Cerrar.
  await menu(ficha(6), 'Cerrar las demás');
  await queda('cerrar las demás respeta las fijadas', '!c !e a');
  ok('un grupo vacío desaparece', !(await R(() => R.v.grupos.length)) && !(await rotulo(0).count()));

  // A otra ventana.
  await R((_, u) => {
    for (const x of 'xyz') R.v.nueva(u + '/dos?' + x, { delante: false, dormida: true, titulo: x.toUpperCase() });
  }, U);
  await menu(ficha(3), 'Añadir a un grupo nuevo');
  await panel.click('.gru button.si');
  await menu(ficha(4), 'Añadir a un grupo>Grupo sin nombre');
  await queda('otro grupo, sin nombre', '!c !e a x1 y1 z');
  await menu(rotulo(0), 'Mover a una ventana nueva');
  await queda('el grupo se va entero', '!c !e a z');
  await dor(600);
  const otra = await R(() => {
    const v = [...R.V.ventanas].at(-1);
    return [
      v.pestanas.map(p => p.url.slice(-1)).join(''),
      v.grupos.length,
      v.pestanas.every(p => p.grupo === v.grupos[0].id),
      v.pestanas.filter(p => p.vista).length,
    ];
  });
  ok('con sus pestañas, y sin cargar las que dormían', otra.join() === 'xy,1,true,1', otra);
  const se = await R(() => {
    R.D.ya();
    return R.D.datos().sesion.map(v =>
      v.pestanas.map(p => (p.fijada ? '!' : '') + p.url.slice(-1) + (p.grupo ? '*' : '')).join(' '),
    );
  });
  ok('la sesión guarda las dos ventanas', se.join(' | ') === '!c !e a z | x* y*', se);
  await R(() => R.cierra([...R.V.ventanas].at(-1)));

  // Desde una fijada, a otra web se va en una pestaña aparte.
  await R((_, u) => R.v.carga(R.v.pestanas[0], u + '/'), U);
  await R(() => R.v.elige(R.v.pestanas[0]));
  await dor(900);
  const p = await pag(/^http:..localhost:\d+\/$/),
    enlaces = () =>
      p.evaluate(() => {
        document.body.innerHTML = `<a id=fuera href="http://otra.test:${location.port}/dos">fuera</a> <a id=dentro href="/dos?m">dentro</a>`;
      });
  await enlaces();
  await p.hover('#dentro');
  await dor(200);
  await p.click('#dentro');
  ok('un enlace de su web, ahí mismo', await hasta(() => R(() => R.v.pestanas[0].url.endsWith('?m'))));
  await dor(500);
  await enlaces();
  // Sin click(): esperaría a que la página se fuera, y no se va.
  const b = await p.locator('#fuera').boundingBox();
  await p.mouse.move(b.x + 5, b.y + 5, { steps: 4 });
  await dor(300);
  await p.mouse.down();
  await p.mouse.up();
  ok('el de otra web, aparte', await hasta(() => R(() => R.v.actual.url.includes('otra.test') && !R.v.actual.fijada)));
  ok('y ella no se mueve', await R(() => R.v.pestanas[0].url.endsWith('?m')));
  await R(() =>
    R.v.pestanas[0].vista.webContents.executeJavaScript(
      'document.getElementById("dentro").href="/dos?n";document.getElementById("dentro").click()',
      true,
    ),
  );
  ok('y sigue funcionando', await hasta(() => R(() => R.v.pestanas[0].url.endsWith('?n'))));

  // En las privadas se puede, y no queda nada.
  await R((_, u) => {
    const v = R.V.privada(u + '/dos?p');
    v.fija(v.actual, true);
    R.D.ya();
  }, U);
  await dor(500);
  ok('las privadas no se guardan', !JSON.stringify(await R(() => R.D.datos().sesion)).includes('?p'));
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
});
