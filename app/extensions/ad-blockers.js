'use strict';
// Las que se dedican a quitar anuncios no se instalan: eso ya lo hace el escudo, a ellas Electron no las deja bloquear, y dos a la vez
// tocando la misma página se estorban. Ante la duda se deja instalar: muchas otras piden los mismos permisos.
const { t } = require('../i18n');
const AVISO = t('extensiones.noHaceFalta');
/// Las más usadas, por si cambian de nombre.
const CONOCIDAS = new Set([
  'gighmmpiobklfepjocnamgkkbiglidom', // AdBlock
  'cfhdojbkjhnklbpkdaibdccddilifddb', // Adblock Plus
  'ddkjiahejlhfcafbddmgiahcphecmpfh', // uBlock Origin Lite
  'cjpalhdlnbpafiamejdnhcphjbkeiagm', // uBlock Origin
  'epcnnfbjfcgphgdmggkamkmgojdagdnn', // uBlock
  'bgnkhhnnamicmpeenaelnjfhikgbkllg', // AdGuard
  'apjcbfpjihpedihablmalmbbhjpklbdf', // AdGuard (Beta)
  'cmedhionkhpnakcndndgjdbohmhepckk', // Adblock for Youtube
  'mlomiejdfkolichcflejclcbmpeaniij', // Ghostery
]);
/// Lo dice su nombre: «AdBlock», «Ad Blocker», «Bloqueador de anuncios», «No Ads».
const LO_DICE =
  /\bad[\s-]?block|\bno ads\b|\bblock(s|er|ing)? (all )?ads\b|\b(bloque|elimin|quit)\w* (de )?(los )?(anuncios|publicidad)\b/i;
/// Y además hace otra cosa, o en un sitio donde el escudo no llega igual: se deja.
const HACE_MAS = /cash|coupon|cup[oó]n|malware|virus|vpn|proxy|mail|correo|pop[\s-]?ups?|emergente|sidebar|download/i;
const BLOQUEA = ['declarativeNetRequest', 'declarativeNetRequestWithHostAccess', 'webRequest', 'webRequestBlocking'],
  DONDE = /^(<all_urls>|(\*|https?):\/\/(\*|([^/]+\.)?youtube\.com)\/.*)$/;
/// `nombres`: en los idiomas que traiga. Con el nombre no basta: tiene que poder tocar las webs o sus peticiones.
function quitaAnuncios(id, m, nombres = [m.name]) {
  if (CONOCIDAS.has(id)) return true;
  if (!nombres.some(n => LO_DICE.test(n)) || nombres.some(n => HACE_MAS.test(n))) return false;
  return (
    (m.permissions || []).some(p => BLOQUEA.includes(p)) ||
    [...(m.host_permissions || []), ...(m.content_scripts || []).flatMap(c => c.matches || [])].some(p => DONDE.test(p))
  );
}
module.exports = { AVISO, quitaAnuncios };
