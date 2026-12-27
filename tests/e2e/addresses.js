// Los datos de contacto: guardarlos, elegir ficha en un formulario, y lo que no puede pasar: campos escondidos, marcos, Tor y webs marcadas.
const http = require('http'),
  fs = require('fs');
const CAMPOS = `<label>Nombre<input name=nombre></label><label>Apellidos<input name=apellidos></label>
<label>Correo electrónico<input name=email type=email></label><label>Teléfono<input name=tel type=tel maxlength=9></label>
<label>Dirección<input name=direccion></label><label>Código postal<input name=cp></label><label>Ciudad<input name=ciudad></label>
<label>País<select name=pais><option value="">Elige<option value=FR>Francia<option value=ES>España</select></label>
<label>Provincia<select name=provincia><option value="">Elige<option value=28>Madrid<option value=48>Bizkaia</select></label>`;
const PAG = {
  '/envio': `<title>Envío</title><h1>Datos de envío</h1><form action=/hecho>${CAMPOS}
<input name=empresa autocomplete=organization style="opacity:0"><input name=nif style="position:absolute;left:-999px">
<div style="height:0;overflow:hidden"><input name=direccion2 autocomplete=address-line2></div>
<input type=hidden name=correo2 autocomplete=email><button id=b>Continuar</button></form>`,
  // Las provincias llegan un rato después de elegir el país.
  '/tarda': `<title>Tarda</title><h1>Envío</h1><form>${CAMPOS.replace(/<option value=28>.*Bizkaia/, '')}</form><script>
document.querySelector('[name=pais]').onchange=e=>setTimeout(()=>{document.querySelector('[name=provincia]').innerHTML='<option value="">Elige<option value=B>Barcelona<option value=BI>Vizcaya/Bizkaia'},300)</script>`,
  '/marco':
    '<title>Marco</title><h1>Fuera</h1><iframe id=m width=600 height=500 src="//otra.test:PUERTO/envio"></iframe>',
  '/entrar':
    '<title>Entrar</title><form><input id=u name=email type=email autocomplete=email><input type=password id=p></form>',
  '/hecho': '<title>Hecho</title><h1>Hecho</h1>',
};
require('./harness')(async ({ R, ok, dor, hasta, pag, va, panel, tam, foto, mira }) => {
  const s = http.createServer((q, r) => {
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    r.end(
      '<!doctype html><meta name=color-scheme content="light dark"><style>label{display:block;margin:6px 0}input,select{display:block;width:260px;height:26px}</style>' +
        (PAG[new URL(q.url, 'http://x').pathname] || 'nada').replaceAll('PUERTO', s.address().port),
    );
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://tienda.test:${s.address().port}`;
  await tam(1200, 860);
  const fichas = () => R(() => R.A.lista()),
    texto = async p => (await p.innerText('main')).replace(/\s+/g, ' ');
  await R(() => (R.A = process.mainModule.require(process.env.APP + '/storage/addresses.js')));

  // En Ajustes.
  let p = await va('ruster://ajustes/#datos');
  await hasta(() => p.getByText('Añadir…').isVisible());
  await p.getByText('Añadir…').click();
  const c = n => p.locator('.edita').getByLabel(n, { exact: true });
  await hasta(() => c('Ciudad').isVisible());
  // El foco va solo a la primera casilla, un momento después de salir.
  await hasta(() => p.evaluate(() => !!document.activeElement?.closest('.edita')));
  ok('el país empieza en España', (await c('País').inputValue()) === 'ES');
  for (const [k, v] of Object.entries({
    'Nombre de la ficha': 'Casa',
    Nombre: 'Ana',
    Apellidos: 'García López',
    Correo: 'ana@correo.test',
    Teléfono: '+34 600 11 22 33',
    Dirección: 'Gran Vía 1',
    'Piso, puerta…': '2.º B',
    'Código postal': '48001',
    Ciudad: 'Bilbao',
    Provincia: 'Vizcaya',
    Empresa: 'Mi Empresa',
    NIF: '00000000T',
  }))
    await c(k).fill(v);
  for (const [w, h] of [
    [1200, 860],
    [560, 760],
  ]) {
    await tam(w, h);
    await mira('ficha ' + w, p);
    foto('ficha-' + w);
  }
  await tam(1200, 860);
  await p.locator('.edita').getByText('Guardar').click();
  ok('se guarda', await hasta(async () => (await fichas()).length === 1));
  ok('sale en la lista', await hasta(async () => /Casa Ana García López · Gran Vía 1 · Bilbao/.test(await texto(p))), await texto(p)); // prettier-ignore
  await mira('fichas', p);
  foto('fichas');
  const disco = await R(() => R.A.archivo());
  ok('en el disco no se lee', !/Ana|Bilbao|600|Casa/.test(fs.readFileSync(disco, 'utf8')));
  await R(() => R.A.pon({ etiqueta: 'Trabajo', nombre: 'Ana', direccion: 'Calle Sol 3', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', pais: 'ES' })); // prettier-ignore

  // En un formulario.
  const lista = () => R(() => { const v = [...R.V.ventanas].at(-1); return v.abierto?.tipo === 'rellenar' && v.panel.getVisible() ? v.abierto.datos : null; }), // prettier-ignore
    valores = w =>
      w.evaluate(() => Object.fromEntries([...document.querySelectorAll('input,select')].map(i => [i.name, i.value]))),
    elige = async (n, pn = panel) => {
      await dor(450);
      await pn.locator('.una').nth(n).click();
    };
  let w = await va(U + '/envio');
  await dor(300);
  await w.fill('[name=ciudad]', 'Sestao');
  await w.click('[name=nombre]');
  const d = await hasta(lista);
  ok('salen las dos fichas', d?.lista?.length === 2, d);
  ok('dice lo que va a rellenar', /nombre.*correo.*dirección/.test(d.lista[0].r) && !/ciudad|empresa|NIF/.test(d.lista[0].r), d.lista[0]); // prettier-ignore
  ok(
    'la web no recibe nada hasta elegir',
    Object.entries(await valores(w)).every(([k, v]) => k === 'ciudad' || !v),
    await valores(w),
  );
  await dor(300);
  await mira('lista', panel);
  foto('lista');
  await elige(0);
  ok('rellena', await hasta(async () => (await valores(w)).nombre === 'Ana'));
  let v = await valores(w);
  ok(
    'cada cosa en su sitio',
    v.apellidos === 'García López' &&
      v.email === 'ana@correo.test' &&
      v.direccion === 'Gran Vía 1, 2.º B' &&
      v.cp === '48001',
    v,
  );
  ok('los desplegables también', v.pais === 'ES' && v.provincia === '48', v);
  ok('el teléfono, que quepa', v.tel === '600112233', v);
  ok('lo escrito no se pisa', v.ciudad === 'Sestao', v);
  ok('en lo escondido, nada', !v.empresa && !v.nif && !v.direccion2 && !v.correo2, v);
  foto('relleno');
  await hasta(() => panel.getByText('Deshacer').isVisible());
  await panel.getByText('Deshacer').click();
  ok('se puede deshacer', await hasta(async () => !(await valores(w)).nombre));
  v = await valores(w);
  ok('y queda como estaba', v.ciudad === 'Sestao' && !v.pais && !v.email && !v.provincia, v);

  w = await va(U + '/tarda');
  await dor(300);
  await w.click('[name=direccion]');
  await hasta(lista);
  await elige(0);
  ok('las provincias que llegan tarde', await hasta(async () => (await valores(w)).provincia === 'BI'), await valores(w)); // prettier-ignore

  w = await va(U + '/entrar');
  await dor(300);
  await w.click('#u');
  await dor(500);
  ok('en el correo de entrar no molesta', !(await lista()));
  w = await va(U + '/marco');
  await dor(500);
  await w.frameLocator('#m').locator('[name=nombre]').click();
  await dor(500);
  ok('en un marco de otra web, nada', !(await lista()));

  // Al enviar otros datos ofrece guardarlos.
  const pide = q => hasta(() => R((_, q) => [...R.V.ventanas][0].enPanel?.tipo === q, q));
  w = await va(U + '/envio?2');
  await dor(300);
  await R(() => (R.fichas = R.A.lista()));
  for (const [k, t] of Object.entries({
    nombre: 'Eva',
    apellidos: 'Ruiz',
    direccion: 'Rúa Nova 7',
    cp: '15001',
    ciudad: 'A Coruña',
  }))
    // prettier-ignore
    await w.fill(`[name=${k}]`, t);
  await w.selectOption('[name=pais]', 'ES');
  await w.click('#b');
  ok('ofrece guardarlos', await pide('guardar-direccion'));
  await dor(300);
  await mira('guardar', panel);
  foto('guardar');
  await panel.click('button.si');
  ok('se guardan', await hasta(async () => (await fichas()).length === 3));
  const e = (await fichas()).at(-1);
  ok('bien repartidos', e.nombre === 'Eva' && e.apellidos === 'Ruiz' && e.cp === '15001' && e.pais === 'ES', e);
  const envia = async n => {
    w = await va(U + '/envio?' + n);
    await dor(300);
    for (const [k, t] of Object.entries({ nombre: 'Leo', direccion: 'Calle ' + n, cp: '1', ciudad: 'Vigo' }))
      await w.fill(`[name=${k}]`, t);
    await w.click('#b');
  };
  await envia(3);
  await pide('guardar-direccion');
  await dor(300);
  await panel.getByText('Nunca aquí').click();
  await dor(200);
  await envia(4);
  await dor(700);
  ok('con «Nunca aquí» no vuelve a preguntar', !(await R(() => [...R.V.ventanas][0].enPanel)));
  p = await va('ruster://ajustes/#datos');
  ok('y se puede cambiar en Ajustes', await hasta(async () => /No preguntar en http:\/\/tienda/.test(await texto(p))));

  // Donde avisa el antiphishing no se rellena.
  await R(() => {
    const H = process.mainModule.require(process.env.APP + '/shield/phishing.js');
    R.marcada = H.marcada;
    H.marcada = () => true;
  });
  w = await va(U + '/envio?5');
  await dor(300);
  await w.click('[name=nombre]');
  await dor(500);
  ok('en una web marcada, nada', !(await lista()));
  await R(() => (process.mainModule.require(process.env.APP + '/shield/phishing.js').marcada = R.marcada));

  // De incógnito, solo si se pide. Con Tor, ni así.
  const pideCon = () =>
    R(({ Menu }) => {
      const v = [...R.V.ventanas].at(-1),
        wc = v.wc,
        antes = Menu.buildFromTemplate;
      let m = [];
      Menu.buildFromTemplate = t => ({ popup: () => (m = t) });
      v.menuPagina(v.actual, { isEditable: true, formControlType: 'input-text', frame: wc.mainFrame, editFlags: {}, selectionText: '', mediaType: 'none', x: 1, y: 1 }); // prettier-ignore
      Menu.buildFromTemplate = antes;
      const x = m.find(x => x.label === 'Rellenar con mis datos');
      x?.click();
      return !!x;
    });
  await R((_, u) => void R.V.privada(u), U + '/envio?6');
  w = await pag(U + '/envio?6');
  await dor(700);
  await w.click('[name=nombre]');
  await dor(500);
  ok('de incógnito no sale sola', !(await lista()));
  await w.click('[name=nombre]', { button: 'right' });
  ok('se puede pedir', await pideCon());
  ok('y entonces sale', !!(await hasta(lista)));
  const suyo = await R(() => [...R.V.ventanas].at(-1).panel.webContents.id);
  await dor(450);
  await R(({ webContents }, id) => webContents.fromId(id).executeJavaScript('document.querySelector(".una").click()'), suyo); // prettier-ignore
  ok('y rellena', await hasta(async () => (await valores(w)).nombre === 'Ana'));
  await w.fill('[name=direccion]', 'Secreta 9');
  await w.click('#b');
  await dor(700);
  ok('pero no ofrece guardar nada', !(await R(() => [...R.V.ventanas].at(-1).actual.pedidos.length)));
  const tor = await R(() => {
    const v = [...R.V.ventanas].at(-1);
    v.tor = true;
    return true;
  });
  await R((_, u) => { const v = [...R.V.ventanas].at(-1); v.actual.vista.webContents.loadURL(u); }, U + '/envio?7'); // prettier-ignore
  w = await pag(U + '/envio?7');
  await dor(500);
  await w.click('[name=nombre]', { button: 'right' });
  ok('con Tor no está en el menú', tor && !(await pideCon()));
  await w.click('[name=nombre]');
  await dor(500);
  ok('ni sale sola', !(await lista()));
  s.closeAllConnections();
  s.close();
});
