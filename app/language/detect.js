'use strict';
// En qué idioma está un texto, sin preguntar a nadie: por sus letras y, si son latinas, por sus palabras más corrientes.
// Sin traducir: son datos.
const PALABRAS = {
  en: 'the of and to in is that for it with as was on are be this have from by not you at which or an they his her we',
  es: 'de la que el en y a los del se las por un para con no una su al lo como más pero sus le ya o este sí porque está son también hasta hay donde',
  fr: 'de la le et les des en un une du que est pour qui dans par plus pas au sur ne se ce il sont avec aux mais nous vous ou été cette leur être',
  de: 'der die und in den von zu das mit sich des auf für ist im dem nicht ein eine als auch es an werden aus er hat dass sie nach wird bei einer um',
  it: 'di che la il un a per è in una sono non si le con da del come ma anche più lo gli della nel alla dei delle questo ha o al se',
  pt: 'de a o que e do da em um para é com não uma os no se na por mais as dos como mas foi ao ele das tem à seu sua ou ser quando muito nos já está também',
  nl: 'de van het een en in is dat op te zijn met voor niet aan er om ook als dan maar bij nog door naar uit heeft ze hij wordt deze werd over',
  ca: 'de la que i el a en les els del per un una amb no és al es com més o però va dels ha són aquest seva pel seu molt també hi ho aquesta',
  gl: 'de a que o e do da en un para é con non unha os no se na por máis as dos como foi ao das ten seu súa ou ser moi pola polo unha tamén cando',
  eu: 'eta da ez bat du ere dira izan zen egin den dute hori baina zuen beste egiten dago bere baino behar gabe izango hau duen dela batean',
  ro: 'de și în a la cu nu o că pe un este să din se care mai pentru au fost sunt ca lui prin sau dar al după fi ale unui această',
  pl: 'w i na z się nie do to że jest o po od za jak ale przez co dla są być był tym oraz tego które który może tylko jego czy już',
  cs: 'a v se na je že o s z do i to k ve pro za by ale si po jako jsou od jeho které který být byl nebo však také není jen už podle',
  sk: 'a v sa na je že o s z do i to k vo pre za by ale si po ako sú od jeho ktoré ktorý byť bol alebo však tiež nie len už podľa',
  sl: 'in v je na se da za so z ki pa ne s o po bi tudi kot od iz ali bo pri še do kar lahko ter ni jih bil sta več',
  hbs: 'i u je na se da za su od s ne o a po bi kao koji iz ili što će to do koje nije biti samo ali sve više bio prema tijekom',
  hu: 'a az és hogy nem is egy van meg ez volt de csak el ha már még mint kell azt lehet után minden vagy szerint fel amely ki nagyon',
  sv: 'och i att det som en på är av för med den till inte har de ett om var men sig från vi så kan när eller hade vid nu också',
  da: 'og i at det er en den til på af for med der ikke de som et har om var men sig fra vi så kan når eller havde ved nu også blev',
  nb: 'og i at det er en den til på av for med som ikke de et har om var men seg fra vi så kan når eller hadde ved nå også ble',
  fi: 'ja on ei että se oli hän mutta ovat myös kun joka tai niin kuin sen olla mukaan vain hänen jos ollut nyt sitä voi jo',
  et: 'ja on ei et see oli ta kui ka aga mis oma selle või ning seda siis nii kes tema üle olid veel välja pärast',
  lv: 'un ir ka no ar par uz tas bija kas arī nav pēc bet lai vai tā viņš var tikai gan līdz būs savu šis',
  lt: 'ir yra kad į iš su tai buvo bet kaip nuo jis dėl per už apie taip ar jau tik gali kai jo savo',
  is: 'og að í er á sem það um til við var ekki með en af hann fyrir eru því þetta hefur frá verið sér þá',
  sq: 'të e në dhe një është për me që nga i se u ka më si nuk do këtë janë ai por kjo duke',
  tr: 've bir bu için ile de da çok olarak daha ne gibi olan en ama kadar sonra var değil ya her o mi göre',
  az: 'və bir bu ilə üçün də da ki olan daha çox o kimi var sonra edir onun isə ən hər deyil olaraq qədər',
  id: 'yang dan di dengan untuk dari ini tidak dalam itu pada akan adalah juga ke atau karena oleh telah mereka bisa saya anda',
  ms: 'yang dan di dengan untuk dari ini tidak dalam itu pada akan adalah juga ke atau kerana oleh telah mereka boleh saya anda',
  vi: 'và của là có trong cho không được một người với các những đã này để khi đến từ về ra như tôi cũng',
  tl: 'ang ng sa na mga ay at ni si ito para hindi may kung siya niya nang pero ako ka mula kay',
  af: "die en van in 'n het is dat nie te wat vir met op hy sy aan om was ek ook as sal by word",
};
/// Una palabra que tienen muchos dice menos que la que solo tiene uno.
const CUANTOS = new Map();
for (const t of Object.values(PALABRAS)) for (const p of t.split(' ')) CUANTOS.set(p, (CUANTOS.get(p) || 0) + 1);
const LISTAS = Object.entries(PALABRAS).map(([k, t]) => [k, new Set(t.split(' '))]);
/// Los que se parecen tanto que, si la página dice cuál es, se le hace caso.
const PARIENTES = [
  'es gl ca pt',
  'nb da sv',
  'cs sk',
  'hbs sl',
  'hi mr',
  'id ms',
  'af nl',
  'tr az',
  'ru uk bg be hbs',
].map(t => t.split(' '));
const parientes = (a, b) => PARIENTES.some(l => l.includes(a) && l.includes(b));

