'use strict';
// Un motor en un proceso aparte: se abre al pedirle algo y se cierra solo si nadie le pide nada en un rato.
const { utilityProcess } = require('electron');
/// `archivo`: el del proceso. `al`: recibe lo que diga sin que se le haya preguntado.
module.exports = function motor({ archivo, nombre, quieto = 60e3, al = () => {}, alCaer = () => {} }) {
  const esperan = new Map();
  let hijo = null,
    reloj,
    numero = 1;
  const para = () => {
    clearTimeout(reloj);
    const h = hijo;
    hijo = null;
    h?.kill();
    for (const x of esperan.values()) x.no(Error('motor'));
    esperan.clear();
  };
  const descansa = () => {
    clearTimeout(reloj);
    if (quieto && !esperan.size) reloj = setTimeout(para, quieto);
  };
  const abre = () => {
    if (hijo) return hijo;
    const h = (hijo = utilityProcess.fork(archivo(), [], { serviceName: nombre, stdio: 'ignore' }));
    h.on('message', m => {
      if (hijo !== h) return;
      const x = esperan.get(m.id);
      if (!x) return al(m);
      esperan.delete(m.id);
      m.mal ? x.no(Error(m.mal)) : x.si(m.r);
      descansa();
    });
    h.on('exit', () => {
      if (hijo !== h) return;
      para();
      alCaer();
    });
    return h;
  };
  return {
    pide: (o, x) =>
      new Promise((si, no) => {
        clearTimeout(reloj);
        const id = numero++;
        esperan.set(id, { si, no });
        abre().postMessage({ id, o, x });
      }),
    manda: (o, x, puertos) => abre().postMessage({ o, x }, puertos),
    vivo: () => !!hijo,
    para,
  };
};
