'use strict';
// Puente con el escudo en Rust (escudo.wasm). Vale igual en el proceso principal que en el hilo que prepara las listas.
const fs = require('fs'),
  path = require('path');
/// Cambia cuando cambia el motor: entonces hay que preparar las listas de nuevo.
const version = () => {
  const s = fs.statSync(path.join(__dirname, 'shield.wasm'));
  return `${s.size}`;
};

function motor() {
  const x = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(__dirname, 'shield.wasm'))))
    .exports;
  const con = (b, f) => {
    if (typeof b === 'string') b = Buffer.from(b);
    if (!b.length) return f(0, 0);
    const p = x.reservar(b.length);
    try {
      new Uint8Array(x.memory.buffer, p, b.length).set(b);
      return f(p, b.length);
    } finally {
      x.liberar(p, b.length);
    }
  };
  const sale = p => Buffer.from(new Uint8Array(x.memory.buffer, p, x.largo()));
  // Las piezas de recambio y los retoques, antes de abrir las listas.
  if (x.w_recursos && !con(fs.readFileSync(path.join(__dirname, 'resources.json')), x.w_recursos))
    console.error('El escudo no entiende sus recursos');
  return {
    construir: l => con(l.map(([c, t]) => c + t.replaceAll('\0', '')).join('\0'), (p, n) => sale(x.w_construir(p, n))),
    abrir: b => !!con(b, x.w_abrir),
    bloquea: (u, pagina, tipo) => !!con(u + '\0' + pagina + '\0' + tipo, x.w_bloquea),
    decide: (u, pagina, tipo) => con(u + '\0' + pagina + '\0' + tipo, (p, n) => sale(x.w_decide(p, n)).toString()),
    visual: o => con(JSON.stringify(o), (p, n) => sale(x.w_visual(p, n)).toString()),
    delicada: h => !!con(h, x.w_delicada),
  };
}

/// Deja los motores preparados.
function preparar(destino, l) {
  const m = motor(),
    b = m.construir(l.filter(Boolean));
  // Antes de darlo por bueno, se comprueba que bloquea lo que debe y deja pasar lo que debe.
  if (
    !m.abrir(b) ||
    !m.bloquea('https://securepubads.g.doubleclick.net/tag/js/gpt.js', 'https://www.marca.com/', 'script') ||
    m.bloquea('https://www.marca.com/app.js', 'https://www.marca.com/', 'script')
  )
    throw Error('las listas no han salido bien');
  const t = `${destino}.${process.pid}.tmp`;
  fs.writeFileSync(t, b);
  fs.renameSync(t, destino);
}

module.exports = { motor, preparar, version };
const h = require('worker_threads');
if (!h.isMainThread && h.workerData?.destino) {
  let r = 'bien';
  try {
    preparar(h.workerData.destino, h.workerData.listas);
  } catch (e) {
    r = String(e);
  }
  h.parentPort.postMessage(r);
}
