// Con internet de verdad (no va con las demás): webs conocidas donde el aviso no debe salir, y un torrent oficial de Debian. PART=0..2
const l = [
  'elpais.com',
  'www.marca.com',
  'www.elmundo.es',
  'www.wikipedia.org',
  'www.bbc.com',
  'github.com',
  'www.amazon.es',
  'www.idealista.com',
  'www.aemet.es',
  'www.rtve.es',
  'www.youtube.com',
  'stackoverflow.com',
  'www.20minutos.es',
  'www.elconfidencial.com',
  'www.pccomponentes.com',
  'www.xataka.com',
  'www.lavanguardia.com',
  'www.theguardian.com',
  'www.reddit.com',
  'www.booking.com',
  'www.milanuncios.com',
  'www.mozilla.org',
  'open.spotify.com',
  'www.netflix.com',
];
require('./harness')(async ({ R, ok, dor, hasta, foto, tam }) => {
  const k = +(process.env.PART || 0);
  await tam(1200, 860);
  await R(() => {
    R.X = process.mainModule.require(process.env.APP + '/shield/broken-site.js');
  });
  if (k === 2) {
    const x = await R(async () => {
      const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js'),
        v = [...R.V.ventanas][0],
        t = await (await v.ses.fetch('https://cdimage.debian.org/debian-cd/current/amd64/bt-cd/')).text(),
        n = /debian-[\d.]+-amd64-netinst\.iso\.torrent/.exec(t)[0];
      G.torrent(v, 'https://cdimage.debian.org/debian-cd/current/amd64/bt-cd/' + n);
      return n;
    });
    console.log('·', x);
    ok('pregunta', await hasta(() => R(() => !![...R.V.ventanas][0].abierto?.datos?.archivos), 15000));
    await R(() => {
      const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
      G.bajaTorrent([...R.V.ventanas][0], [0]);
    });
    const e = () =>
      R(() => {
        const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
        return G.lista([...R.V.ventanas][0])[0];
      });
    ok('baja de gente de verdad', await hasta(async () => (await e())?.recibido > 2e7, 50000), await e());
    console.log('·', (await e())?.texto);
    foto('debian');
    await R(() => {
      const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js'),
        v = [...R.V.ventanas][0];
      G.haceCon(v, 'cancela-todo');
    });
    await dor(1000);
  }
  const m = l.filter((_, i) => i % 3 === k);
  await R(() => {
    for (let i = 0; i < 1; i++) new R.V.Ventana().nueva();
  });
  for (let i = 0; i < m.length; i += 2) {
    const g = m.slice(i, i + 2);
    await R(
      (_, g) =>
        g.forEach((h, j) => {
          const v = [...R.V.ventanas][j];
          v.carga(v.actual, 'https://' + h + '/');
        }),
      g,
    );
    await dor(16000);
    for (const [j, h] of g.entries()) {
      const r = await R(async (_, j) => {
        const v = [...R.V.ventanas][j],
          x = await R.X.mide(v.wc);
        return {
          rota: v.actual.rota,
          s: R.X.sospecha(x, v.actual),
          texto: x?.texto,
          media: +(x?.media || 0).toFixed(2),
          n: x?.mandos,
          url: v.actual.url.slice(0, 60),
        };
      }, j);
      ok('sin aviso: ' + h, !r.rota, r);
      console.log('·', h, JSON.stringify(r));
    }
  }
});
