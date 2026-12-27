// El gestor de contraseñas: buscar, ver, editar, añadir, exportar y comprobar quién es. Y en las webs, elegir cuenta y proponer una segura.
const http = require('http'),
  fs = require('fs');
const PAG = {
  '/entra':
    '<title>Entrar</title><h1>Entrar</h1><form action=/dentro><input id=u name=u autocomplete=username><input id=p name=p type=password><button id=b>Entrar</button></form>',
  '/alta':
    '<title>Alta</title><h1>Crea tu cuenta</h1><form action=/dentro><input id=u name=correo autocomplete=username><input id=p type=password autocomplete=new-password><input id=r type=password autocomplete=new-password><button id=b>Crear</button></form>',
  '/cambio':
    '<title>Cambio</title><h1>Cambia tu contraseña</h1><form action=/dentro><input id=v type=password autocomplete=current-password><input id=p name=nueva type=password maxlength=12><input id=r name=repite_nueva type=password maxlength=12><button id=b>Cambiar</button></form>',
  '/dentro': '<title>Dentro</title><h1>Dentro</h1>',
};
require('./harness')(async ({ R, ok, dor, hasta, pag, va, panel, tam, foto, mira, caja }) => {
  const s = http.createServer((q, r) => {
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    // Lo que se teclea llega a la página: así se ve si se entera de algo que no debe.
    r.end(
      '<!doctype html><meta name=color-scheme content="light dark"><style>input{display:block;margin:12px 0;width:260px;height:30px}</style><script>window.teclas=[];for(const t of["keydown","keyup"])addEventListener(t,e=>teclas.push(t+e.key),true)</script>' +
        (PAG[new URL(q.url, 'http://x').pathname] || 'nada'),
    );
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const puerto = s.address().port,
    U = h => `http://${h}.test:${puerto}`;
  await R((_, U) => {
    const O = (R.O = process.mainModule.require(process.env.APP + '/storage/owner.js'));
    R.preguntas = [];
    R.contesta = true;
    O.mandos.sistema = {
      hay: async () => true,
      pide: async m => {
        R.preguntas.push(m);
        return R.contesta;
      },
    };
    O.deCero();
    const g = R.D.claves;
    g.guarda('https://banco.test', 'ana', 'Secreta-1');
    g.guarda('https://foro.test', '', 'Secreta-2');
    g.guarda(U + '', 'ana@correo.test', 'De-Ana-77');
    g.guarda(U + '', 'eva@correo.test', 'De-Eva-88');
  }, U('tienda'));
  await tam(1200, 860);
  const texto = async p => (await p.innerText('main')).replace(/\s+/g, ' '),
    fila = (p, t) => p.locator('.f', { hasText: t }),
    preguntas = () => R(() => R.preguntas.splice(0).length),
    guardadas = () => R(() => R.D.claves.todas().map(x => [x.o, x.u, R.D.claves.abre(x)].join(' ')));

  // La página.
  let p = await va('ruster://claves/');
  await hasta(() => fila(p, 'banco.test').isVisible());
  const recibe = await p.evaluate(async () => JSON.stringify(await ruster.di('claves')));
  ok('la lista no lleva ninguna contraseña', !/Secreta|De-Ana|"p"/.test(recibe), recibe);
  ok('dice que pregunta quién eres', await hasta(async () => /te pregunta quién eres/.test(await texto(p))));
  for (const [w, h] of [
    [1360, 900],
    [560, 640],
  ]) {
    await tam(w, h);
    await mira('contraseñas ' + w, p);
    foto('lista-' + w);
  }
  await tam(1200, 860);
  await p.fill('input[type=search]', 'EVA@');
  ok(
    'se busca por usuario',
    (await fila(p, 'eva@correo').count()) === 1 && (await fila(p, 'banco.test').count()) === 0,
  );
  await p.fill('input[type=search]', 'zzz');
  ok('y si no hay, lo dice', /Ninguna con esa web/.test(await texto(p)));
  await p.fill('input[type=search]', '');

  await R(() => (R.contesta = false));
  await fila(p, 'banco.test').getByText('Ver', { exact: true }).click();
  await hasta(() => R(() => R.preguntas.length === 1));
  await dor(200);
  ok('sin comprobar quién es no se ve', !/Secreta-1/.test(await texto(p)) && (await preguntas()) === 1);
  await fila(p, 'banco.test').getByText('Copiar').click();
  await fila(p, 'banco.test').getByText('Editar').click();
  await p.getByText('Exportar…').click();
  await hasta(() => R(() => R.preguntas.length === 3));
  await dor(200);
  ok(
    'ni se copia, ni se edita, ni se exporta',
    (await preguntas()) === 3 &&
      (await R(({ clipboard }) => clipboard.readText())) !== 'Secreta-1' &&
      !(await p.locator('.edita').count()) &&
      !(await R(() => R.dialogos.some(x => /Exportar/.test(x[1])))),
  );
  await R(() => (R.contesta = true));
  await p.evaluate(() => {
    const antes = setTimeout;
    window.setTimeout = (f, ms, ...x) => (ms === 30000 ? ((window.tapa = f), 0) : antes(f, ms, ...x));
  });
  await fila(p, 'banco.test').getByText('Ver', { exact: true }).click();
  ok('al comprobarlo se ve', await hasta(async () => /ana · Secreta-1/.test(await texto(p))), await texto(p));
  await dor(300);
  foto('vista');
  await fila(p, 'foro.test').getByText('Copiar').click();
  ok(
    'la de una web sin usuario',
    await hasta(async () => (await R(({ clipboard }) => clipboard.readText())) === 'Secreta-2'),
  );
  ok('y vale un minuto', (await preguntas()) === 1);
  await p.evaluate(() => window.tapa());
  ok('se tapa sola', !/Secreta-1/.test(await texto(p)));

  await fila(p, 'banco.test').getByText('Editar').click();
  const casilla = n => p.locator('.edita').getByLabel(n);
  await hasta(() => casilla('Usuario').isVisible());
  ok('al editar, la contraseña va tapada', (await casilla('Contraseña').getAttribute('type')) === 'password');
  await dor(300);
  await mira('editar', p);
  foto('editar');
  await casilla('Usuario').fill('ana.nueva');
  await p.locator('.edita').getByText('Guardar').click();
  ok(
    'cambiar el usuario no deja la de antes',
    await hasta(async () => {
      const l = (await guardadas()).filter(x => x.includes('banco'));
      return l.length === 1 && l[0] === 'https://banco.test ana.nueva Secreta-1';
    }),
    await guardadas(),
  );
  await p.getByText('Añadir…').click();
  await hasta(() => casilla('Web').isVisible());
  await p.locator('.edita').getByText('Guardar').click();
  ok('sin la web no se añade', await hasta(async () => /Escribe la dirección de la web/.test(await texto(p))));
  await casilla('Web').fill('nueva.test/entrar');
  await casilla('Usuario').fill('ana');
  await p.locator('.edita').getByText('Generar una segura').click();
  const g = await hasta(() => casilla('Contraseña').inputValue());
  ok('genera una de 20', g?.length === 20, g);
  await tam(560, 640);
  await mira('añadir 560', p);
  foto('anadir-560');
  await tam(1200, 860);
  await p.locator('.edita').getByText('Guardar').click();
  ok('y se guarda en su web', await hasta(async () => (await guardadas()).includes(`https://nueva.test ana ${g}`)));
  await R(() => (R.dialogos = []));
  await p.getByText('Añadir…').click();
  await casilla('Web').fill('https://nueva.test');
  await casilla('Usuario').fill('ana');
  await casilla('Contraseña').fill('otra');
  await p.locator('.edita').getByText('Guardar').click();
  ok('si ya hay una, avisa', await hasta(() => R(() => R.dialogos.some(x => /Ya hay una/.test(x[1])))));
  ok('y queda una', await hasta(async () => (await guardadas()).filter(x => x.includes('nueva.test')).length === 1));
  const csv = await R(({ dialog }) => {
    const f = R.D.carpeta() + '/claves.csv';
    dialog.showSaveDialog = async () => ({ filePath: f });
    return f;
  });
  await p.getByText('Exportar…').click();
  ok('exporta', await hasta(() => fs.existsSync(csv)));
  ok('avisa antes de que no va cifrado', await R(() => R.dialogos.some(x => /Exportar todas/.test(x[1]))));
  const t = fs.readFileSync(csv, 'utf8');
  ok('van todas', t.includes('https://banco.test,ana.nueva,Secreta-1') && t.trim().split('\r\n').length === 6, t);
  ok('solo la puede leer su dueño', process.platform === 'win32' || (fs.statSync(csv).mode & 0o77) === 0);

  // En una web con dos cuentas.
  const lista = () => R(() => { const v = [...R.V.ventanas].at(-1); return v.abierto?.tipo === 'rellenar' && v.panel.getVisible() ? v.abierto.datos : null; }), // prettier-ignore
    valor = (w, i) => w.locator(i).inputValue(),
    // Las de Playwright no pasan por la ventana; estas, como las de una persona.
    tecla = k =>
      R((_, k) => {
        for (const type of ['keyDown', 'keyUp']) [...R.V.ventanas][0].wc.sendInputEvent({ type, keyCode: k });
      }, k);
  let w = await va(U('tienda') + '/entra');
  await dor(300);
  await w.click('#p');
  let d = await hasta(lista);
  ok('con dos cuentas sale la lista', d?.lista?.length === 2, d);
  ok('sin contraseñas dentro', !/De-Ana|De-Eva/.test(JSON.stringify(d)));
  ok('y la web no tiene nada', !(await valor(w, '#u')) && !(await valor(w, '#p')));
  await dor(400);
  const b = await caja('cuentas'),
    r = await w.evaluate(() => document.querySelector('#p').getBoundingClientRect().bottom);
  const z = await R(() => [...R.V.ventanas][0].zona());
  ok('pegada debajo del campo', Math.abs(b.b.y - (z.y + r)) < 6 && b.b.x < 40, { b: b.b, r, z });
  await mira('cuentas', panel);
  foto('cuentas');
  await tecla('Down');
  await tecla('Down');
  await tecla('Return');
  ok(
    'se elige con el teclado',
    await hasta(async () => (await valor(w, '#u')) === 'ana@correo.test' && (await valor(w, '#p')) === 'De-Ana-77'),
    [await valor(w, '#u')],
  );
  ok(
    'la web no ve esas teclas',
    !(await w.evaluate(() => window.teclas.join())),
    await w.evaluate(() => window.teclas.join()),
  );
  w = await va(U('tienda') + '/entra?2');
  await dor(300);
  await w.click('#u');
  await hasta(lista);
  await dor(450);
  await panel.getByText('eva@correo.test').click();
  ok('o con el ratón', await hasta(async () => (await valor(w, '#p')) === 'De-Eva-88'));
  ok('y se cierra', !(await lista()));
  w = await va(U('tienda') + '/entra?3');
  await dor(300);
  await w.click('#u');
  await hasta(lista);
  await tecla('Escape');
  ok('Escape la quita', await hasta(async () => !(await lista())));
  await w.click('#u');
  ok('y pulsar otra vez la saca', !!(await hasta(lista)));
  await w.keyboard.type('eva@correo.test');
  ok('al escribir se va', await hasta(async () => !(await lista())));
  await w.keyboard.press('Tab');
  ok('con el usuario escrito, su contraseña', await hasta(async () => (await valor(w, '#p')) === 'De-Eva-88'));
  w = await va(U('otra') + '/entra');
  await w.click('#p');
  await dor(500);
  ok('en otra web, nada', !(await lista()) && !(await valor(w, '#p')));

  // Registrarse.
  w = await va(U('nuevo') + '/alta');
  await dor(300);
  await w.fill('#u', 'ana@correo.test');
  await w.click('#p');
  d = await hasta(lista);
  ok('en un registro propone una segura', d?.que === 'nueva' && d.propuesta.length === 20, d);
  ok('sin ponerla', !(await valor(w, '#p')));
  await dor(400);
  await mira('propuesta', panel);
  foto('propuesta');
  await panel.locator('.aj input[type=checkbox]').click();
  const sin = await hasta(async () => {
    const x = await panel.locator('#propuesta').innerText();
    return /^[a-zA-Z0-9]{20}$/.test(x) && x;
  });
  ok('sin símbolos, si se quiere', !!sin);
  await panel.getByText('Usar una contraseña segura').click();
  ok(
    'rellena las dos casillas',
    await hasta(async () => (await valor(w, '#p')) === sin && (await valor(w, '#r')) === sin),
  );
  await w.click('#b');
  const tipo = q => hasta(() => R((_, q) => [...R.V.ventanas][0].enPanel?.tipo === q, q));
  ok('y al enviar ofrece guardarla', await tipo('guardar-clave'));
  await dor(300);
  await panel.click('button.si');
  ok('queda guardada', await hasta(async () => (await guardadas()).includes(`${U('nuevo')} ana@correo.test ${sin}`)));
  await R(() => (R.D.datos().generador = { largo: 20, simbolos: true }));
  w = await va(U('cambio') + '/cambio');
  await dor(300);
  await w.click('#v');
  await dor(400);
  ok('en la actual no propone nada', !(await lista()));
  await w.click('#p');
  d = await hasta(lista);
  ok('en la nueva sí, y que quepa', d?.propuesta?.length === 12, d);

  // De incógnito: la que se propusiera se perdería. Y donde avisa el antiphishing no se rellena.
  await R((_, u) => R.V.privada(u), U('incognita') + '/alta');
  w = await pag(U('incognita'));
  await dor(500);
  await w.click('#p');
  await dor(500);
  ok('de incógnito no propone', !(await lista()));
  await R(async () => {
    await R.cierra([...R.V.ventanas].at(-1));
    const H = process.mainModule.require(process.env.APP + '/shield/phishing.js');
    R.marcada = H.marcada;
    H.marcada = () => true;
  });
  w = await va(U('tienda') + '/entra?4');
  await dor(300);
  await w.click('#p');
  await dor(500);
  ok('en una web marcada, nada', !(await lista()) && !(await valor(w, '#p')));
  s.closeAllConnections();
  s.close();
});
