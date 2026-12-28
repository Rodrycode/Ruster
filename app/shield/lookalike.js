'use strict';
// ¿Esta dirección se hace pasar por otra? Se decide aquí, sin preguntar a nadie: por cómo está escrita y por a quién imita.
// «alto»: es un disfraz y no hay otra explicación. «medio»: nombra a una marca sin ser suya; solo se avisa si además pide datos.
const { domainToUnicode } = require('url');
const { CASAS, dominio } = require('../storage/domain');
const MARCAS = require('./brands.json');

/// Letras de otros alfabetos y cifras que a la vista son otra.
const IGUALES = new Map(
  Object.entries({
    a: 'àáâãäåāăąǎạảấầẩẫậắằẳẵặаɑα@4',
    b: 'ḃḅƀьЬв8',
    c: 'çćĉċčсϲ',
    d: 'ďđḋḍԁɗ',
    e: 'èéêëēĕėęěẹẻẽếềểễệеєҽε3',
    g: 'ĝğġģǧɡց9',
    h: 'ĥħḥһհ',
    i: 'ìíîïĩīĭįıǐỉịіїɩι!',
    j: 'ĵјʝ',
    k: 'ķĸǩкκ',
    l: 'ĺļľŀłḷӏ1|',
    m: 'ṁṃм',
    n: 'ñńņňŉṅṇпո',
    o: 'òóôõöøōŏőơǒọỏốồổỗộớờởỡợоοσօ0',
    p: 'ṗрρ',
    q: 'ԛզ',
    r: 'ŕŗřṙṛгꭇ',
    s: 'śŝşšșṡṣѕ5$',
    t: 'ţťŧțṫṭтτ',
    u: 'ùúûüũūŭůűųưǔụủứừửữựυսц',
    v: 'ṽṿѵν',
    w: 'ŵẁẃẅẇẉԝшω',
    x: 'ẋẍхχ',
    y: 'ýÿŷỳỵỷỹуүγ',
    z: 'źżžẓʐ',
  }).flatMap(([k, l]) => [...l].map(c => [c, k])),
);
const llano = t => [...t.toLowerCase()].map(c => IGUALES.get(c) || c).join('');
/// Como se ve de un vistazo: «rn» parece «m», y «vv», «w».
const silueta = t => llano(t).replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/i/g, 'l');

