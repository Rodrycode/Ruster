'use strict';
// En qué idiomas se piden las webs. La lista de la página la hace Electron y no se puede cambiar: la cabecera se saca de la misma, para que digan lo mismo.
const { app } = require('electron');
/// En Linux, el sistema da cada idioma dos veces (con la codificación y sin ella) y la página los repetía. Con LANGUAGE puesto, no.
/// Es el mismo idioma que ya tenía el usuario, y el inglés detrás. Hay que llamarla antes de que Chromium lo lea.
function sinRepetir(env = process.env, sistema = process.platform) {
  const l = env.LC_ALL || env.LC_MESSAGES || env.LANG || '';
  if (sistema !== 'linux' || env.LANGUAGE || !/^[a-z]{2,3}([_.@]|$)/.test(l)) return;
  const pais = l.replace(/[.@].*/, ''),
    lengua = pais.split('_')[0];
  env.LANGUAGE = [...new Set([pais, lengua, 'en'])].join(':');
}
/// La misma lista que navigator.languages: el de Ruster y, detrás, los del sistema.
const idiomas = () => [...new Set([app.getLocale(), ...app.getPreferredSystemLanguages()])].filter(Boolean).join(',');
module.exports = { idiomas, sinRepetir };
