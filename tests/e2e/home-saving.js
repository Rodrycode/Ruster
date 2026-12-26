// La estrella: guardar una página en una o varias columnas, y que en una privada no se enseñe nada.
const fs = require('fs'),
  path = require('path');
require('./harness')(async ({ a, R, ok, dor, hasta, barra, panel, tam, foto, mira, caja, va, U }) => {
  await tam(1200, 860);
  await R(() => {
    R.D.datos().tipoInicio = 'avanzada';
  });
  await va(U + '/dos');
  await dor(400);
  const abre = async () => {
      await barra.click('#estrella');
      await hasta(() => R(() => [...R.V.ventanas][0].abierto?.tipo === 'guardar'));
      await dor(250);
    },
    en = () => R((_, u) => R.C.donde(u).map(id => R.C.todas().find(c => c.id === id).nombre), U + '/dos'),
    llena = () => barra.evaluate(() => document.getElementById('estrella').classList.contains('si')),
    marca = t => panel.locator('.gua label').filter({ hasText: t }).locator('input');
  await abre();
  ok('abrir la estrella no guarda nada', !(await en()).length && !(await llena()));
  ok('está Marcadores', (await panel.locator('.gua label').allInnerTexts()).join() === 'Marcadores');
  await marca('Marcadores').click();
  ok('guardar en Marcadores', await hasta(async () => (await en()).join() === 'Marcadores'));
  ok('la estrella se llena', await hasta(llena));
  await panel.fill('.gua form input', 'Lecturas');
  await panel.press('.gua form input', 'Enter');
  ok('crear una sin cerrar, y guardar en ella', await hasta(async () => (await en()).join() === 'Marcadores,Lecturas'));
  ok(
    'sigue abierto, con las dos marcadas',
    await hasta(async () => (await panel.locator('.gua input:checked').count()) === 2),
  );
  await caja('guardar');
  await mira('guardar', panel);
  foto('guardar');
  await marca('Marcadores').click();
  ok('quitar de una', await hasta(async () => (await en()).join() === 'Lecturas'));
  ok('y sigue llena', await llena());
  await panel.locator('.gua .b .si').click();
  await dor(300);
  await abre();
  ok('recuerda dónde está', (await marca('Lecturas').isChecked()) && !(await marca('Marcadores').isChecked()));
  await R(() => [...R.V.ventanas][0].cierraPanel());
  ok('con el título de la página', await R(() => R.C.guardadas()[0].titulo === 'Dos'));

  // Se conserva en el disco, y al borrar el historial no se pierde.
  await R(() => R.D.ya());
  const d = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'datos.json'), 'utf8'));
  ok('queda guardado', d.paginas.length === 1 && d.columnas.at(-1).paginas.length === 1);
  let p = await va('ruster://ajustes/#privacidad');
  await dor(400);
  await p.locator('button.b').filter({ hasText: 'Borrar' }).click();
  await dor(500);
  p = await va('ruster://inicio/');
  ok('borrado el historial, lo guardado sigue', await hasta(async () => /Dos/.test(await p.innerText('#cols'))));
  ok('y lo visitado no sale', await hasta(async () => (await p.locator('.fila').count()) === 1));

  await R(() => {
    R.V.privada();
  });
  await dor(1200);
  const q = a.windows().findLast(p => p.url() === 'ruster://inicio/');
  ok('privada: solo el buscador', (await q.locator('.fila').count()) === 0 && !/Dos/.test(await q.innerText('body')));
  ok(
    'privada: no contesta',
    await q.evaluate(
      async () => (await ruster.di('columnas')) === null && (await ruster.di('paginas-busca', 'Dos')) === null,
    ),
  );
  await mira('inicio privada', q);
  foto('privada');
});
