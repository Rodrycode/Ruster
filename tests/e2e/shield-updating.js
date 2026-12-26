// El escudo mientras se pone al día: luz al empezar, destello al acabar y nada de texto.
require('./harness')(async ({ R, ok, dor, hasta, barra, foto, tam }) => {
  await tam(1200, 860);
  // Se mira desde antes de empezar: en un equipo lento, la captura puede acabar cuando el destello ya ha pasado.
  await barra.evaluate(() => {
    window.vistas = [];
    new MutationObserver(() => window.vistas.push(document.getElementById('escudo').className)).observe(
      document.getElementById('escudo'),
      { attributes: true, attributeFilter: ['class'] },
    );
  });
  await R(() => {
    const E = process.mainModule.require(process.env.APP + '/shield/shield.js');
    R.aviso = E.avisoListas;
    const L = process.mainModule.require(process.env.APP + '/shield/lists.js');
    L.bajar = async () => {
      await new Promise(r => setTimeout(r, 2500));
      if (R.falla) throw Error('sin red');
      return { listas: [], cambia: false, estado: { mirado: Date.now(), cuantas: 33 } };
    };
    const fs = process.mainModule.require('fs');
    fs.copyFileSync(process.env.APP + '/shield/filters.dat', process.env.DATA_DIR + '/escudo.motor');
    R.E = E;
    [...R.V.ventanas][0].w.focus();
    E.actualizar();
  });
  const cl = () => barra.evaluate(() => document.getElementById('escudo').className);
  ok('se ilumina', await hasta(async () => /va/.test(await cl()), 2000));
  await dor(700);
  foto('escudo-luz');
  ok('sin texto', !/Actualizando/.test(await barra.innerText('#nav')));
  let d = false;
  await hasta(async () => (d = /destello/.test(await cl())), 5000);
  if (d) {
    await dor(250);
    foto('escudo-destello');
  }
  await dor(1500);
  const vi = await barra.evaluate(() => window.vistas);
  ok(
    'un destello al acabar',
    vi.some(x => /destello/.test(x)),
    vi,
  );
  ok('y se queda como siempre', !/va|destello/.test(await cl()));
  ok('sin texto al acabar', !/Al día/.test(await barra.innerText('#nav')));
  await R(() => {
    R.falla = true;
    R.E.actualizar().catch(() => {});
  });
  await dor(4200);
  ok(
    'si falla, no hay destello',
    !/va|destello/.test(await cl()) && /no se han podido/.test(await barra.getAttribute('#escudo', 'title')),
  );
});
