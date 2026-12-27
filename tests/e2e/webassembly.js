// Un programa WebAssembly que se sale de su memoria recibe un error y la página sigue. Antes se cerraba la pestaña: así caía eBay al
// comprobar que no es un robot.
require('./harness')(async ({ R, ok, hasta, foto }) => {
  await R(({ app }) => {
    const V = process.mainModule.require(process.env.APP + '/windows/window.js');
    globalThis.W = { V, v: [...V.ventanas][0], caidas: 0 };
    app.on('render-process-gone', () => globalThis.W.caidas++);
    // (func (export "f") (param i32) (result i32) local.get 0  i32.load), con 64 KB de memoria.
    const B =
        '0,97,115,109,1,0,0,0,1,6,1,96,1,127,1,127,3,2,1,0,5,3,1,0,1,7,9,2,1,109,2,0,1,102,0,0,10,9,1,7,0,32,0,40,2,0,11',
      prueba = `const f = new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array([${B}]))).exports.f, r = [];
      for (const x of [0, 65532, 65536, 155612144, -8]) try { r.push(f(x)) } catch (e) { r.push(e.name) }`,
      pagina = `<title>WebAssembly</title><h1 id=h></h1><script>
        { ${prueba}; h.textContent = r.join(' ') }
        new Worker(URL.createObjectURL(new Blob([${JSON.stringify(prueba + ';postMessage(r.join(" "))')}]))).onmessage = e => { h.textContent += ' | ' + e.data };
      </script>`;
    globalThis.W.v.carga(globalThis.W.v.actual, 'data:text/html,' + encodeURIComponent(pagina));
  });
  const lee = () =>
      R(async () => {
        const c = globalThis.W.v.actual.vista?.webContents;
        if (globalThis.W.caidas) return 'se ha cerrado la pestaña';
        return c
          ? Promise.race([
              c.executeJavaScript('window.h?.textContent').catch(() => ''),
              new Promise(z => setTimeout(z, 800)),
            ])
          : '';
      }),
    bien = '0 0 RuntimeError RuntimeError RuntimeError';
  await hasta(async () => /\||cerrado/.test((await lee()) || ''), 12000);
  const r = await lee();
  ok('salirse de la memoria da un error, en la página y en un hilo aparte', r === bien + ' | ' + bien, r);
  ok('la pestaña no se cierra', (await R(() => globalThis.W.caidas)) === 0);
  await foto('webassembly');
});
