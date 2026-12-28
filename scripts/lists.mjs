// npm run build:lists: crea app/shield/filters.dat, las listas que Ruster lleva de serie, con las de hoy.
// Usa lo mismo que Ruster para ponerse al día. Los textos quedan en K/listas-iphone, con el nombre que espera mobile/iphone/rules.
import fs from 'node:fs';
import https from 'node:https';
import { createRequire } from 'node:module';
import path from 'node:path';
import { K, RAIZ, di, directo } from './common.mjs';

const pide = createRequire(import.meta.url);
/// g: solo para lo de terceros; p: también para lo que la web carga de sí misma; d: solo sus excepciones.
const NOMBRE = { g: 'lista', p: 'firstparty', d: 'unbreak' };
export const IPHONE = path.join(K, 'listas-iphone');
export const MOTOR = path.join(RAIZ, 'app', 'shield', 'filters.dat');
/// Lo que se usa de fetch, con https a secas: si la conexión se corta, el fetch de Node puede tumbar el programa sin dejar reintentar.
const una = (url, op = {}, saltos = 5) =>
  new Promise((si, no) => {
    const q = https.get(url, { headers: { 'user-agent': 'ruster-setup', ...op.headers }, signal: op.signal }, r => {
      const { statusCode: c, headers: h } = r;
      if (c >= 300 && c < 400 && c !== 304 && h.location && saltos) {
        r.resume();
        return una(new URL(h.location, url).href, op, saltos - 1).then(si, no);
      }
      const t = [];
      r.on('data', x => t.push(x));
      r.on('error', no);
      r.on('end', () => {
        const b = Buffer.concat(t).toString();
        si({ status: c, ok: c === 200, headers: { get: k => h[k] }, text: async () => b });
      });
    });
    q.on('error', no);
  });
/// GitHub corta un rato a quien le pide mucho seguido, y desde sus propios equipos pasa a menudo.
async function trae(url, op) {
  for (let intento = 1; ; intento++) {
    const r = await una(url, op).catch(e => e);
    if (!(r instanceof Error) && r.status !== 429 && r.status < 500) return r;
    if (intento === 5 || op.signal?.aborted) {
      di(`no se ha podido bajar ${url}: ${r.status ?? r.message}`);
      if (r instanceof Error) throw r;
      return r;
    }
    const pide = Number(r.headers?.get('retry-after')) || 0;
    await new Promise(s => setTimeout(s, Math.min(Math.max(pide, 2 ** intento), 20) * 1000));
  }
}
/// Para un instalador tienen que estar todas. Para desarrollar basta con las imprescindibles, y de esas ya se encarga L.bajar.
export async function listas({ todas = true } = {}) {
  const L = pide('../app/shield/lists.js'),
    { preparar, version } = pide('../app/shield/engine.js');
  const { listas: l, estado } = await L.bajar(trae, K, { version: version() });
  if (estado.fallos && todas)
    throw Error(`${estado.fallos} listas no se han podido bajar. Prueba otra vez en un rato.`);
  if (estado.fallos)
    di(`aviso: faltan ${estado.fallos} listas o son de otro día. Para completarlas: npm run build:lists`);
  preparar(MOTOR, l);
  fs.rmSync(IPHONE, { recursive: true, force: true });
  fs.mkdirSync(IPHONE, { recursive: true });
  l.forEach(([c, t], i) => fs.writeFileSync(path.join(IPHONE, `${String(i).padStart(2, '0')}_${NOMBRE[c]}.txt`), t));
  L.guardaEstado(K, estado);
  di(`escudo.motor: ${l.length} listas, ${(fs.statSync(MOTOR).size / 1e6).toFixed(1)} MB`);
}
if (directo(import.meta)) await listas();
