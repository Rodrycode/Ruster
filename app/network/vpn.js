'use strict';
// Todo Ruster desde otro país: las ventanas normales y las de incógnito salen por ese país, desde que se elige y cada vez que se abre.
// Va por la red Tor, con un Tor suyo: el de las ventanas con Tor es otro y puede estar en otro país.
// Si no conecta o se cae, se quedan sin red: nunca se sale por la conexión normal sin que se sepa.
const D = require('../storage/data'),
  M = require('./own-vpn'),
  T = require('./tor'),
  { PAISES } = require('./countries'),
  { t } = require('../i18n');
const ESPERA = 3000; // Lo que se tarda en volver a intentarlo si se cae.
let proc = null,
  puerto = 0,
  arranque = null,
  reloj = null,
  estado = '',
  avisa = () => {};
/// Un país o una de las que ha añadido el usuario.
const vale = c => !!c && (Object.hasOwn(PAISES, c) || M.es(c)),
  nombre = c => (Object.hasOwn(PAISES, c) ? PAISES[c] : M.nombre(c)),
  pais = () => (vale(D.datos().vpn) ? D.datos().vpn : ''),
  activa = () => !!pais(),
  proxy = () => require('./proxy');
const di = t => {
  if (estado !== t) {
    estado = t;
    avisa();
  }
};
/// Lo de este equipo y lo de casa (el router, la impresora) no está en ese país: se sigue abriendo directo.
const EN_CASA = '<local>;*.local;10.0.0.0/8;172.16.0.0/12;192.168.0.0/16;169.254.0.0/16';
const regla = () => ({
  mode: 'fixed_servers',
  proxyRules: `socks5://127.0.0.1:${puerto || 1}`, // Mientras no hay, a ningún sitio.
  proxyBypassRules: EN_CASA,
});
/// Para los programas que bajan vídeos. Vacía si no hay VPN.
const direccion = () => (activa() ? `socks5h://127.0.0.1:${puerto || 1}` : '');

const mandos = { abre: T.aparte, propia: M.abre };
async function lanza(este) {
  di(t('comun.porciento', { n: 0 }));
  await proxy().espera();
  const c = pais(),
    avisos = {
      va: n => este.vale && di(t('comun.porciento', { n: +n })),
      nace: p => {
        if (este.vale) proc = p;
        else p.kill();
      },
    },
    p = await (M.es(c)
      ? mandos.propia(c, avisos)
      : mandos.abre('vpn', ['--ExitNodes', `{${c}}`, '--StrictNodes', '1'], avisos));
  if (!este.vale) throw Error('La VPN ha cambiado'); // Sin traducir: no lo ve nadie.
  puerto = p.socks;
  p.proceso.on('exit', () => {
    if (!este.vale) return;
    para();
    di('mal');
    proxy().reparte();
    reloj = setTimeout(() => listo().catch(() => {}), ESPERA);
  });
  await proxy().reparte();
  di('listo');
}
/// Espera a que haya salida. Si no la hay, falla; y la próxima vez que se pida algo, se intenta otra vez.
function listo() {
  if (!activa()) return Promise.resolve();
  if (arranque) return arranque.promesa;
  clearTimeout(reloj);
  const este = (arranque = { vale: true });
  este.promesa = lanza(este).catch(e => {
    // Se ha cambiado de país mientras conectaba: quien esperaba a este pasa a esperar al nuevo.
    if (!este.vale) return listo();
    para();
    di('mal');
    throw Error(t('vpn.noConecta', { motivo: e.message }));
  });
  return este.promesa;
}
function para() {
  clearTimeout(reloj);
  if (arranque) arranque.vale = false;
  const p = proc;
  proc = arranque = null;
  puerto = 0;
  estado = '';
  p?.kill();
}
/// Conecta otra vez: ha cambiado el país, o el proxy por el que sale.
async function reinicia() {
  para();
  // Primero se corta lo que hubiera abierto: nada sigue saliendo por donde salía.
  await proxy().reparte();
  avisa();
  listo().catch(() => {});
}
/// `c`: el código del país, o nada para volver a la conexión de siempre.
async function pon(c) {
  c = vale(c) ? c : '';
  if (c === pais()) return;
  D.datos().vpn = c;
  if (c) D.datos().vpnUltimo = c;
  D.guardar();
  await reinicia();
}
module.exports = {
  activa,
  regla,
  direccion,
  listo,
  pon,
  para,
  reinicia,
  pais,
  /// Por la red Tor se puede salir por otro sitio del mismo país. Una propia sale siempre por el suyo.
  cambiaSalida: () => activa() && !M.es(pais()),
  vale,
  nombre: (c = pais()) => nombre(c),
  texto: () => estado,
  /// Para la barra y para Ajustes.
  ficha: () =>
    activa() ? { pais: pais(), nombre: nombre(pais()), propia: M.es(pais()), estado: estado || '0 %' } : null,
  mandos,
  alAvisar: f => {
    avisa = f;
  },
};
