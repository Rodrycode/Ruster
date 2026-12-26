// El botón de bajar: dónde sale y dónde no, y una bajada de verdad de Vimeo.
require('./harness')(async ({ R, ok, dor, hasta }) => {
  const B = f =>
    R(
      `(() => { const B = process.mainModule.require(process.env.APP + '/downloads/media-download.js'); return (${f})(B) })()`,
    );
  ok('hay herramientas', await B('B => B.posible()'));
  const r = await B(
    `B => ({ si: ['https://vimeo.com/76979871','https://vimeo.com/channels/staffpicks/76979871','https://www.youtube.com/watch?v=x','https://www.youtube.com/shorts/x','https://www.ted.com/talks/uno','https://archive.org/details/x','https://streamable.com/moo','https://odysee.com/@a/b','https://www.mixcloud.com/a/b/','https://www.bilibili.com/video/BV1','https://www.dailymotion.com/video/x5','https://soundcloud.com/a/b'].filter(u => !B.conocida(u)), no: ['https://vimeo.com/','https://vimeo.com/features','https://www.youtube.com/','https://www.ted.com/','https://archive.org/','https://www.netflix.com/watch/1','https://notvimeo.com/76979871','https://www.google.com/'].filter(u => B.conocida(u)), v: [B.deVimeo('https://vimeo.com/76979871?share=copy'), B.deVimeo('https://vimeo.com/76979871/abcdef0123'), B.deVimeo('https://vimeo.com/groups/a/videos/76979871'), B.deVimeo('https://vimeo.com/ondemand/x/76979871'), B.deVimeo('https://www.dailymotion.com/video/x5')] })`,
  );
  ok('sale donde debe', !r.si.length, r.si);
  ok('y no donde no', !r.no.length, r.no);
  ok(
    'Vimeo por su reproductor',
    r.v.join() ===
      'https://player.vimeo.com/video/76979871,https://player.vimeo.com/video/76979871?h=abcdef0123,https://player.vimeo.com/video/76979871,https://vimeo.com/ondemand/x/76979871,https://www.dailymotion.com/video/x5',
    r.v,
  );
  for (const q of ['{ mp3: false, calidad: 240 }', '{ mp3: true, calidad: 128 }']) {
    const x = await B(
      `async B => { const t = B.bajar('https://vimeo.com/22439234', ${q}, false, () => {}); try { const f = await t.promesa; return [f.split('/').pop(), require('fs').statSync(f).size] } catch (e) { return ['', e.message] } finally { t.limpia() } }`.replace(
        "require('fs')",
        "process.mainModule.require('fs')",
      ),
    );
    ok('baja de Vimeo ' + q, x[0] && x[1] > 3e5, x);
    console.log('·', JSON.stringify(x));
  }
});
