'use strict';
// En qué idiomas se piden las webs. La lista de la página la hace Electron y no se puede cambiar: la cabecera se saca de la misma, para que digan lo mismo.
const { app } = require('electron');
const lengua = x => x.split(/[_.@-]/)[0];
/// En Linux, el sistema da cada idioma dos veces (con la codificación y sin ella) y la página los repetía. Con LANGUAGE puesto, no.
/// Es el mismo idioma que ya tenía el usuario, y el inglés detrás. Solo con el país: el idioma a secas lo añade el motor, y poner los dos
/// lo repetía. Con `idioma`, el elegido para Ruster va delante: de esta lista saca también el motor el suyo, y no hace caso a --lang.
/// Hay que llamarla antes de que Chromium la lea. El lanzador (packaging/linux.sh) hace lo mismo antes, para que cambien también las fechas.
function sinRepetir(env = process.env, sistema = process.platform, idioma = '') {
  if (sistema !== 'linux') return;
  const l = env.LC_ALL || env.LC_MESSAGES || env.LANG || '',
    pais = /^[a-z]{2,3}([_.@]|$)/.test(l) ? l.replace(/[.@].*/, '') : '',
    suyos = (env.LANGUAGE || pais).split(':').filter(Boolean);
  if (idioma && (!suyos.length || lengua(suyos[0]) !== idioma))
    env.LANGUAGE = [
      suyos.find(x => lengua(x) === idioma) || idioma,
      ...suyos.filter(x => lengua(x) !== idioma && !/^(C|POSIX)$/.test(lengua(x))),
    ].join(':');
  else if (!env.LANGUAGE && pais) env.LANGUAGE = lengua(pais) === 'en' ? pais : pais + ':en';
}
/// La misma lista que navigator.languages: el de Ruster y, detrás, los del sistema.
const idiomas = () => [...new Set([app.getLocale(), ...app.getPreferredSystemLanguages()])].filter(Boolean).join(',');
/// Los dos diccionarios del corrector, de los que haya en `hay`: primero el del idioma elegido.
function correctores(hay, idioma = 'es', locale = '') {
  const es = ['es-ES', 'es'].find(x => hay.includes(x)),
    en = [locale, 'en-US'].find(x => x.startsWith('en') && hay.includes(x));
  return (idioma === 'en' ? [en, es] : [es, en]).filter(Boolean);
}
module.exports = { correctores, idiomas, sinRepetir };
