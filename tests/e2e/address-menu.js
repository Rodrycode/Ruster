// El botón derecho en la barra de direcciones y en las casillas del panel.
require('./harness')(async ({ R, a, ok, dor, hasta, barra, panel, va, tam, U, foto }) => {
  await tam(1200, 860);
  // El menú es del sistema y no se puede pulsar desde aquí: se guarda lo que lleva, se elige por su nombre y se cierra.
  await R(({ Menu }) => {
    Menu.buildFromTemplate = t => ({
      popup: o => {
        R.menu = t;
        R.cierraMenu = o.callback;
      },
    });
    R.Menu = Menu;
    R.magnet = [];
    R.V.Ventana.magnet = (_, t) => R.magnet.push(t);
  });
  const u = barra.locator('#u'),
    abre = async (x = u, o = {}) => {
      await R(() => {
        R.menu = null;
      });
      await x.click({ button: 'right', ...o });
      return hasta(() => R(() => !!R.menu));
    },
    cierra = async () => {
      await R(() => R.cierraMenu());
      await dor(450);
    },
    elige = async n => {
      const r = await R(async (_, n) => {
        const x = R.menu.find(y => y.label?.startsWith(n));
        if (!x || !x.enabled) return false;
        await x.click();
        R.cierraMenu();
        return true;
      }, n);
      await dor(450);
      return r;
    },
    si = () => R(() => R.menu.filter(x => x.label && x.enabled !== false).map(x => x.label)),
    copia = t => R(({ clipboard }, t) => clipboard.writeText(t), t),
    copiado = () => R(({ clipboard }) => clipboard.readText()),
    estado = () => u.evaluate(e => [e.value, e.selectionStart, e.selectionEnd, document.activeElement === e]),
    es = async (...x) => JSON.stringify(await estado()) === JSON.stringify(x),
    url = t => hasta(() => R((_, t) => [...R.V.ventanas][0].actual.url === t, t)),
    vacia = async () => {
      await u.click();
      await u.press('Control+a');
      await u.press('Delete');
    };
  const LARGA = U + '/dos?utm_source=x&id=4&fbclid=y#p';
  await va(LARGA);
  await copia('');
  await dor(300);

  // Sin el foco: se selecciona entera.
  ok('sale el menú', await abre());
  ok('la dirección queda seleccionada', await es(LARGA, 0, LARGA.length, true), await estado());
  const TODAS =
    'Buscar «|Deshacer|Rehacer|Cortar|Copiar|Copiar enlace limpio|Código QR de la página|Pegar|Pegar e ir|Eliminar|Seleccionar todo'.split(
      '|',
    );
  const nombres = await R(() => R.menu.filter(x => x.label).map(x => x.label));
  ok(
    'con todas las opciones',
    TODAS.every((t, i) => nombres[i]?.startsWith(t)),
    nombres,
  );
  ok('sin nada copiado, Pegar apagado', !(await si()).some(t => /^Pegar/.test(t)), await si());
  ok('ya está todo seleccionado', !(await si()).includes('Seleccionar todo'));
  ok(
    'copia el enlace limpio',
    (await elige('Copiar enlace')) && (await copiado()) === U + '/dos?id=4#p',
    await copiado(),
  );
  await abre();
  ok('Copiar', (await elige('Copiar')) && (await copiado()) === LARGA, await copiado());
  // Con una imagen copiada.
  await copia('');
  await R(async ({ clipboard, nativeImage }) => {
    await clipboard.writeImage?.(nativeImage.createFromBitmap(Buffer.alloc(16, 255), { width: 2, height: 2 }));
  });
  ok('con una imagen copiada también sale', (await abre()) && !(await si()).includes('Pegar'), await si());
  await cierra();

  // A medio escribir: abrir y cerrar no cambia nada.
  await vacia();
  await u.pressSequentially('gatos grandes', { delay: 15 });
  await u.evaluate(e => e.setSelectionRange(2, 5));
  await copia('perros\n  y gatos');
  await abre();
  const l = await si();
  ok(
    'busca lo seleccionado',
    l.some(t => t.startsWith('Buscar «tos» en Google')),
    l,
  );
  ok('ofrece pegar y buscar, y seleccionar todo', l.includes('Pegar y buscar') && l.includes('Seleccionar todo'), l);
  ok('sin web no hay enlace que copiar', !l.includes('Copiar enlace limpio'), l);
  await R(() => {
    [...R.V.ventanas][0].wc.focus();
  });
  await dor(300);
  await R(() => [...R.V.ventanas][0].pintaYa());
  await cierra();
  ok('al cerrarlo sigue lo escrito y lo seleccionado', await es('gatos grandes', 2, 5, true), await estado());
  ok('y las sugerencias', await R(() => [...R.V.ventanas][0].abierto?.tipo === 'sugerencias'));
  await abre();
  ok('Eliminar', (await elige('Eliminar')) && (await es('ga grandes', 2, 2, true)), await estado());
  ok('y la lista se pone al día', await hasta(() => barra.evaluate("deTexto === 'ga grandes'")));
  await abre();
  ok('Deshacer', (await elige('Deshacer')) && (await estado())[0] === 'gatos grandes', await estado());
  await abre();
  ok('Rehacer', (await elige('Rehacer')) && (await estado())[0] === 'ga grandes', await estado());
  await abre();
  ok('Seleccionar todo', (await elige('Seleccionar')) && (await es('ga grandes', 0, 10, true)), await estado());
  await abre();
  ok(
    'Cortar',
    (await elige('Cortar')) && (await estado())[0] === '' && (await copiado()) === 'ga grandes',
    await estado(),
  );
  await copia('uno\ndos');
  await abre();
  ok('Pegar junta las líneas', (await elige('Pegar')) && /^uno ?dos$/.test((await estado())[0]), await estado());
  ok('sin completar la dirección', !(await barra.evaluate('completar')));

  // Vacía.
  await vacia();
  await abre();
  const v = await si();
  ok('vacía: solo deshacer y pegar', v.every(t => /^(Deshacer|Pegar|Emojis)/.test(t)) && v.includes('Pegar'), v);
  // Lo copiado puede cambiar con el menú abierto.
  await copia(U + '/icono');
  ok('Pegar e ir usa lo de ese momento', (await elige('Pegar y buscar')) && (await url(U + '/icono')));
  ok('y la barra enseña la nueva', await hasta(async () => (await estado())[0] === U + '/icono'), await estado());
  ok('el foco pasa a la página', await R(() => [...R.V.ventanas][0].wc.isFocused()));
  await copia(U.replace('http://', '') + '/dos');
  await abre();
  ok('sin https también es una dirección', (await elige('Pegar e ir')) && (await url(U + '/dos')));
  const M = 'magnet:?xt=urn:btih:' + 'a'.repeat(40);
  await copia(M);
  await abre();
  ok('un magnet', (await elige('Pegar e ir')) && (await R(() => R.magnet[0])) === M);
  // Buscar, sin salir a la red: solo se mira adónde va.
  await R(() => {
    const V = R.V.Ventana.prototype;
    R.va = [];
    R.ir = V.ir;
    V.ir = function (t) {
      R.va.push(t);
    };
  });
  await copia('dos palabras');
  await abre();
  await elige('Buscar');
  await abre();
  await elige('Pegar y buscar');
  const f = await R(() => [R.va, R.D.busca(R.va[0] && 'x').slice(0, -1)]);
  ok('Buscar busca aunque sea una dirección', f[0][0]?.startsWith(f[1]) && /localhost/.test(f[0][0]), f);
  ok('Pegar y buscar', f[0][1] === 'dos palabras', f);

  // Las páginas de Ruster, incógnito y Tor.
  await R(() => {
    R.V.Ventana.prototype.ir = R.ir;
    [...R.V.ventanas][0].abreInterna('ruster://ajustes/');
  });
  await dor(600);
  await abre();
  ok(
    'en una página de Ruster',
    (await si()).includes('Pegar y buscar') && !(await si()).includes('Copiar enlace limpio'),
  );
  await cierra();
  for (const [n, m, b] of [
    ['incógnito', 'privada', 'Google'],
    ['Tor', 'conTor', 'DuckDuckGo'],
  ]) {
    await R((_, m) => {
      R.V[m]();
    }, m);
    await dor(1200);
    const w = await hasta(() => a.windows().findLast(p => !p.isClosed() && /toolbar\.html.*privada/.test(p.url())));
    await w.click('#u');
    await dor(200);
    await w.locator('#u').pressSequentially('hola', { delay: 15 });
    await w.locator('#u').evaluate(e => e.select());
    await abre(w.locator('#u'));
    const l = await si();
    ok(`${n}: busca en ${b}`, l.includes(`Buscar «hola» en ${b}`), l);
    const va = await R(() => {
      const v = [...R.V.ventanas].at(-1);
      let u = '';
      v.ir = t => (u = t);
      R.menu[0].click();
      R.cierraMenu();
      return u;
    });
    ok(n + ': por donde toca', m === 'conTor' ? /\.onion\//.test(va) : /google/.test(va), va);
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
    await dor(400);
  }

  // Los campos del panel.
  await va(U + '/dos');
  await R(() => {
    [...R.V.ventanas][0].abre('buscar');
  });
  await dor(400);
  const i = panel.locator('input').first();
  await i.fill('texto');
  await copia('hola');
  await abre(i);
  const c = await si();
  ok('en el panel, solo editar', c.includes('Pegar') && !c.some(t => /Buscar|enlace|ir$/.test(t)), c);
  await cierra();
  ok('y el panel sigue', (await i.inputValue()) === 'texto' && (await R(() => !![...R.V.ventanas][0].abierto)));
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.cierraPanel();
    v.pide(v.actual, 'usuario', { origen: 'a.test' });
  });
  await dor(400);
  const k = panel.locator('input[type=password]');
  await k.fill('secreta');
  await k.selectText();
  await abre(k);
  const s = await si();
  ok('en una contraseña, ni cortar ni copiar', !s.some(t => /^(Cortar|Copiar)/.test(t)) && s.includes('Pegar'), s);
  await cierra();
  // El de guardar se cierra al perder el foco, pero no por su menú.
  await R(() => {
    const v = [...R.V.ventanas][0];
    for (const x of v.actual.pedidos) x.fin(null);
    v.guardar();
  });
  await dor(500);
  const g = panel.locator('input:not([type=checkbox])').first();
  if (await g.count()) await abre(g);
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.enCasilla = true;
    v.panel.webContents.emit('blur');
  });
  await dor(300);
  ok('su menú no cierra el panel', await R(() => [...R.V.ventanas][0].abierto?.tipo === 'guardar'));
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.enCasilla = false;
    v.panel.webContents.emit('blur');
  });
  await dor(300);
  ok('sin él, se cierra como siempre', await R(() => ![...R.V.ventanas][0].abierto));
  foto('fin');
});