/// Cada alfabeto que es de un solo idioma, o casi.
const LETRAS = [
  ['ja', /[\u3040-\u30ff]/gu],
  ['ko', /[\uac00-\ud7af\u1100-\u11ff]/gu],
  ['zh', /\p{Script=Han}/gu],
  ['ru', /\p{Script=Cyrillic}/gu],
  ['ar', /\p{Script=Arabic}/gu],
  ['el', /\p{Script=Greek}/gu],
  ['he', /\p{Script=Hebrew}/gu],
  ['hi', /\p{Script=Devanagari}/gu],
  ['bn', /\p{Script=Bengali}/gu],
  ['gu', /\p{Script=Gujarati}/gu],
  ['ta', /\p{Script=Tamil}/gu],
  ['te', /\p{Script=Telugu}/gu],
  ['kn', /\p{Script=Kannada}/gu],
  ['ml', /\p{Script=Malayalam}/gu],
  ['th', /\p{Script=Thai}/gu],
];
const tiene = (t, r) => r.test(t);
const CIRILICO = t =>
  tiene(t, /[ў]/i)
    ? 'be'
    : tiene(t, /[іїєґ]/i)
      ? 'uk'
      : tiene(t, /[јљњћђџ]/i)
        ? 'hbs'
        : tiene(t, /[ыэё]/i)
          ? 'ru'
          : tiene(t, /ъ/i)
            ? 'bg'
            : 'ru';
const ARABE = t =>
  tiene(t, /[ۇۆۈې]/)
    ? 'ug'
    : tiene(t, /[ٹڈڑےں]/)
      ? 'ur'
      : (t.match(/[پچژگی]/g) || []).length > t.length / 60
        ? 'fa'
        : 'ar';
/// Las que solo se escriben así en la China de hoy, o solo en Taiwán y Hong Kong.
const CHINO = t =>
  (t.match(/[們個這說國時來對會學發經過開關點電還沒為與]/g) || []).length >
  (t.match(/[们个这说国时来对会学发经过开关点电还没为与]/g) || []).length
    ? 'zh-Hant'
    : 'zh-Hans';

/// Lo que diga la página, como lo llaman los modelos: «es-MX» es «es», y «no», «nb».
function llano(l) {
  const t = String(l || '')
    .trim()
    .replace(/_/g, '-')
    .toLowerCase();
  if (!/^[a-z]{2,3}(-[a-z0-9]+)*$/.test(t)) return '';
  if (/^zh\b/.test(t)) return /hant|-tw|-hk|-mo/.test(t) ? 'zh-Hant' : 'zh-Hans';
  const b = t.split('-')[0];
  return { no: 'nb', nn: 'nb', iw: 'he', in: 'id', fil: 'tl', sh: 'hbs', hr: 'hbs', bs: 'hbs', sr: 'hbs' }[b] || b;
}
/// Solo por el texto. Vacío si no está claro.
function delTexto(texto) {
  const t = String(texto).slice(0, 4000).normalize('NFC'),
    letras = (t.match(/\p{L}/gu) || []).length;
  if (letras < 20) return '';
  for (const [k, r] of LETRAS) {
    const n = (t.match(r) || []).length;
    // En japonés la mitad son caracteres chinos: con unas pocas de las suyas basta.
    if (n < letras * (k === 'ja' ? 0.1 : 0.5)) continue;
    return k === 'ru' ? CIRILICO(t) : k === 'ar' ? ARABE(t) : k === 'zh' ? CHINO(t) : k;
  }
  const p = t.toLowerCase().match(/['\p{L}]+/gu) || [];
  if (p.length < 6) return '';
  const l = LISTAS.map(([k, s]) => [
      k,
      p.reduce((n, x) => n + (s.has(x) ? 1 / Math.sqrt(CUANTOS.get(x)) : 0), 0) / p.length,
    ]).sort((a, b) => b[1] - a[1]),
    [[uno, a], [dos, b]] = l;
  if (a < 0.06) return '';
  return a >= b * 1.15 || parientes(uno, dos) ? uno : '';
}
/// `dice`: lo que pone la página en `lang`. Muchas se equivocan, así que manda el texto si está claro.
function idioma(texto, dice = '') {
  const d = llano(dice),
    t = delTexto(texto);
  if (!t) return d;
  return d && parientes(d, t) ? d : t;
}
module.exports = { idioma, delTexto, llano };
