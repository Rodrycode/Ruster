'use strict';
// Reconoce la voz, en un proceso aparte. Es Moonshine, en WebAssembly. Le llega el sonido por partes desde subtitles.js y devuelve texto:
// ni ve la red ni guarda nada. Va con el paso que aguante el equipo.
const crypto = require('crypto'),
  fs = require('fs'),
  os = require('os'),
  { pathToFileURL } = require('url');
const HZ = 16000,
  /// Cada cuántos segundos de sonido se escribe. Cuanto más tarda el equipo, menos veces.
  PASO = [0.5, 2],
  /// Con más de estos segundos de retraso se tira lo atrasado: unos subtítulos viejos no sirven.
  TARDE = 8,
  /// Cada tantas frases se empieza de cero, para que no pese cada vez más.
  FRASES = 12;
const di = x => process.parentPort.postMessage(x),
  lee = ({ ruta, h }) => {
    const b = fs.readFileSync(ruta);
    if (crypto.createHash('sha256').update(b).digest('hex') !== h) throw Error('huella');
    return b;
  };
let M, voz, linea;
let cola = [],
  espera = 0, // Segundos de sonido por escribir.
  paso = PASO[0],
  viene = false;
const lista = v => {
  if (Array.isArray(v)) return v;
  const l = Array.from({ length: v?.size?.() || 0 }, (_, i) => v.get(i));
  v?.delete?.();
  return l;
};
function abre() {
  linea = new M.Stream(voz, 0);
  linea.start();
}
function pasa() {
  viene = false;
  if (!linea || espera < paso) return;
  if (espera > TARDE) {
    cola = cola.slice(-4);
    di({ justo: true });
  }
  for (const b of cola) linea.addAudio(b, HZ, 0);
  cola = [];
  espera = 0;
  const t = performance.now(),
    l = lista(linea.transcribe(0).lines),
    tarda = (performance.now() - t) / 1000;
  // Que calcular no pase de la mitad del tiempo, si se puede.
  paso = Math.min(PASO[1], Math.max(PASO[0], paso * 0.7, tarda * 2));
  if (l.length) di({ lineas: l.slice(-2).map(x => x.text || ''), tarda, paso });
  if (l.length >= FRASES && l.every(x => x.isComplete)) {
    linea.stop();
    linea.close();
    abre();
  }
}
const ORDENES = {
  async empieza({ motor, voz: archivos }) {
    // Se deja sitio para el vídeo y para lo demás.
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      value: Math.max(1, Math.min(4, (os.availableParallelism?.() || os.cpus().length) - 1)),
    });
    const [guion, wasm] = ['moonshine.mjs', 'moonshine.wasm'].map(n => motor.find(x => x.n === n));
    lee(guion);
    M = await (
      await import(pathToFileURL(guion.ruta).href)
    ).default({ wasmBinary: lee(wasm), print() {}, printErr() {} });
    voz = new M.Transcriber(
      archivos.map(x => x.n),
      archivos.map(x => new Uint8Array(lee(x))),
      2, // «tiny», de las que escuchan sobre la marcha.
      ['transcription_interval', 'return_audio_data'],
      [String(PASO[0]), 'false'],
    );
    abre();
  },
};
process.parentPort.on('message', async ({ data: { id, o, x } }) => {
  if (o === 'oye') {
    if (!linea) return;
    cola.push(x);
    espera += x.length / HZ;
    if (!viene) {
      viene = true;
      setImmediate(() => {
        try {
          pasa();
        } catch (e) {
          linea = null;
          di({ mal: String(e?.message || e) });
        }
      });
    }
    return;
  }
  try {
    di({ id, r: await ORDENES[o](x) });
  } catch (e) {
    di({ id, mal: String(e?.message || e) });
  }
});
