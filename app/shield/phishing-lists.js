'use strict';
// Las listas de webs fraudulentas. Sus autores las renuevan solos; aquí se bajan, se juntan y se dejan en un archivo compacto.
// De cada dirección se guarda un número y no el texto: 400.000 caben en 3 MB y se busca en un instante.
const fs = require('fs'),
  path = require('path'),
  { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const HORA = 3600e3,
  HAGEZI = 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/',
  FILTROS = 'https://malware-filter.gitlab.io/malware-filter/',
  DESTROY = 'https://raw.githubusercontent.com/phishdestroy/destroylist/dist/';
/// `min`: si llega mucho más corta, algo ha ido mal y se queda la de antes. `cada`: según lo que tarda en cambiar.
/// Medidas el 2026-12-27 con 273 fraudes de ese día y las 100.000 webs más visitadas. De destroylist solo se cogen los alojamientos
/// gratuitos y las novedades: entera marca bancos y periódicos de verdad.
const LISTAS = [
  { n: 'hagezi', u: HAGEZI + 'tif.mini-onlydomains.txt', min: 20000, cada: 8 * HORA },
  { n: 'phishing', u: FILTROS + 'phishing-filter-domains.txt', min: 2000, cada: 6 * HORA },
  { n: 'urlhaus', u: FILTROS + 'urlhaus-filter-domains-online.txt', min: 200, cada: 6 * HORA },
  { n: 'gratuitos', u: DESTROY + 'rootlist/community_services_domains.txt', min: 50000, cada: 24 * HORA },
  { n: 'novedades', u: DESTROY + 'hotlist.json', min: 1, cada: HORA / 2 },
];
/// Un número de 53 bits por dirección. Dos distintas con el mismo: una entre muchos miles de millones.
function numero(t) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}
const DOMINIO = /^[a-z0-9_-]+(\.[a-z0-9_-]+)*\.[a-z0-9-]+$/;
/// Los dominios de una lista. Con otra cosa dentro no lo es: puede ser una página de error.
function lee(t, min) {
  let l;
  if (t.trimStart().startsWith('{')) l = JSON.parse(t).primary.added.map(String);
  else l = t.split('\n').filter(x => x.trim() && !/^[#!]/.test(x));
  const b = l.map(x => x.trim().toLowerCase()).filter(x => DOMINIO.test(x));
  if (b.length < min || b.length < l.length * 0.9) throw Error('no parece una lista');
  return b;
}
const archivo = (c, n) => path.join(c, n + '.txt'),
  compacto = c => path.join(c, 'lista.bin');
function junta(c, listas = LISTAS) {
  const s = new Set();
  for (const { n, min } of listas)
    try {
      for (const d of lee(fs.readFileSync(archivo(c, n), 'utf8'), min)) s.add(numero(d));
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('Lista de fraudes:', n, e.message);
    }
  const f = compacto(c);
  fs.writeFileSync(f + '.nueva', Buffer.from(Float64Array.from(s).sort().buffer));
  fs.renameSync(f + '.nueva', f);
}
function abre(c) {
  try {
    const b = fs.readFileSync(compacto(c));
    return new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7)));
  } catch {
    return new Float64Array(0);
  }
}
function esta(l, t) {
  const n = numero(t);
  let a = 0,
    b = l.length - 1;
  while (a <= b) {
    const m = (a + b) >> 1;
    if (l[m] === n) return true;
    if (l[m] < n) a = m + 1;
    else b = m - 1;
  }
  return false;
}
const estado = c => {
  try {
    return JSON.parse(fs.readFileSync(path.join(c, 'estado.json'), 'utf8'));
  } catch {
    return {};
  }
};
const tocan = (c, ahora = Date.now()) => {
  const e = estado(c);
  return LISTAS.filter(l => !(ahora - (e[l.n]?.mirado || 0) < l.cada));
};
/// Baja las que toquen, y solo si han cambiado. Devuelve si hay algo nuevo.
async function baja(trae, c, cuales = tocan(c)) {
  fs.mkdirSync(c, { recursive: true });
  const e = estado(c);
  let cambia = !fs.existsSync(compacto(c));
  for (const { n, u, min } of cuales) {
    const y = (e[n] ||= {});
    try {
      const r = await trae(u, {
        headers: y.etag && fs.existsSync(archivo(c, n)) ? { 'If-None-Match': y.etag } : {},
        signal: AbortSignal.timeout(90000),
      });
      if (r.status !== 304) {
        const t = await r.text();
        if (!r.ok) throw Error('ha contestado ' + r.status);
        lee(t, min);
        await fs.promises.writeFile(archivo(c, n), t);
        y.etag = r.headers.get('etag') || '';
        cambia = true;
      }
      y.mirado = Date.now();
    } catch (x) {
      console.error('Lista de fraudes:', n, x.message);
      // Se vuelve a probar en un rato, no a cada momento.
      y.mirado = Date.now() - LISTAS.find(l => l.n === n).cada + HORA / 2;
    }
  }
  fs.writeFileSync(path.join(c, 'estado.json'), JSON.stringify(e));
  if (cambia)
    await new Promise((si, no) => {
      const w = new Worker(__filename, { workerData: { fraude: c } });
      w.on('message', si);
      w.on('error', no);
    });
  return cambia;
}
if (!isMainThread && workerData?.fraude) {
  junta(workerData.fraude);
  parentPort.postMessage('bien');
}
module.exports = { LISTAS, lee, junta, abre, esta, baja, tocan, numero };
