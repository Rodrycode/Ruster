'use strict';
// Un reconocedor de mentira para las pruebas: dice qué tono está oyendo.
process.parentPort.on('message', ({ data: { id, o, x } }) => {
  if (o !== 'oye') return process.parentPort.postMessage({ id });
  let n = 0,
    pico = 0;
  for (let i = 1; i < x.length; i++) {
    if (x[i - 1] < 0 && x[i] >= 0) n++;
    pico = Math.max(pico, Math.abs(x[i]));
  }
  if (pico < 0.01) return;
  const hz = Math.round((n * 16000) / x.length / 50) * 50;
  process.parentPort.postMessage({ lineas: ['Primera frase, que ya es de antes y no cabe entera con la otra.', `Oigo un tono de ${hz}`] });
});
