'use strict';
// Un motor de mentira para las pruebas: pone cada palabra entre comillas angulares, cambia de sitio «red» y «car», y respeta las marcas.
const fs = require('fs');
process.parentPort.on('message', async ({ data: { id, x } }) => {
  for (const a of [...x.motor, ...x.pasos.flatMap(p => p.archivos)]) fs.readFileSync(a.ruta);
  if (x.textos.some(t => t.includes('ROMPE'))) return process.exit(3);
  await new Promise(s => setTimeout(s, 60));
  const r = x.textos.map(t =>
    t
      // «lost» pierde su marca, como le pasa a veces al de verdad.
      .replace(/<i i="\d+">lost<\/i>/g, 'lost')
      .replace(/<i i="(\d+)">red<\/i> <i i="(\d+)">car<\/i>/g, '<i i="$2">car</i> <i i="$1">red</i>')
      .replace(/(<[^>]*>|&\w+;)|(\p{L}+)/gu, (m, marca, p) => marca || `${p}·${x.pasos.map(y => y.k).join('+')}`),
  );
  process.parentPort.postMessage({ id, r });
});
