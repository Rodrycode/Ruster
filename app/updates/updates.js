'use strict';
// Las versiones nuevas de Ruster: cuándo se pregunta a GitHub, qué se ha encontrado y cómo se avisa.
const { app, net, session } = require('electron');
const D = require('../storage/data'),
  M = require('./manifest'),
  P = require('../network/proxy'),
  S = require('../windows/shared');
/// De aquí salen todas las direcciones: de lo que conteste GitHub no se usa ninguna. Las pruebas ponen su servidor.
const CONF = {
  api: `https://api.github.com/repos/${M.REPO}/releases?per_page=100`,
  web: `https://github.com/${M.REPO}/releases`,
  version: app.getVersion(),
  edicion: M.edicion({
    plataforma: process.platform,
    arq: process.arch,
    rosetta: app.runningUnderARM64Translation,
    sistema: require('os').release(),
    electron: process.versions.electron,
  }),
};
let mirando = null,
  mal = '';

const guardado = () => (D.datos().versiones ||= {});
/// La que hay, si sigue siendo más nueva que esta: tras actualizar, lo apuntado ya no vale.
const nueva = () => {
  const n = guardado().nueva;
  return n && M.mayor(n.version, CONF.version) ? n : null;
};
const estado = () => ({
  version: CONF.version,
  mirado: guardado().mirado || 0,
  buscando: !!mirando,
  mal,
  nueva: nueva(),
});
/// Se cuenta a los Ajustes que estén abiertos.
function cuenta() {
  for (const v of S.ventanas)
    for (const { url, vista } of v.pestanas)
      if (url.startsWith('ruster://ajustes/') && vista && !vista.webContents.isDestroyed())
        vista.webContents.send('pagina', { versiones: estado() });
}

/// Con la sesión normal, para salir por su proxy, y sin cookies: GitHub no sabe quién pregunta.
async function pide(url) {
  const s = session.defaultSession;
  await P.espera(s);
  const r = await s.fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Object.assign(Error('respuesta ' + r.status), { codigo: r.status });
  return Buffer.from(await r.arrayBuffer());
}
const busca = () => {
  if (!mirando) {
    guardado().intento = Date.now();
    mirando = pide(CONF.api)
      .then(b => {
        const g = guardado();
        g.nueva = M.laNueva(JSON.parse(b), CONF.version, CONF.edicion);
        g.mirado = Date.now();
        mal = '';
        D.guardar();
      })
      .catch(e => {
        console.error('Versiones nuevas:', e.message);
        mal = [403, 429].includes(e.codigo)
          ? 'GitHub no admite más consultas desde esta conexión por ahora. Prueba dentro de una hora.'
          : 'No se ha podido mirar. Comprueba la conexión.';
      })
      .finally(() => {
        mirando = null;
        cuenta();
      });
    cuenta();
  }
  return mirando;
};

/// Una vez por versión, con Ruster delante y sin tapar otra cosa. Si no es buen momento, se espera a que lo sea.
function avisa() {
  const g = guardado(),
    n = nueva();
  if (!n || g.avisada === n.version) return;
  const v = [...S.ventanas].find(x => !x.privada && !x.emergente && !x.w.isDestroyed() && x.w.isFocused());
  if (!v || v.abierto || v.enPanel) return;
  v.avisa(`Hay una versión nueva de Ruster: la ${n.version}`, {
    texto: 'Ver',
    hacer: () => v.abreInterna('ruster://ajustes/#acerca'),
  });
  g.avisada = n.version;
  D.guardar();
}
function vigila(abriendo) {
  if (D.datos().versionesSolas === false) return;
  avisa();
  if (net.isOnline() && M.toca({ ...guardado(), abriendo })) busca().then(avisa);
}
/// Unos minutos después de abrir, para no estorbar al arranque, y luego una vez al día.
function inicia() {
  setTimeout(() => {
    vigila(true);
    setInterval(vigila, 60e3);
  }, 3 * 60e3);
}
module.exports = { CONF, estado, inicia, busca, avisa, vigila, guardado, nueva };
