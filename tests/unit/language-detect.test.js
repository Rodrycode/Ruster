const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { idioma, llano } = require('../../app/language/detect.js');
const LISTA = require('../../app/language/pieces.json');
const T = {
  en: 'The city council voted on Tuesday to extend the tram line to the airport, and work will begin in the spring.',
  es: 'El ayuntamiento ha votado este martes ampliar la línea del tranvía hasta el aeropuerto, y las obras empezarán en primavera.',
  fr: "Le conseil municipal a voté mardi le prolongement de la ligne de tramway jusqu'à l'aéroport, et les travaux vont commencer.",
  de: 'Der Stadtrat hat am Dienstag beschlossen, die Straßenbahn bis zum Flughafen zu verlängern, und die Arbeiten beginnen im Frühjahr.',
  it: 'Il consiglio comunale ha votato martedì per estendere la linea del tram fino all’aeroporto, e i lavori cominceranno in primavera.',
  pt: 'A câmara municipal votou na terça-feira para estender a linha do elétrico até ao aeroporto, e as obras vão começar na primavera.',
  nl: 'De gemeenteraad heeft dinsdag besloten om de tramlijn door te trekken naar het vliegveld, en het werk begint in het voorjaar.',
  ca: "L'ajuntament ha votat aquest dimarts ampliar la línia del tramvia fins a l'aeroport, i les obres començaran a la primavera amb els veïns.",
  pl: 'Rada miasta zagłosowała we wtorek za przedłużeniem linii tramwajowej do lotniska, a prace rozpoczną się na wiosnę i nie potrwają długo.',
  sv: 'Kommunfullmäktige röstade på tisdagen för att förlänga spårvägen till flygplatsen, och arbetet ska börja under våren.',
  fi: 'Kaupunginvaltuusto päätti tiistaina jatkaa raitiotietä lentokentälle, ja työt alkavat keväällä, mutta se ei ole vielä varmaa.',
  tr: 'Belediye meclisi salı günü tramvay hattının havaalanına kadar uzatılması için oy kullandı ve bu çalışmalar ilkbaharda başlayacak.',
  ru: 'Городской совет во вторник проголосовал за продление трамвайной линии до аэропорта, и работы начнутся весной.',
  uk: 'Міська рада у вівторок проголосувала за продовження трамвайної лінії до аеропорту, і роботи почнуться навесні.',
  hbs: 'Skupština grada je u utorak odlučila da produži tramvajsku liniju do aerodroma, a radovi će početi na proleće.',
  ja: '市議会は火曜日、路面電車の路線を空港まで延長することを決定し、春に工事が始まる予定です。',
  ko: '시의회는 화요일 공항까지 전차 노선을 연장하기로 결정했으며 공사는 봄에 시작될 예정이다.',
  'zh-Hans': '市议会周二投票决定将有轨电车线路延长到机场，工程将于春天开始，这对市民来说是好消息。',
  'zh-Hant': '市議會週二投票決定將有軌電車線路延長到機場，工程將於春天開始，這對市民來說是好消息。',
  ar: 'صوت مجلس المدينة يوم الثلاثاء على تمديد خط الترام إلى المطار وستبدأ الأعمال في الربيع',
  el: 'Το δημοτικό συμβούλιο ψήφισε την Τρίτη για την επέκταση της γραμμής του τραμ μέχρι το αεροδρόμιο.',
};
test('se sabe el idioma por el texto', () => {
  for (const [k, t] of Object.entries(T)) assert.equal(idioma(t), k);
});
test('lo que diga la página solo vale si el texto no está claro', () => {
  assert.equal(idioma(T.es, 'en'), 'es', 'la etiqueta miente');
  assert.equal(idioma('Contacto', 'es-MX'), 'es', 'poco texto');
  assert.equal(idioma('', ''), '');
  assert.equal(idioma('12345 — 67890'), '');
  assert.equal(idioma(T.sv, 'da'), 'da', 'entre parecidos, se le cree');
});
test('los códigos, como los llaman los modelos', () => {
  for (const [a, b] of [
    ['es-419', 'es'],
    ['zh-TW', 'zh-Hant'],
    ['zh', 'zh-Hans'],
    ['no', 'nb'],
    ['hr-HR', 'hbs'],
    ['pt_BR', 'pt'],
    ['<x>', ''],
  ])
    assert.equal(llano(a), b);
});
test('cada pieza lleva su tamaño y su huella, y sale de donde tiene que salir', () => {
  for (const b of Object.values(LISTA.bases)) assert.match(b, /^https:\/\//);
  for (const [k, l] of Object.entries(LISTA.piezas))
    for (const x of l) {
      assert.match(x.h, /^[0-9a-f]{64}$/, k);
      assert.ok(x.t > 0 && x.t < 80e6, k);
      assert.ok(LISTA.bases[x.u[0]] && x.u[1] === ':' && !x.u.includes('..'), k);
      if (/\.(zst|bin\.gz|spm\.gz)$/.test(x.u)) assert.match(x.d, /^[0-9a-f]{64}$/, k);
    }
});
