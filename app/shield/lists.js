'use strict';
// Las listas del escudo: cuáles, de dónde y cuándo. Como Brave: su catálogo dice qué listas van de serie y Ruster lo sigue.
const fs = require('fs'),
  path = require('path'),
  { createHash } = require('crypto');
const RAIZ = 'https://raw.githubusercontent.com/',
  UBO = RAIZ + 'uBlockOrigin/uAssets/master/filters/',
  BRAVE = RAIZ + 'brave/adblock-lists/master/';
const CATALOGO = RAIZ + 'brave/adblock-resources/master/filter_lists/list_catalog.json';
/// Por si el catálogo no responde. g: solo para lo de terceros; p: también para lo que la web carga de sí misma; d: solo excepciones.
const DE_SERIE = [
  ['g', 'https://easylist.to/easylist/easylist.txt'],
  ['g', 'https://easylist.to/easylist/easyprivacy.txt'],
  ['g', 'https://easylist-downloads.adblockplus.org/easylistspanish.txt'],
  ...[
    'filters',
    'filters-2024',
    'filters-2025',
    'filters-2026',
    'filters-general',
    'privacy',
    'badware',
    'quick-fixes',
  ].map(n => ['g', UBO + n + '.txt']),
  ['g', BRAVE + 'brave-lists/brave-specific.txt'],
  ['g', BRAVE + 'brave-unbreak.txt'],
  ['p', BRAVE + 'brave-lists/brave-firstparty.txt'],
  ['p', BRAVE + 'brave-lists/brave-firstparty-regional.txt'],
  ['d', UBO + 'unbreak.txt'],
];
/// Sin estas dos no hay escudo que valga.
const FALTAN = /\/(easylist|easyprivacy)\.txt$/;
const PLATAFORMA = { linux: 'LINUX', darwin: 'MAC', win32: 'WINDOWS' }[process.platform];
const HORA = 3600e3,
  DIA = 24 * HORA;

