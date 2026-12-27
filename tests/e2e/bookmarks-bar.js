// La barra de marcadores: sus menús, las carpetas, arrastrar, los que no caben y los cuadros para editarlos.
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, tam, foto, mira, va, U, TAMS }) => {
  await tam(1200, 860);
  // Los menús son del sistema y no se pueden pulsar desde aquí: se guarda lo que llevan y se elige por su nombre.
  await R(({ Menu, dialog }) => {
    Menu.buildFromTemplate = t => {
      R.menu = t;
      return { popup: o => (R.donde = o) };
    };
    dialog.showMessageBox = async (_, o) => {
      R.dialogos.push(o.message);
      return { response: R.responde || 0 };
    };
  });
  const elige = (...l) =>
      R((_, l) => {
        let m = R.menu;
        for (const [i, n] of l.entries()) {
          const x = m.find(y => y.label?.startsWith(n));
          if (!x || x.enabled === false) return false;
          if (i === l.length - 1) x.click();
          else m = x.submenu;
        }
        return true;
      }, l),
    copia = t => R(({ clipboard }, t) => clipboard.writeText(t), t),
    nombres = () => R(() => R.menu.map(x => x.label || '-').join('|')),
    abre = async (sel, f = 'right') => {
      await R(() => {
        R.menu = null;
      });
      await (typeof sel === 'string' ? barra.locator(sel).first() : sel).click({ button: f });
      await hasta(() => R(() => !!R.menu));
    },
    hueco = async () => {
      await R(() => {
        R.menu = null;
      });
      const b = await barra.locator('#favoritos').boundingBox();
      await barra.mouse.click(b.x + b.width - 60, b.y + 12, { button: 'right' });
      await hasta(() => R(() => !!R.menu));
    },
    vista = () =>
      barra.evaluate(() =>
        [...document.querySelectorAll('#favoritos > :not([hidden])')].map(x => x.textContent.trim()).join(),
      ),
    es = t => hasta(async () => (await vista()) === t),
    dato = () =>
      R(() => {
        const n = Object.fromEntries(R.C.carpetas().map(k => [k.id, k.nombre]));
        return R.C.marcadores()
          .map(x => (x.carpeta ? n[x.carpeta] + '/' : '') + x.titulo)
          .join();
      }),
    cosa = t => barra.locator('#favoritos > *').filter({ hasText: t }).first(),
    tipo = t => hasta(() => R((_, t) => [...R.V.ventanas][0].enPanel?.tipo === t, t)),
    pestanas = () => R(() => [...R.V.ventanas].map(v => v.pestanas.length).join());

  // Sin marcadores no hay barra, y la línea queda bajo la de direcciones.
  const alto = () => R(() => [...R.V.ventanas][0].actual.vista.getBounds().y),
    linea = s => barra.evaluate(s => getComputedStyle(document.querySelector(s)).borderBottomWidth, s),
    seVe = () => barra.evaluate(() => !!document.querySelector('#favoritos.si'));
  await va(U + '/dos');
  await dor(300);
  ok('vacía no sale', !(await seVe()) && (await alto()) === 84, await alto());
  ok('ni su texto', !/estrella/i.test(await barra.innerText('body')));
  ok('la línea, bajo la dirección', (await linea('#nav')) === '1px');
  foto('vacia');
  await R(() => {
    new R.V.Ventana().nueva();
  });
  await dor(800);
  // La primera, desde la página de Marcadores; una carpeta vacía también cuenta.
  await R(() => {
    R.C.creaCarpeta('Vacía');
  });
  ok('una carpeta ya la enseña', (await es('Vacía')) && (await alto()) === 118, await alto());
  await R(() => {
    R.C.quitaCarpeta(R.C.carpetas()[0].id);
  });
  ok('y sin ella se va', await hasta(async () => !(await seVe()) && (await alto()) === 84));
  await R((_, u) => {
    R.C.pon({ url: u, titulo: 'Quita', a: 'marcadores' });
  }, U + '/quita');
  ok('con el primero sale, y baja la página', (await es('QQuita')) && (await alto()) === 118, await alto());
  ok('en todas las ventanas', await R(() => [...R.V.ventanas].every(v => v.actual.vista.getBounds().y === 118)));
  ok('la línea, bajo ella', (await linea('#favoritos')) === '1px' && (await linea('#nav')) === '0px');
  await R(() => R.cierra([...R.V.ventanas].at(-1)));

  // El menú sale con lo que sea que haya copiado.
  for (const [n, t] of [
    ['nada', ''],
    ['un texto', 'no es una web'],
    ['una dirección', 'https://copiada.test/x'],
  ]) {
    await copia(t);
    for (const [k, f] of [
      ['hueco', hueco],
      ['marcador', () => abre('#favoritos a')],
    ]) {
      await f();
      ok(
        `menú de ${k} con ${n} copiado`,
        await R((_, si) => R.menu?.find(x => x.label === 'Pegar')?.enabled === si, /^https/.test(t)),
        await nombres().catch(String),
      );
    }
  }
  await R(({ clipboard }) => {
    R.lee = clipboard.readText;
    clipboard.readText = () => Promise.reject(Error('de prueba'));
  });
  await hueco();
  ok('y aunque no se pueda leer', await R(() => R.menu?.find(x => x.label === 'Pegar')?.enabled === false));
  await R(({ clipboard }) => {
    clipboard.readText = R.lee;
  });
  await copia('');
  await hueco();
  ok(
    'menú en el hueco',
    (await nombres()) ===
      'Abrir todos (1)|Abrir todos (1) en una ventana nueva|Abrir todos (1) en una ventana privada|-|Pegar|-|Añadir página…|Añadir carpeta…|-|Administrar marcadores|Mostrar la barra de marcadores',
    await nombres(),
  );
  await elige('Añadir página');
  ok('cuadro para añadir', await tipo('marcador'));
  await dor(300);
  ok('viene relleno', (await panel.locator('.mar input').nth(1).inputValue()) === U + '/dos');
  await panel.locator('.mar input').nth(1).fill('esto no vale');
  await panel.click('.mar .si');
  ok('una búsqueda no vale', await hasta(() => panel.locator('.mar .mal').isVisible()));
  // El cuadro se pone el cursor un momento después de salir: antes, lo escrito acabaría en la otra casilla.
  await dor(300);
  await panel.locator('.mar input').nth(0).fill('Mía');
  await panel.locator('.mar input').nth(1).fill('mia.test/a');
  await panel.click('.mar .si');
  ok('añadido, con el https:// puesto', await hasta(() => R(() => R.C.donde('https://mia.test/a').length > 0)));
  ok('sale en la barra', await es('QQuita,MMía'), await vista());
  await abre('#favoritos a');
  await elige('Quitar');
  ok('quitar', await es('MMía'), await vista());

  // Carpetas.
  await hueco();
  await elige('Añadir carpeta');
  ok('cuadro de carpeta', await tipo('carpeta'));
  await dor(300);
  await panel.fill('.mar input', 'Trabajo');
  await panel.press('.mar input', 'Enter');
  ok('carpeta creada, delante', await es('Trabajo,MMía'), await vista());
  await R((_, U) => {
    R.C.anade([
      { url: U + '/', titulo: 'Uno' },
      { url: U + '/dos', titulo: 'Dos' },
      { url: U + '/icono', titulo: 'Tres', carpeta: 'Trabajo' },
    ]);
  }, U);
  ok('sueltos y en carpeta', await es('Trabajo,MMía,UUno,DDos'), await vista());
  foto('barra');

  // Arrastrar: de sitio, dentro de una carpeta y fuera.
  const arrastra = async (de, ha, x) => {
    const b = await cosa(ha).boundingBox();
    await cosa(de).dragTo(cosa(ha), { targetPosition: { x: b.width * x, y: b.height / 2 } });
    await dor(250);
  };
  await arrastra('Dos', 'Mía', 0.2);
  ok('arrastrar delante de otro', await es('Trabajo,DDos,MMía,UUno'), await vista());
  await arrastra('Dos', 'Uno', 0.9);
  ok('arrastrar al final', await es('Trabajo,MMía,UUno,DDos'), await vista());
  await arrastra('Uno', 'Trabajo', 0.5);
  ok('arrastrar a una carpeta', /Trabajo\/Uno/.test(await dato()) && (await es('Trabajo,MMía,DDos')), await dato());

  // El menú de un marcador.
  await abre('#favoritos a');
  ok(
    'menú de un marcador',
    /^Abrir en una pestaña nueva\|.*\|Editar…\|Mover a\|.*\|Cortar\|Copiar\|Pegar\|-\|Quitar\|/.test(await nombres()),
    await nombres(),
  );
  await elige('Mover a', 'Trabajo');
  ok('mover desde el menú', await hasta(async () => /Trabajo\/Mía/.test(await dato())), await dato());
  await abre('#favoritos a');
  await elige('Editar');
  await tipo('marcador');
  await dor(300);
  await panel.locator('.mar input').nth(0).fill('Dos bis');
  await panel.locator('.mar select').first().selectOption({ label: 'Trabajo' });
  await panel.click('.mar .si');
  ok('editar nombre y carpeta', await hasta(async () => /Trabajo\/Dos bis/.test(await dato())), await dato());
  ok('la barra, solo con la carpeta', await es('Trabajo'), await vista());

  // Abrir la carpeta, y cortar y pegar.
  await abre('#favoritos .car', 'left');
  ok(
    'la carpeta enseña lo suyo',
    /Uno/.test(await nombres()) && /Abrir todos \(4\)$/.test(await nombres()),
    await nombres(),
  );
  ok('debajo de su botón', await R(() => R.donde.y > 80 && R.donde.x < 40), await R(() => [R.donde.x, R.donde.y]));
  await elige('Uno');
  ok('elegir uno lo abre', await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, U + '/')));
  await R(() => {
    R.C.pon({ url: 'https://mia.test/a', a: 'marcadores', carpeta: '' });
  });
  await es('Trabajo,MMía');
  await abre('#favoritos a');
  await elige('Cortar');
  ok('cortado sigue en su sitio', await es('Trabajo,MMía'));
  await abre('#favoritos .car');
  await elige('Pegar');
  ok('pegar en la carpeta lo mueve', (await es('Trabajo')) && /Trabajo\/Mía/.test(await dato()), await dato());
  await copia('https://copiada.test/x');
  await hueco();
  await elige('Pegar');
  ok('pegar una dirección copiada la añade', await hasta(() => R(() => R.C.donde('https://copiada.test/x').length)));
  await copia('no es una web');
  await hueco();
  ok('lo que no es una web no se pega', !(await elige('Pegar')));

  // Abrir todos: aquí, en otra ventana y en una privada.
  await abre('#favoritos .car');
  await elige('Abrir todos (4)');
  ok('abrir todos', await hasta(async () => (await pestanas()) === '5'), await pestanas());
  ok(
    'la primera cargada y las demás dormidas',
    (await R(() =>
      [...R.V.ventanas][0].pestanas
        .slice(1)
        .map(p => !!p.vista)
        .join(),
    )) === 'true,false,false,false',
  );
  await abre('#favoritos .car');
  await elige('Abrir todos (4) en una ventana nueva');
  ok('en una ventana nueva', await hasta(async () => (await pestanas()) === '5,4'), await pestanas());
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
  await abre('#favoritos .car');
  await elige('Abrir todos (4) en una ventana privada');
  ok(
    'en una privada',
    await hasta(() => R(() => R.V.ventanas.size === 2 && [...R.V.ventanas].at(-1).pestanas.length === 4)),
    await pestanas(),
  );
  ok('que lo es', await R(() => !![...R.V.ventanas].at(-1).privada));
  await R(async () => {
    await R.cierra([...R.V.ventanas].at(-1));
    const v = [...R.V.ventanas][0];
    for (const p of v.pestanas.slice(1)) v.cierra(p);
  });
  await dor(400);

  // Muchos: los que no caben, en el botón del final, y al ensanchar vuelven.
  await R(() => {
    R.C.anade(Array.from({ length: 24 }, (_, i) => ({ url: `https://m${i}.test/`, titulo: 'Marcador ' + i })));
  });
  const cuantos = () =>
    barra.evaluate(() => {
      const l = [...document.querySelectorAll('#favoritos > :not(#resto)')],
        r = document.getElementById('favoritos').getBoundingClientRect().right;
      return {
        se: l.filter(x => !x.hidden).length,
        no: l.filter(x => x.hidden).length,
        boton: !document.getElementById('resto').hidden,
        dentro: l.filter(x => !x.hidden).every(x => x.getBoundingClientRect().right <= r),
      };
    });
  await hasta(async () => (await cuantos()).no > 0);
  const ancha = await cuantos();
  ok('sale el botón de los demás', ancha.boton && ancha.no > 0 && ancha.dentro, ancha);
  foto('muchos');
  await R(() => {
    R.menu = null;
  });
  await barra.click('#resto');
  ok('con los que faltan', await hasta(() => R((_, n) => R.menu?.length === n, ancha.no)));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    const c = await cuantos();
    ok('caben ' + w, c.dentro && c.no > 0 === c.boton && c.se + c.no === ancha.se + ancha.no, c);
    await mira('barra ' + w, barra);
  }
  // Más de quince: pregunta antes.
  await tam(1200, 860);
  await R(() => {
    R.responde = 1;
    R.dialogos = [];
  });
  await hueco();
  await R(() => R.menu[0].click());
  await dor(300);
  ok(
    'con muchos pregunta, y se puede decir que no',
    (await R(() => R.dialogos.length)) === 1 && (await pestanas()) === '1',
  );

  // La página de Marcadores.
  let p = await va('ruster://favoritos/');
  await dor(400);
  ok('las carpetas, en su página', /Trabajo/.test(await p.innerText('main h2')));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('marcadores ' + w, p);
    foto('pagina-' + w);
  }
  await tam(1200, 860);
  await p.click('button:has-text("Nueva carpeta")');
  await p.keyboard.type('Casa');
  await p.keyboard.press('Enter');
  ok('crear una carpeta', await hasta(async () => (await p.locator('h2:has-text("Casa")').count()) === 1));
  await p.locator('select').first().selectOption({ label: 'Casa' });
  ok('mover a otra carpeta', await hasta(async () => /Casa\//.test(await dato())), await dato());
  await p.locator('h2:has-text("Trabajo") a').first().click();
  await p.keyboard.type('Oficina');
  await p.keyboard.press('Enter');
  ok('cambiar el nombre', await hasta(async () => /Oficina\//.test(await dato())));
  const antes = (await dato()).split(',').length;
  await R(() => {
    R.responde = 0;
  });
  await p.locator('h2:has-text("Oficina") a').last().click();
  ok(
    'quitar la carpeta y dejar lo suyo',
    (await hasta(async () => !/Oficina/.test(await dato()))) && (await dato()).split(',').length === antes,
    await dato(),
  );
  await R(() => {
    R.responde = 1;
  });
  await abre('#favoritos .car');
  await elige('Quitar');
  ok('o quitarlo todo', await hasta(async () => (await dato()).split(',').length === antes - 1), await dato());

  // La línea de abajo, con la barra y sin ella.
  ok('línea bajo la barra', (await linea('#favoritos')) === '1px' && (await linea('#nav')) === '0px');
  await hueco();
  await elige('Mostrar la barra');
  ok('se esconde desde su menú', await hasta(() => barra.evaluate(() => !document.querySelector('#favoritos.si'))));
  ok('y la línea pasa arriba', (await linea('#nav')) === '1px');
  foto('sin-barra');
  ok('sin tocar el alto', await R(() => [...R.V.ventanas][0].zona().y === 84));
});
