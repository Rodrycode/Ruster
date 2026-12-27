// npm run update:models: apunta en app/language/pieces.json de dónde se bajan los traductores y los que escuchan, con su tamaño y su huella.
// Para actualizar: cambiar aquí la versión, ejecutar esto, probar y revisar el cambio. Nada de esto va en el instalador.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { RAIZ, di } from './common.mjs';

/// Traducir: Bergamot y sus modelos, los de Firefox (MPL-2.0 los dos). El guion que lo arranca va con esa versión del programa.
/// Salen del depósito público que anuncia https://github.com/mozilla/translations. El de Firefox no atiende a navegadores como Ruster.
const BERGAMOT = { guion: '48d55cf7ec80093903e2ef7f58b61a84a22ef716' };
/// Reconocer la voz: Moonshine (MIT, y también estos modelos). Los que no son «streaming», fuera del inglés, no se pueden usar para vender.
const MOONSHINE = {
  version: '0.1.6',
  voces: {
    es: 'tiny-streaming-es/quantized_26_08_24',
    en: 'tiny-streaming-en/quantized_26_11_02',
    de: 'tiny-streaming-de/quantized_26_08_24',
  },
};
/// A qué idiomas se traduce: los que tenga Ruster. Todo pasa por el inglés.
const DESTINOS = ['en', 'es'];

const bases = {
  m: 'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/',
  f: 'https://raw.githubusercontent.com/mozilla-firefox/firefox/',
  g: 'https://github.com/moonshine-ai/moonshine/releases/download/',
  v: 'https://download.moonshine.ai/model/',
};
const huella = b => createHash('sha256').update(b).digest('hex'),
  trae = async u => {
    const r = await fetch(u.replace(/^(\w):/, (t, k) => bases[k] ?? t));
    if (!r.ok) throw Error(`${u}: ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  },
  mira = async (n, u) => {
    const b = await trae(u),
      d = u.endsWith('.gz') ? zlib.gunzipSync(b) : u.endsWith('.zst') ? zlib.zstdDecompressSync(b) : null;
    return { n, u, t: b.length, h: huella(b), ...(d && { d: huella(d) }) };
  };
const piezas = {};

piezas.traductor = [
  await mira(
    'bergamot.js',
    `f:${BERGAMOT.guion}/toolkit/components/translations/bergamot-translator/bergamot-translator.js`,
  ),
  await mira('bergamot.wasm', 'm:wasm/bergamot-translator.wasm.zst'),
];

// De cada pareja, el que Firefox da a todo el mundo en el ordenador.
const DE_TRADUCIR = {
    model: 'model',
    lexicalShortlist: 'lex',
    vocab: 'vocab',
    srcVocab: 'srcvocab',
    trgVocab: 'trgvocab',
  },
  { models } = JSON.parse(await trae('m:db/models.json'));
for (const [k, l] of Object.entries(models).sort(([a], [b]) => a.localeCompare(b))) {
  const [de, a] = k.split('-');
  if (de === 'no') continue; // Es el mismo que «nb».
  if (a !== 'en' && !(de === 'en' && DESTINOS.includes(a))) continue;
  const [x] = l
    .filter(x => ['Release', 'Release Desktop'].includes(x.releaseStatus))
    .sort((a, b) => a.architecture.localeCompare(b.architecture)); // Las «base» antes que las «tiny».
  if (!x) {
    di(`${k}: Firefox aún no la da, se deja fuera`);
    continue;
  }
  const p = await Promise.all(Object.entries(x.files).map(([n, f]) => mira(DE_TRADUCIR[n], 'm:' + f.path)));
  if (p.find(y => y.n === 'model').d !== x.files.model.uncompressedHash)
    throw Error(`${k}: el modelo no es el del registro`);
  piezas[`${{ zh: 'zh-Hans', zh_hant: 'zh-Hant' }[de] || de}-${a}`] = p;
}

/// Un archivo de dentro de un .tar.
const dentro = (b, nombre) => {
  for (let i = 0; i + 512 <= b.length;) {
    const n = b.toString('utf8', i, i + 100).replace(/\0.*$/s, ''),
      t = parseInt(b.toString('latin1', i + 124, i + 136), 8) || 0;
    if (n.replace(/^\.\//, '') === nombre) return b.subarray(i + 512, i + 512 + t);
    i += 512 + Math.ceil(t / 512) * 512;
  }
  throw Error(`${nombre} no está`);
};
{
  const u = `g:v${MOONSHINE.version}/moonshine-voice-wasm.tar.gz`,
    b = await trae(u),
    t = zlib.gunzipSync(b);
  piezas.oido = [
    {
      u,
      t: b.length,
      h: huella(b),
      saca: Object.fromEntries(
        ['moonshine.mjs', 'moonshine.wasm'].map(n => [`dist/${n}`, huella(dentro(t, `dist/${n}`))]),
      ),
    },
  ];
}
const DE_VOZ = [
  'adapter.ort',
  'cross_kv.ort',
  'decoder_kv.ort',
  'encoder.ort',
  'frontend.model.ort',
  'frontend.weights.ort',
  'streaming_config.json',
  'tokenizer.bin',
];
for (const [l, d] of Object.entries(MOONSHINE.voces))
  piezas[`voz-${l}`] = await Promise.all(DE_VOZ.map(n => mira(n, `v:${d}/${n}`)));

const linea = ([k, l]) => `    ${JSON.stringify(k)}: [\n${l.map(x => '      ' + JSON.stringify(x)).join(',\n')}\n    ]`;
fs.writeFileSync(
  path.join(RAIZ, 'app', 'language', 'pieces.json'),
  `{\n  "bases": ${JSON.stringify(bases)},\n  "piezas": {\n${Object.entries(piezas).map(linea).join(',\n')}\n  }\n}\n`,
);
di(`${Object.keys(piezas).length} piezas apuntadas`);
