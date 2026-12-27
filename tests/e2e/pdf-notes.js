// Dibujar, subrayar y escribir en un PDF con el visor del motor, y guardar una copia sin tocar el original.
const fs = require('fs'),
  path = require('path'),
  cp = require('child_process'),
  crypto = require('crypto');
require('./harness')(async ({ a, R, ok, dor, hasta, foto }) => {
  const D = process.env.DATA_DIR,
    P = path.join(D, 'ejemplo.pdf'),
    huella = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  const b = await R(async ({ BrowserWindow }) => {
    const w = new BrowserWindow({ show: false });
    await w.loadURL(
      'data:text/html;charset=utf-8,' +
        encodeURIComponent('<title>Contrato</title><h1>Contrato de prueba</h1><p>Página uno, con acentos: ñ á é.</p>'),
    );
    const x = (await w.webContents.printToPDF({})).toString('base64');
    w.destroy();
    return x;
  });
  fs.writeFileSync(P, Buffer.from(b, 'base64'));
  const antes = huella(P);
  // El cuadro de guardar es el del sistema: aquí contesta la prueba.
  await R(({ dialog }) => {
    R.guardar = [];
    dialog.showSaveDialog = async (_, o) => {
      R.guardar.push(o.defaultPath);
      return R.elige
        ? { canceled: false, filePath: R.elige === 'propuesto' ? o.defaultPath : R.elige }
        : { canceled: true };
    };
    R.X = process.mainModule.require(process.env.APP + '/windows/pdf.js');
  });
  const abre = async u => {
      await R((_, u) => {
        const v = [...R.V.ventanas][0];
        v.carga(v.actual, u);
      }, u);
      return hasta(() => R(() => R.X.puede([...R.V.ventanas][0].actual)), 9000);
    },
    // Lo que se mira dentro del visor.
    dentro = js =>
      R(async (_, js) => {
        const f = [...R.V.ventanas][0].wc.mainFrame.framesInSubtree.find(f => f.url.startsWith('chrome-extension://'));
        return f.executeJavaScript(`(() => {
          const todo = (r, o = []) => { for (const e of r.querySelectorAll('*')) { o.push(e); if (e.shadowRoot) todo(e.shadowRoot, o); } return o; },
            de = id => todo(document).find(e => e.id === id && e.offsetWidth);
          return ${js};
        })()`);
      }, js),
    raton = () => a.windows().findLast(x => !x.isClosed() && x.url().endsWith('.pdf')).mouse,
    trazo = async (x, y) => {
      const m = raton();
      await m.move(x, y);
      await m.down();
      for (let i = 1; i < 20; i++) {
        await m.move(x + i * 8, y + (i % 4) * 5);
        await dor(15);
      }
      await m.up();
      await dor(400);
    },
    // Con el ratón de verdad: guardar pide un gesto.
    pulsa = async id => {
      const r = await hasta(() =>
        dentro(`(e => e && (r => [r.x + r.width / 2, r.y + r.height / 2])(e.getBoundingClientRect()))(de('${id}'))`),
      );
      if (!r) throw Error('no está ' + id);
      await raton().click(r[0], r[1]);
      await dor(700);
    },
    aviso = () => R(() => [...R.V.ventanas][0].abierto?.datos.texto || ''),
    menu = () =>
      R(() => {
        const v = [...R.V.ventanas][0];
        v.menuCerrado = 0;
        v.menuPrincipal();
        const l = v.menu.map(x => x.texto).filter(t => /PDF/.test(t || ''));
        v.cierraPanel();
        return l.join();
      });

  ok('en una web no sale en el menú', !/Escribir/.test(await menu()), await menu());
  ok('se abre el visor', await abre('file://' + P));
  await dor(2500);
  ok('en un PDF, sí', /Escribir o firmar/.test(await menu()), await menu());
  await R(() => {
    const v = [...R.V.ventanas][0];
    return R.X.escribe(v, v.actual);
  });
  ok('dice que la firma es un dibujo', /no una firma digital/.test(await aviso()), await aviso());
  ok(
    'salen el lápiz, el subrayador y la goma',
    await hasta(() =>
      dentro(
        `!!document.querySelector('pdf-viewer').shadowRoot.querySelector('viewer-side-panel, viewer-bottom-toolbar')`,
      ),
    ),
  );
  await dor(600);
  await trazo(420, 330);
  ok('se dibuja', await hasta(() => dentro(`document.querySelector('pdf-viewer').hasCommittedInk2Edits_`)));
  await pulsa('highlighter');
  await trazo(420, 305);
  foto('dibujo');

  await R(() => (R.elige = ''));
  await pulsa('save');
  if (await dentro(`!!de('save-edited')`)) await pulsa('save-edited');
  ok(
    'pregunta dónde, con otro nombre',
    await hasta(() => R(() => /\(con notas\)\.pdf$/.test(R.guardar[0] || ''))),
    await R(() => R.guardar),
  );
  ok('al cancelar no guarda nada', !fs.existsSync(await R(() => R.guardar[0] || '/')));

  const guarda = async en => {
    await R((_, en) => {
      R.elige = en;
      R.guardar = [];
      [...R.V.ventanas][0].abierto = null;
    }, en);
    await pulsa('save');
    if (await dentro(`!!de('save-edited')`)) await pulsa('save-edited');
    await hasta(aviso, 5000);
    return aviso();
  };
  let t = await guarda(P);
  ok('el original no se deja pisar', /original no se cambia/.test(t), t);
  fs.symlinkSync(P, path.join(D, 'enlace.pdf'));
  t = await guarda(path.join(D, 'enlace.pdf'));
  ok('ni por un enlace', /original no se cambia/.test(t), t);

  await pulsa('text-annotate');
  await raton().click(460, 450);
  await dor(700);
  await a
    .windows()
    .findLast(x => !x.isClosed() && x.url().endsWith('.pdf'))
    .keyboard.type('Firmado: Ñoño');
  await dor(500);
  foto('texto');
  await raton().click(900, 700); // Fuera de la caja: se queda puesto.
  await dor(700);
  const textos = () =>
    dentro(`(document.querySelector('pdf-viewer').shadowRoot.querySelector('#ruster-textos')?.innerText || '')`);
  ok('el texto se queda a la vista', (await textos()) === 'Firmado: Ñoño', await textos());
  // El segundo, con letras que el PDF no trae.
  await dor(300);
  await raton().click(460, 560);
  await dor(700);
  await a
    .windows()
    .findLast(x => !x.isClosed() && x.url().endsWith('.pdf'))
    .keyboard.insertText('Привет 日本');
  await dor(400);
  await raton().click(900, 700);
  await dor(700);
  foto('puesto');
  fs.mkdirSync(path.join(D, 'copias'));
  const copia = path.join(D, 'copias', 'copia.pdf');
  t = await guarda(copia);
  ok('guarda la copia y lo dice', /Copia guardada.*no una firma digital/.test(t), t);
  ok(
    'es un PDF, más grande',
    fs.existsSync(copia) &&
      fs.readFileSync(copia).subarray(0, 5).toString() === '%PDF-' &&
      fs.statSync(copia).size > fs.statSync(P).size,
  );
  ok(
    'sin restos a medias',
    fs.readdirSync(path.dirname(copia)).join() === 'copia.pdf',
    fs.readdirSync(path.dirname(copia)),
  );
  ok('el original sigue igual', huella(P) === antes);

  ok('la copia se abre', await abre('file://' + copia));
  await dor(2500);
  foto('copia');
  ok(
    'el texto está dentro, como texto',
    cp.execFileSync('pdftotext', [copia, '-']).toString().includes('Firmado: Ñoño'),
  );
  await guarda('propuesto');
  await dor(800);
  ok(
    'sin notas, la descarga de siempre',
    await R(() => !R.guardar.length && !R.X.AVISO.includes([...R.V.ventanas][0].abierto?.datos.texto)),
    await R(() => [R.guardar, [...R.V.ventanas][0].abierto?.datos.texto]),
  );

  // Una hoja girada, con el visor girado otra vez: el texto cae donde se puso. Y varias líneas, centradas.
  const L = require('../../app/pdf/pdf-lib.min.js'),
    doc = await L.PDFDocument.create(),
    hoja = doc.addPage([420, 595]);
  hoja.setRotation(L.degrees(90));
  hoja.setCropBox(20, 30, 380, 540);
  hoja.drawText('Hoja girada', { x: 60, y: 80, size: 20, rotate: L.degrees(90) });
  const G = path.join(D, 'girada.pdf');
  fs.writeFileSync(G, await doc.save());
  const pagina = () => a.windows().findLast(x => !x.isClosed() && x.url().endsWith('.pdf'));
  for (const veces of [0, 1]) {
    await abre('file://' + G);
    await dor(2500);
    for (let i = 0; i < veces; i++) await dentro(`document.querySelector('pdf-viewer').rotateCounterclockwise()`);
    await dor(600);
    await pulsa('text-annotate');
    await dentro(
      `de('text-annotate') && todo(document).filter(e => e.localName === 'cr-icon-button' && /center/i.test(e.id + e.dataset.alignment + e.getAttribute('iron-icon') + e.getAttribute('value')))[0]?.click()`,
    );
    await raton().click(560, 330);
    await dor(700);
    await pagina().keyboard.type('Primera línea bastante larga que no cabe\nSegunda ✓');
    await dor(300);
    await raton().click(960, 740);
    await dor(700);
    foto('girada-' + veces + '-antes');
    const c = path.join(D, 'copias', `girada-${veces}.pdf`);
    t = await guarda(c);
    ok(
      'hoja girada, copia ' + veces,
      /Copia guardada/.test(t) &&
        cp.execFileSync('pdftotext', ['-raw', c, '-']).toString().replace(/\s/g, '').includes('Primeralínea'),
      t,
    );
    ok('la copia no avisa al salir ' + veces, !(await R(() => R.dialogos.some(x => /Salir de esta/.test(x[1])))));
    await abre('file://' + c);
    await dor(2500);
    for (let i = 0; i < veces; i++) await dentro(`document.querySelector('pdf-viewer').rotateCounterclockwise()`);
    await pulsa('text-annotate');
    foto('girada-' + veces + '-copia');
  }

  // Deshacer, y salir sin guardar.
  await raton().click(500, 600);
  await dor(700);
  await pagina().keyboard.type('Sobra');
  await raton().click(960, 740);
  await dor(600);
  const textosYa = () =>
    dentro(`document.querySelector('pdf-viewer').shadowRoot.querySelector('#ruster-textos')?.innerText || ''`);
  ok('otro texto', /Sobra/.test(await textosYa()), await textosYa());
  await pulsa('undo');
  ok('deshacer lo quita', !/Sobra/.test(await textosYa()), await textosYa());
  await pulsa('redo');
  ok('y rehacer lo pone', /Sobra/.test(await textosYa()));
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.carga(v.actual, 'ruster://ajustes/');
  });
  ok(
    'sin guardar, avisa al salir',
    await hasta(() => R(() => R.dialogos.some(x => /Salir de esta/.test(x[1])))),
    await R(() => R.dialogos),
  );
  await dor(700);

  // Lo que se pide desde otro sitio que no sea el visor no vale.
  await abre('file://' + P);
  const w = pagina();
  ok(
    'la página no tiene esa función de Ruster',
    await w.evaluate(() => !/pide/.test(String(window.showSaveFilePicker))),
  );
  ok(
    'ni vale pedirlo desde otra página',
    await R(async ({ ipcMain }) => {
      const f = ipcMain._invokeHandlers?.get('pdf');
      if (!f) return true;
      const v = [...R.V.ventanas][0];
      try {
        await f({ sender: v.wc, senderFrame: v.wc.mainFrame }, 'elige', { nombre: 'a.pdf' });
        return false;
      } catch (e) {
        return /no permitido/.test(e.message);
      }
    }),
  );
});
