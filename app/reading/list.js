'use strict';
// La lista de lectura: páginas para después. La lista va con lo demás (storage/data.js) y cada artículo, en su archivo, con las imágenes
// dentro: así se lee sin conexión. En incógnito y con Tor no se llega aquí: windows/reading-list.js.
const fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  { limpia } = require('./article');
const TOPE = 500,
  /// Lo que se guarda de imágenes por artículo. Las que no quepan se piden a la web al leerlo.
  FOTOS = { cuantas: 60, una: 3e6, todas: 12e6, tarda: 15000 },
  TIPO = /^image\/(png|jpeg|gif|webp|avif)$/;
const carpeta = () => path.join(D.carpeta(), 'lecturas'),
  archivo = D.archivoLectura;
/// La misma página, aunque se guardara más abajo.
const clave = url => String(url).split('#')[0];
let barrida = false;
function lista() {
  const d = D.datos();
  if (!barrida) {
    barrida = true;
    barre();
  }
  return d.leerLuego;
}
/// Los archivos de lo que ya no está en la lista.
function barre() {
  const s = new Set(D.datos().leerLuego.map(x => path.basename(archivo(x.url))));
  try {
    for (const f of fs.readdirSync(carpeta())) if (!s.has(f)) fs.rmSync(path.join(carpeta(), f), { force: true });
  } catch {} // Aún no hay carpeta.
}
const busca = url => lista().find(x => x.url === clave(url));
const vale = url => !!D.origen(url) && !D.reservada(url);
/// La pone la primera, sin leer. Devuelve si se ha podido.
function guarda(url, titulo) {
  const u = clave(url);
  if (!vale(u)) return false;
  const x = busca(u),
    l = lista();
  if (x) l.splice(l.indexOf(x), 1);
  l.unshift({
    url: u,
    titulo: String(titulo || u).slice(0, 500),
    t: Date.now(),
    leida: false,
    articulo: !!x?.articulo,
  });
  // Si se llena, se van primero las leídas más viejas.
  while (l.length > TOPE) quita((l.findLast(y => y.leida) || l.at(-1)).url);
  D.guardar();
  return true;
}
/// El artículo de una que está en la lista, para leerla sin conexión.
function guardaArticulo(url, a) {
  const x = busca(url);
  if (!x || !a) return false;
  try {
    D.crea(carpeta(), 0o700);
    const f = archivo(x.url);
    fs.writeFileSync(f + '.tmp', JSON.stringify(a), { mode: 0o600 });
    fs.renameSync(f + '.tmp', f);
  } catch (e) {
    console.error('Lista de lectura:', e.message);
    return false;
  }
  x.articulo = true;
  if (a.titulo) x.titulo = a.titulo; // Sin el nombre de la web detrás.
  x.minutos = a.minutos;
  D.guardar();
  return true;
}
/// Se limpia otra vez al leerlo: el archivo puede ser de otra versión, o haberlo tocado alguien.
function articulo(url) {
  const x = busca(url);
  if (!x?.articulo) return null;
  try {
    return limpia(JSON.parse(fs.readFileSync(archivo(x.url), 'utf8')), x.url);
  } catch {
    return null;
  }
}
function quita(url) {
  const x = busca(url);
  if (!x) return;
  lista().splice(lista().indexOf(x), 1);
  fs.rmSync(archivo(x.url), { force: true });
  D.guardar();
}
function marca(url, leida) {
  const x = busca(url);
  if (!x) return;
  x.leida = !!leida;
  D.guardar();
}
/// Una copia del artículo con sus imágenes dentro. `trae` pide una, con la conexión y el escudo de la ventana.
async function conFotos(a, trae) {
  const copia = structuredClone(a),
    fotos = [],
    ve = l => {
      for (const x of l)
        if (Array.isArray(x)) {
          if (x[0] === 'img' && /^https?:/.test(x[1]?.src)) fotos.push(x[1]);
          ve(x[2]);
        }
    };
  ve(copia.cuerpo);
  let queda = FOTOS.todas;
  const cola = fotos.slice(0, FOTOS.cuantas);
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let f; (f = cola.shift());)
        try {
          const r = await trae(f.src, AbortSignal.timeout(FOTOS.tarda)),
            t = (r?.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
          if (!r?.ok || !TIPO.test(t) || +r.headers.get('content-length') > FOTOS.una) continue;
          const b = Buffer.from(await r.arrayBuffer());
          if (!b.length || b.length > FOTOS.una || b.length > queda) continue;
          queda -= b.length;
          f.src = `data:${t};base64,${b.toString('base64')}`;
        } catch {} // Sin ella: al leerlo se pedirá a la web.
    }),
  );
  return copia;
}
module.exports = { articulo, busca, conFotos, guarda, guardaArticulo, lista, marca, quita, vale, FOTOS, TOPE };
