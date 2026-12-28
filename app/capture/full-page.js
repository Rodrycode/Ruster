'use strict';
// La página entera, de arriba abajo. La saca el propio motor, sin mover la página: así las cabeceras fijas salen una vez. Se pide por
// trozos, porque las gráficas no pasan de cierto tamaño y lo que sobra sale repetido, y se juntan después.
const { nativeImage } = require('electron');
const { junta, medidas } = require('./png'),
  { dentro } = require('../reading/reader');
const TROZO = 8000, // En puntos de la pantalla.
  IMAGEN = 30000, // Más alta no la abren muchos programas: se parte en varias.
  IMAGENES = 5,
  TARDA = 90e3;
const mandos = { TROZO, IMAGEN, IMAGENES, TARDA };

/// Baja un paso y espera a las imágenes de alrededor. Muchas webs no las cargan hasta que se ven.
const PASO = y => `(async () => {
  const dor = ms => new Promise(s => setTimeout(s, ms)), d = document.scrollingElement || document.documentElement;
  scrollTo({ top: ${y}, left: 0, behavior: 'instant' });
  await dor(80);
  const faltan = () => [...document.images].some(i => {
    if (i.complete) return false;
    const r = i.getBoundingClientRect();
    return r.width > 0 && r.bottom > -innerHeight && r.top < innerHeight * 2;
  });
  for (let n = 0; n < 25 && faltan(); n++) await dor(60);
  return { y: scrollY, alto: d.scrollHeight, ve: innerHeight };
})()`;
const SITIO = '({ x: scrollX, y: scrollY })',
  /// Las que no se mueven ellas, sino una parte de dentro.
  POR_DENTRO = `(() => {
    const d = document.scrollingElement || document.documentElement;
    return d.scrollHeight <= innerHeight + 4 && [...document.querySelectorAll('*')].some(e =>
      e.scrollHeight > e.clientHeight + 200 && e.clientHeight > innerHeight / 2 && e.clientWidth > innerWidth / 2 &&
      /auto|scroll/.test(getComputedStyle(e).overflowY));
  })()`;

/// Da las imágenes y por qué no está todo, si falta algo. `avanza` recibe de 0 a 1; `para`, una señal para dejarlo.
async function entera(wc, { avanza = () => {}, para } = {}) {
  const sigue = () => {
      if (para?.aborted) throw Error('cancelada');
      if (wc.isDestroyed()) throw Error('cerrada');
    },
    hasta = Date.now() + mandos.TARDA,
    puntos = wc.getZoomFactor(), // El motor da las medidas sin contar el zoom, pero el recorte lo quiere contado.
    antes = await dentro(wc, SITIO);
  sigue();
  let falta = '',
    puesto = false;
  try {
    if (await dentro(wc, POR_DENTRO)) falta = 'dentro';
    // Recorrerla puede hacerla crecer sin fin.
    for (let y = 0; ;) {
      const r = await dentro(wc, PASO(y), 5000);
      sigue();
      if (!r) break;
      avanza(Math.min(1, (r.y + r.ve) / r.alto) * 0.7);
      if (r.y + r.ve >= r.alto - 2) break;
      if (Date.now() > hasta || r.y * puntos > mandos.IMAGEN * mandos.IMAGENES) break; // Abajo se mide cuánto falta.
      y = Math.max(r.y, y) + r.ve;
    }
    await dentro(wc, 'scrollTo({ top: 0, left: 0, behavior: "instant" })');
    await new Promise(s => setTimeout(s, 250));
    sigue();
    if (!wc.debugger.isAttached()) {
      wc.debugger.attach('1.3');
      puesto = true;
    }
    const pide = (o, x) => wc.debugger.sendCommand(o, x),
      { cssContentSize: m } = await pide('Page.getLayoutMetrics'),
      ancho = Math.min(Math.round(m.width * puntos), 10000),
      total = Math.round(m.height * puntos),
      saca = (y, height) =>
        pide('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: true,
          clip: { x: 0, y, width: ancho, height, scale: 1 },
        }).then(r => Buffer.from(r.data, 'base64'));
    // Cuántos puntos salen por cada uno de la página: depende de la pantalla.
    const escala = medidas(await saca(0, 100)).alto / 100,
      paso = Math.floor(mandos.TROZO / escala),
      porImagen = Math.max(1, Math.floor(mandos.IMAGEN / escala / paso)) * paso,
      alto = Math.min(total, porImagen * mandos.IMAGENES),
      imagenes = [];
    if (alto < total) falta = 'larga';
    for (let y = 0; y < alto; y += porImagen) {
      const trozos = [],
        fin = Math.min(alto, y + porImagen);
      for (let z = y; z < fin; z += paso) {
        sigue();
        trozos.push(await saca(z, Math.min(paso, fin - z)));
        avanza(0.7 + 0.3 * (Math.min(alto, z + paso) / alto));
      }
      sigue();
      imagenes.push(await junta(trozos, b => nativeImage.createFromBuffer(b).toBitmap()));
    }
    return { imagenes, falta };
  } finally {
    if (!wc.isDestroyed()) {
      if (puesto && wc.debugger.isAttached()) wc.debugger.detach();
      if (antes) await dentro(wc, `scrollTo({ left: ${+antes.x}, top: ${+antes.y}, behavior: 'instant' })`);
    }
  }
}
module.exports = { entera, mandos };