/// ¿A una sola errata: una letra de más, de menos, cambiada o dos cruzadas?
function errata(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return (
      a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    );
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
/// Lo que suele acompañar al nombre de la marca en un fraude, y casi nunca en una web de aficionados.
const CEBO =
  /^(acceso|accesos|access|account|accounts|actuali[sz]a\w*|aduanas?|alerta?s?|app|area|auth|aviso|ayuda|banca|bloque\w*|bonus|cancel\w*|cliente?s?|cobro|confirm\w*|connect|consignment|cuenta|customer|delivery|desbloque\w*|devolucion|entrega|envios?|es|gift|giveaway|help|id|incidencia|info|ingres\w*|limite\w*|live|log|login|logon|movil|multa|multas|notifica\w*|official|oficial|online|pago|pagos|paquetes?|particulares|pay|payment|pedido|portal|premio|promo\w*|recover\w*|recupera\w*|reembolso|refund|regalo|renova\w*|renew\w*|secure|security|segur\w*|service|servicios?|sesion|sign|signin|soporte|sso|start|support|suspen\w*|tasas?|token|track|tracking|update|usuario|validacion|validar|verific\w*|verify|wallet|web|withdraw\w*)$/;
/// Terminaciones baratas, donde casi todo dura unos días.
const BARATA =
  /\.(top|xyz|icu|cfd|sbs|cyou|shop|online|site|store|live|click|link|buzz|rest|bond|monster|quest|lol|vip|win|fun|space|website|cam|help|support|info|cc|ru|su|tk|ml|ga|cf|gq|casa|surf|digital|life|today|world|pro|beauty|autos|skin|hair)$/;

const porDominio = new Map(),
  porNombre = [];
for (const m of MARCAS) {
  const x = { nombre: m.n, real: m.d[0] };
  for (const d of m.d) porDominio.set(d, x);
  for (const k of m.k || [m.d[0].split('.')[0]]) porNombre.push({ k, s: silueta(k), m: x });
}
/// Las que se parecen de verdad a una marca y no engañan a nadie. Salieron al pasar las 100.000 webs más visitadas.
const HONRADAS = new Set(
  'telegra.ph telegraf.rs correios.com.br seg-social.pt minted.com ucoin.net winance.exchange tiktokv.us tiktokv.eu tiktokw.us tiktokw.eu telegraf.by phantom.land idealist.org paypay.ne.jp revolt.tv mobistar.be labanca.com.uy wmtransfer.com lithub.com gbooking.ru so-ups.ru'.split(
    ' ',
  ),
);
/// Google tiene su nombre en casi todos los países, y varias marcas, su propia terminación.
const OFICIAL = /\.(gov|gob|edu|mil)(\.[a-z]{2})?$|\.(go|gouv|gub)\.[a-z]{2}$/,
  DE_PAIS = /^google\.((com?|ne)\.)?[a-z]{2}$/,
  DE_MARCA =
    /\.(google|microsoft|apple|amazon|bbva|santander|gle|youtube|visa|dhl|ups|fedex|netflix|playstation|orange|vodafone|ing|seat|azure|office|windows|bing|xbox|aws)$/;
/// Las del usuario: donde tiene guardada una contraseña. Su banco de pueblo está tan protegido como los grandes.
function suyas(l) {
  const r = [];
  for (const h of l) {
    const d = dominio(h),
      k = d.split('.')[0];
    if (!porDominio.has(d) && k.length >= 5 && d.includes('.') && !/^[\d.]+$/.test(d))
      r.push({ k, s: silueta(k), m: { nombre: d, real: d, suya: true } });
  }
  return r;
}
/// `mias`: lo que da `suyas`. `fiar`: ¿es una web donde el usuario ya entra?
function mira(h, mias = [], fiar = () => false) {
  h = String(h || '')
    .toLowerCase()
    .replace(/\.$/, '');
  const reg = dominio(h);
  if (!reg.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || porDominio.has(reg) || fiar(reg)) return null;
  if (
    HONRADAS.has(reg) ||
    OFICIAL.test(h) ||
    DE_MARCA.test(h) ||
    (DE_PAIS.test(reg) && !/\.(tk|ml|ga|cf|gq)$/.test(reg))
  )
    return null;
  const visto = domainToUnicode(h) || h,
    // En un alojamiento gratuito, el nombre lo pone quien quiera.
    casa = [...CASAS].find(c => h.endsWith('.' + c)),
    propio = casa ? visto.slice(0, -casa.length - 1) : visto,
    partes = propio.split('.'),
    nombre = casa ? partes.at(-1) : domainToUnicode(reg).split('.')[0],
    sil = silueta(nombre),
    trozos = llano(propio)
      .split(/[.\-_]+/)
      .filter(Boolean),
    crudos = propio.split(/[.\-_]+/).filter(Boolean),
    da = (nivel, por, m) => ({ nivel, por, nombre: m.nombre, real: m.real, suya: !!m.suya });
  // La dirección verdadera, metida entera por delante: bbva.es.entrar.top
  for (const [d, m] of porDominio)
    if (d.length > 5 && (h.startsWith(d + '.') || h.includes('.' + d + '.')) && !reg.startsWith(d + '.'))
      return da('alto', 'dentro', m);
  const todas = [...mias, ...porNombre];
  for (const { k, s, m } of todas) {
    if (k.length < 4 || nombre === k) continue;
    // Se ve igual y no es igual.
    if (sil === s && nombre !== k) return da(/[^\x20-\x7e]/.test(nombre) ? 'alto' : 'medio', 'letras', m);
  }
  for (const { k, m } of todas)
    if (k.length >= 6 && k !== 'icloud' && nombre !== 'finance' && errata(llano(nombre), k))
      return da('medio', 'errata', m);
  const cebos = crudos.filter(t => CEBO.test(t)).length;
  for (const { k, m } of todas) {
    const suelto = trozos.includes(k),
      pegado =
        !suelto &&
        k.length >= 5 &&
        k !== 'apple' &&
        k !== 'icloud' &&
        k !== 'orange' &&
        trozos.some(t => t.startsWith(k) || t.endsWith(k));
    if (!suelto && !pegado) continue;
    if (cebos || casa || BARATA.test(reg)) return da('medio', 'nombre', m);
  }
  return null;
}
const esMarca = h => porDominio.has(dominio(h)) || OFICIAL.test(h) || DE_MARCA.test(h);
/// La marca con la que se presenta una página: la primera palabra o el título entero, no una mención de paso.
function nombrada(t) {
  t = String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  for (const m of MARCAS) {
    const n = m.n
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (n.length < 3) continue;
    const i = t.indexOf(n);
    if (i >= 0 && !/[a-z0-9]/.test(t[i - 1] || ' ') && !/[a-z0-9]/.test(t[i + n.length] || ' '))
      return { nombre: m.n, real: m.d[0] };
  }
  return null;
}
module.exports = { mira, suyas, silueta, errata, esMarca, nombrada, BARATA, MARCAS };
