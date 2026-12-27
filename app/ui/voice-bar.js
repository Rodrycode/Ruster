// La barra de leer en voz alta. Lee frase a frase: así la pausa y la velocidad van igual en todos los sistemas, y se sabe por dónde va.
const $ = i => document.getElementById(i),
  di = x => ruster.di('voz', x);
const el = (t, p) => Object.assign(document.createElement(t), p);
let trozos = [],
  i = 0,
  parada = true,
  turno = 0,
  voces = [],
  idioma = '',
  aviso;
const SIN_VOZ = /Linux/.test(navigator.userAgent)
  ? 'Este equipo no tiene voces. Instala «speech-dispatcher» y «espeak-ng» y vuelve a abrir Ruster.'
  : 'Este equipo no tiene voces instaladas. Se añaden en los ajustes del sistema.';

/// Solo las que hablan en este equipo: a las demás habría que mandarles el texto. Las variantes de eSpeak son cientos y sobran.
const locales = () =>
  speechSynthesis
    .getVoices()
    .filter(v => v.localService === true)
    .filter((v, _, l) => !v.name.includes('+') || !l.some(x => !x.name.includes('+') && x.lang === v.lang));
/// Al principio pueden no estar: el sistema las da un poco después.
const espera = () =>
  new Promise(s => {
    let queda = 25;
    const mira = () => {
      const l = locales();
      if (l.length || !--queda) return s(l);
      setTimeout(mira, 200);
    };
    mira();
  });
const base = l => l.toLowerCase().split(/[-_]/)[0];
/// Las del idioma del texto, primero la del mismo país y la que tenga puesta el sistema. Si no hay ninguna, todas.
function eligeVoces(l, lengua) {
  const suyas = l.filter(v => base(v.lang) === base(lengua)),
    nota = v => (v.lang.toLowerCase().replace('_', '-') === lengua.toLowerCase() ? 2 : 0) + (v.default ? 1 : 0);
  return (suyas.length ? suyas : l).sort((a, b) => nota(b) - nota(a)).slice(0, 80);
}
function mal(t) {
  turno++;
  clearTimeout(aviso);
  speechSynthesis.cancel();
  document.body.classList.add('mal');
  $('dice').textContent = $('dice').title = t;
  for (const k of ['antes', 'pausa', 'despues']) $(k).disabled = true;
}
function pinta() {
  document.body.classList.toggle('parada', parada);
  $('pausa').title = $('pausa').ariaLabel = parada ? 'Seguir' : 'Pausa';
  $('antes').disabled = !i;
  $('despues').disabled = i >= trozos.length - 1;
  $('dice').textContent = trozos[i] || '';
}
function habla() {
  const t = ++turno;
  clearTimeout(aviso);
  speechSynthesis.cancel();
  parada = false;
  pinta();
  di({ o: 'va', i });
  const u = new SpeechSynthesisUtterance(trozos[i]),
    v = voces[$('voz').selectedIndex] || voces[0];
  u.voice = v;
  u.lang = v.lang;
  u.rate = +$('ritmo').value;
  u.onstart = () => clearTimeout(aviso);
  u.onend = () => {
    clearTimeout(aviso);
    if (t !== turno) return;
    if (i >= trozos.length - 1) return di({ o: 'cierra' });
    i++;
    habla();
  };
  u.onerror = e => {
    if (t === turno && !/^(interrupted|canceled)$/.test(e.error)) mal('La voz del sistema ha fallado.');
  };
  // Si el sistema se queda callado no avisa de nada.
  aviso = setTimeout(() => t === turno && mal('La voz del sistema no responde.'), 10000);
  speechSynthesis.speak(u);
}
function para() {
  turno++;
  clearTimeout(aviso);
  speechSynthesis.cancel();
  parada = true;
  pinta();
}
const salta = n => {
  i = Math.max(0, Math.min(trozos.length - 1, i + n));
  if (!parada) return habla();
  pinta();
  di({ o: 'va', i });
};
$('pausa').onclick = () => (parada ? habla() : para());
$('antes').onclick = () => salta(-1);
$('despues').onclick = () => salta(1);
$('cierra').onclick = () => di({ o: 'cierra' });
$('ritmo').onchange = () => {
  di({ o: 'pon', ritmo: +$('ritmo').value });
  if (!parada) habla();
};
$('voz').onchange = () => {
  di({ o: 'pon', idioma, voz: voces[$('voz').selectedIndex].voiceURI });
  if (!parada) habla();
};
addEventListener('keydown', e => {
  if (e.key === 'Escape') di({ o: 'cierra' });
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('pagehide', () => speechSynthesis.cancel());

ruster.oye('voz', async d => {
  ({ trozos } = d);
  const lengua = d.idioma || 'es';
  idioma = base(lengua);
  $('ritmo').replaceChildren(
    ...d.ritmos.map(n =>
      el('option', { value: n, textContent: String(n).replace('.', ',') + '×', selected: n === d.ritmo }),
    ),
  );
  voces = eligeVoces(await espera(), lengua);
  if (!voces.length) return mal(SIN_VOZ);
  const suya = voces.findIndex(v => v.voiceURI === d.voces[idioma]);
  $('voz').replaceChildren(
    ...voces.map((v, n) =>
      el('option', { textContent: v.name.replace(/ espeak-ng$/, ''), selected: n === Math.max(0, suya) }),
    ),
  );
  $('voz').hidden = voces.length < 2;
  habla();
});
