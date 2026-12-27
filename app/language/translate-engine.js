'use strict';
// El motor de traducir, en un proceso aparte. Es Bergamot, el de Firefox, en WebAssembly: ni ve la red ni los archivos.
// Recibe órdenes de translate.js. No sabe de qué página es cada texto ni guarda nada.
const crypto = require('crypto'),
  fs = require('fs');
/// Cada modelo ocupa unos 60 MB: con más de estos se suelta el que lleve más tiempo sin usarse.
const JUNTOS = 4,
  ALINEA = { model: 256, lex: 64, vocab: 64, srcvocab: 64, trgvocab: 64 },
  CONFIG = Object.entries({
    'beam-size': '1',
    normalize: '1.0',
    'word-penalty': '0',
    'max-length-break': '128',
    'mini-batch-words': '1024',
    workspace: '128',
    'max-length-factor': '2.0',
    'skip-cost': 'true',
    'cpu-threads': '0',
    quiet: 'true',
    'quiet-translation': 'true',
    alignment: 'soft',
  })
    .map(([k, v]) => `            ${k}: ${v}\n`)
    .join('');
const lee = ({ ruta, h }) => {
  const b = fs.readFileSync(ruta);
  if (crypto.createHash('sha256').update(b).digest('hex') !== h) throw Error('huella');
  return b;
};
let bergamot, servicio;
const modelos = new Map();
function arranca(archivos) {
  bergamot ||= new Promise((si, no) => {
    const de = n => lee(archivos.find(x => x.n === n)),
      carga = new Function(de('bergamot.js') + '\nreturn loadBergamot')();
    const m = carga({
      INITIAL_MEMORY: 41943040,
      print() {},
      printErr() {},
      onAbort: () => no(Error('no arranca')), // Sin traducir: va al registro.
      wasmBinary: de('bergamot.wasm'),
      onRuntimeInitialized: () => queueMicrotask(() => si(m)),
    });
  });
  return bergamot;
}
function modelo(B, { k, archivos }) {
  const ya = modelos.get(k);
  if (ya) {
    modelos.delete(k);
    modelos.set(k, ya);
    return ya;
  }
  for (const [n, m] of modelos) {
    if (modelos.size < JUNTOS) break;
    m.delete();
    modelos.delete(n);
  }
  const t = {};
  for (const x of archivos) {
    const b = lee(x);
    t[x.n] = new B.AlignedMemory(b.length, ALINEA[x.n]);
    t[x.n].getByteArrayView().set(b);
  }
  const l = new B.AlignedMemoryList();
  for (const v of t.vocab ? [t.vocab] : [t.srcvocab, t.trgvocab]) l.push_back(v);
  const [, de, a] = /^(.+)-(\w+)$/.exec(k),
    m = new B.TranslationModel(
      de,
      a,
      `\n${CONFIG}            gemm-precision: int8shiftAlphaAll\n            `,
      t.model,
      t.lex,
      l,
      null,
    );
  modelos.set(k, m);
  return m;
}
const ORDENES = {
  /// `pasos`: uno o dos modelos, porque todo pasa por el inglés. `textos` llevan marcas como en HTML, y vuelven con ellas.
  async traduce({ motor, pasos, textos }) {
    const B = await arranca(motor),
      m = pasos.map(x => modelo(B, x)),
      van = new B.VectorString(),
      como = new B.VectorResponseOptions();
    servicio ||= new B.BlockingService({ cacheSize: 0 });
    let r;
    try {
      // Un texto vacío descoloca a los demás.
      const llenos = textos.map((t, i) => [t, i]).filter(([t]) => t.trim());
      for (const [t] of llenos) {
        van.push_back(t);
        como.push_back({ qualityScores: false, alignment: true, html: true });
      }
      const sale = textos.map(() => '');
      if (!llenos.length) return sale;
      r = m[1] ? servicio.translateViaPivoting(m[0], m[1], van, como) : servicio.translate(m[0], van, como);
      llenos.forEach(([, i], n) => (sale[i] = r.get(n).getTranslatedText()));
      return sale;
    } finally {
      r?.delete();
      van.delete();
      como.delete();
    }
  },
};
let cola = Promise.resolve();
process.parentPort.on('message', ({ data: { id, o, x } }) => {
  cola = cola.then(async () => {
    try {
      process.parentPort.postMessage({ id, r: await ORDENES[o](x) });
    } catch (e) {
      process.parentPort.postMessage({ id, mal: String(e?.message || e) });
    }
  });
});
