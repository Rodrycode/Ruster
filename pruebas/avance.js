// La barra de avance: cómo suma vídeo y sonido, y una bajada de verdad mirando el botón, el panel y la página de descargas.
require('./base')(async ({ a, R, ok, dor, hasta, barra, panel, foto, va }) => {
  const c = l =>
    R(
      `((l) => { const B = process.mainModule.require(process.env.APP + '/bajar.js'), r = [], f = B.cuenta(x => r.push(x)); l.forEach(f); return r })(${JSON.stringify(l)})`,
    );
  let r = await c([
    'RUSTERT|[{"format_id":"v","vcodec":"avc1","filesize":3000000},{"format_id":"a","vcodec":"none","filesize":1000000}]',
    'RUSTER|v|avc1|1500000|3000000|NA|NA|1000000|2',
    'RUSTER|v|avc1|3000000|3000000|NA|NA|NA|NA',
    'RUSTER|a|none|0|1000000|NA|NA|NA|NA',
    'RUSTER|a|none|1000000|1000000|NA|NA|NA|NA',
  ]);
  ok('suma vídeo y sonido por su peso', r.map(x => x.n).join() === '0.375,0.75,0.75,1', r);
  ok(
    'lo cuenta bien',
    r[0].nota === '37 % · vídeo · 1,5 MB de 3,0 MB · 1,0 MB/s · quedan 2 s' && /sonido/.test(r[3].nota),
    r,
  );
  r = await c([
    'RUSTERT|NA',
    'RUSTER|x|h|500|1000|1|10|NA|NA',
    'RUSTER|x|h|900|9000|2|10|NA|NA',
    'RUSTER|x|h|900|9000|1|10|NA|NA',
  ]);
  ok('por trozos y sin ir atrás', r.map(x => x.n).join() === '0.1,0.2,0.2', r);
  r = await c(['RUSTER|x|h|5000000|NA|NA|NA|NA|NA']);
  ok('sin saber el total', r[0].sin && r[0].nota === '5,0 MB', r);
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.carga(v.actual, 'https://vimeo.com/22439234');
  });
  await dor(4000);
  await panel.evaluate(() => ruster.di('baja-medio', { mp3: false, calidad: 720 }));
  const v = [];
  let fotos = 0,
    cerrado = false,
    bar = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 50000) {
    const x = await R(() => {
        const v = [...R.V.ventanas][0];
        return {
          a: R.V.Ventana.avance(v),
          l: v.abierto?.datos?.lista?.map(b => [b.estado, b.recibido, b.total, b.nota]),
        };
      }),
      b = await barra.evaluate(() => [
        document.getElementById('bajar').className,
        document.getElementById('pc').textContent,
        document.getElementById('raya').firstChild.style.width,
      ]);
    if (JSON.stringify(x) !== v.at(-1)) {
      v.push(JSON.stringify(x));
      console.log('·', ((Date.now() - t0) / 1000).toFixed(1), v.at(-1), b.join('/'));
    }
    if (x.a !== null) bar.push(x.a);
    if (!fotos && x.a === -1) {
      foto('buscando');
      fotos = 1;
    }
    if (fotos < 2 && x.a > 0.15) {
      foto('bajando');
      fotos = 2;
      await R(() => [...R.V.ventanas][0].cierraPanel());
      await dor(300);
      foto('panel-cerrado');
      cerrado = true;
    }
    if (bar.length && x.a === null) break;
    await dor(200);
  }
  ok('se vio avanzar', new Set(bar.filter(x => x > 0 && x < 1)).size >= 3, bar);
  ok(
    'sin ir atrás',
    bar.filter(x => x >= 0).every((x, i, l) => !i || x >= l[i - 1]),
    bar,
  );
  await dor(400);
  foto('acabado');
  ok(
    'al acabar, el botón se queda como siempre',
    await barra.evaluate(
      () => !document.getElementById('bajar').classList.contains('si') && !document.getElementById('pc').textContent,
    ),
  );
  ok(
    'terminó bien',
    await R(() => {
      const s = process.mainModule.require('fs'),
        d = process.env.DATOS + '/bajadas';
      return s.existsSync(d) && s.readdirSync(d).some(f => f.endsWith('.mp4'));
    }),
    v.at(-1),
  );
});