/// Esta contesta «rechazo todo» en nombre del usuario, y las webs de «acepta o paga» sacan entonces su muro. Sin ella, el aviso se corta y la web no recibe respuesta.
/// Medido el 2026-12-23 en 22 webs con gestor de cookies: sin ella se abren dos más y ninguna empeora.
const RECHAZA = /\/brave-elc-resources\.txt$/;
/// De todo el catálogo, lo que Brave trae encendido en este sistema y lo que enciende para quien navega en español.
function elegir(cat, cookies) {
  const l = new Map();
  for (const c of cat) {
    if (c.platforms?.length && !c.platforms.includes(PLATAFORMA)) continue;
    if (!c.default_enabled && !c.langs?.includes('es')) continue;
    if (!cookies && /cookie/i.test(c.title)) continue;
    for (const { url, format } of c.sources || []) {
      if (!/^https:\/\//.test(url) || (format && format !== 'Standard')) continue;
      if (RECHAZA.test(url)) continue;
      l.set(url, url.endsWith('/uAssets/master/filters/unbreak.txt') ? 'd' : c.first_party_protections ? 'g' : 'p');
    }
  }
  const r = [...l].map(([u, c]) => [c, u]);
  if (r.length > 80 || r.filter(([, u]) => FALTAN.test(u)).length < 2)
    throw Error('el catálogo de Brave ha cambiado de forma');
  return r;
}

const leeEstado = c => {
  try {
    return JSON.parse(fs.readFileSync(path.join(c, 'listas', 'estado.json'), 'utf8'));
  } catch {
    return {};
  }
};
const escribe = (f, t) => {
  const p = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(p, t);
  fs.renameSync(p, f);
};
const guardaEstado = (c, e) => {
  fs.mkdirSync(path.join(c, 'listas'), { recursive: true });
  escribe(path.join(c, 'listas', 'estado.json'), JSON.stringify(e));
};

/// Pregunta por cada lista y solo baja las que han cambiado. Si una falla, vale la copia que hubiera.
async function bajar(trae, carpeta, { cookies = true, version = '' } = {}) {
  const dir = path.join(carpeta, 'listas'),
    e = leeEstado(carpeta),
    antes = e.etags || {},
    etags = {},
    usados = new Set(['estado.json']);
  let fallos = 0;
  fs.mkdirSync(dir, { recursive: true });
  const uno = async (u, bien) => {
    const n = createHash('sha256').update(u).digest('hex').slice(0, 24),
      f = path.join(dir, n),
      copia = fs.existsSync(f);
    usados.add(n);
    try {
      const r = await trae(u, {
        headers: copia && antes[u] ? { 'If-None-Match': antes[u] } : {},
        signal: AbortSignal.timeout(60000),
      });
      if (r.status !== 304) {
        const t = await r.text();
        if (!r.ok || !bien(t)) throw Error('respuesta ' + r.status);
        escribe(f, t);
        const g = r.headers.get('etag');
        if (g) etags[u] = g;
      } else etags[u] = antes[u];
    } catch (x) {
      fallos++;
      if (!copia) return null;
      if (antes[u]) etags[u] = antes[u];
    }
    return fs.readFileSync(f, 'utf8');
  };
  let que = DE_SERIE,
    deBrave = false;
  try {
    const t = await uno(CATALOGO, t => Array.isArray(JSON.parse(t)));
    if (!t) throw Error('no se ha podido bajar; valen las de serie');
    que = elegir(JSON.parse(t), cookies);
    deBrave = true;
  } catch (x) {
    console.error('Catálogo de Brave:', x.message);
  }
  // De cuatro en cuatro: no hace falta correr y así no molesta a la red.
  const textos = [],
    cola = que.map((q, i) => [...q, i]);
  await Promise.all(
    [1, 2, 3, 4].map(async () => {
      for (let q; (q = cola.shift());) {
        const [c, u, i] = q,
          t = await uno(u, t => t.length > (FALTAN.test(u) ? 1e5 : 9) && !/^\s*</.test(t));
        if (!t && FALTAN.test(u)) throw Error('no se ha podido bajar ' + u);
        if (t) textos[i] = [c, conInsertados(deFiar(u, t))];
      }
    }),
  );
  const listas = textos.filter(Boolean),
    huella = createHash('sha256').update(version);
  for (const [c, t] of listas) huella.update(c + t.length + '\0').update(t);
  const h = huella.digest('hex');
  for (const n of fs.readdirSync(dir)) if (!usados.has(n)) fs.rmSync(path.join(dir, n), { force: true });
  return {
    listas,
    cambia: h !== e.huella,
    estado: { ...e, etags, huella: h, mirado: Date.now(), cuantas: listas.length, deBrave, fallos },
  };
}

/// Como Brave: los retoques con más poder (`trusted-`) solo valen en las listas de uBlock, y los `brave-`, en las de Brave.
/// Van a veces entre comillas, y `trusted-replace-node-text` tiene otros dos nombres que no lo dicen.
const DE_BRAVE = /\+js\(\s*['"`]?\s*brave-/,
  CON_PODER = /\+js\(\s*['"`]?\s*(trusted-|(rpnt|replace-node-text)\b)/;
const deFiar = (u, t) => {
  const deB = u.startsWith(RAIZ + 'brave/'),
    deU = u.startsWith(RAIZ + 'uBlockOrigin/');
  return deB || !t.includes('+js(')
    ? t
    : t
        .split('\n')
        .filter(l => !DE_BRAVE.test(l) && (deU || !CON_PODER.test(l)))
        .join('\n');
};

/// Como Brave: los tuits y las publicaciones de Facebook insertados en una web se ven. Sus reglas van con una etiqueta y,
/// si no se les quita, el motor no les hace caso. La de LinkedIn se queda como está: Brave tampoco la enciende.
const conInsertados = t =>
  t.includes('-embeds')
    ? t.replace(/([$,])tag=(?:fb|twitter)-embeds,/g, '$1').replace(/[$,]tag=(?:fb|twitter)-embeds(?=\r?$)/gm, '')
    : t;

/// ¿Toca ahora? Al cabo de un día, cuando nadie usa el navegador; a los tres, aunque se esté usando.
function toca({ mirado = 0, intento = 0 }, libre, ahora = Date.now()) {
  const edad = ahora - mirado;
  if (ahora - intento < HORA) return false;
  return edad > 3 * DIA || (edad > DIA && libre);
}
module.exports = { bajar, deFiar, CON_PODER, elegir, conInsertados, toca, leeEstado, guardaEstado, DE_SERIE, CATALOGO };
