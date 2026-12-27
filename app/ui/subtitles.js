// Los subtítulos: capta lo que suena en la pestaña, se lo da a Ruster por partes y pinta lo que vuelve.
const $ = i => document.getElementById(i),
  megas = n => (n / 1e6).toLocaleString('es', { maximumFractionDigits: 0 }) + ' MB';
let estado = '',
  reloj,
  justo = false;
const nada = t => {
  $('t').className = 'nada';
  $('t').textContent = t;
};
const TEXTOS = {
  pide: d =>
    `Se reconoce la voz en tu equipo, sin mandarla a nadie.${d.pesa ? ` Se bajan ${megas(d.pesa)}, una vez.` : ''}`,
  baja: d => `Bajando: ${megas(d.van)} de ${megas(d.total)}`,
  abre: () => 'Preparando los subtítulos…',
  oye: () => 'Escuchando…',
  mal: d => d.mal,
};
ruster.oye(d => {
  if (d.lineas) {
    if (estado !== 'oye') return;
    const t = d.lineas.join(' ').trim();
    if (!t) return;
    const s = document.createElement('span');
    s.textContent = t;
    $('t').className = '';
    $('t').replaceChildren(s);
    $('c').hidden = false;
    clearTimeout(reloj);
    // Si nadie habla, que no tape.
    reloj = setTimeout(() => ($('c').hidden = true), 6000);
    return;
  }
  clearTimeout(reloj);
  if (d.estado !== 'oye') para();
  if (d.estado === 'oye' && estado === 'oye') {
    if (d.justo && !justo) $('t').title = 'Este equipo va justo: puede faltar alguna frase';
    justo = d.justo;
    return;
  }
  estado = d.estado;
  $('c').hidden = false;
  $('c').className = estado;
  nada(TEXTOS[estado](d));
  $('b').hidden = estado !== 'baja';
  $('b').value = d.total ? d.van / d.total : 0;
  $('l').hidden = !['pide', 'oye'].includes(estado);
  $('l').replaceChildren(...d.idiomas.map(x => new Option(x.nombre, x.l, false, x.l === d.l)));
  $('si').hidden = !['pide', 'baja'].includes(estado);
  $('si').textContent = estado === 'baja' ? 'Cancelar' : d.pesa ? 'Bajar y empezar' : 'Empezar';
  if (estado === 'oye') reloj = setTimeout(() => ($('c').hidden = true), 6000);
});
$('l').onchange = e => ruster.di('idioma', e.target.value);
$('si').onclick = () => ruster.di(estado === 'baja' ? 'cancela' : 'empieza');
$('no').onclick = () => ruster.di('cierra');

let suena;
function para() {
  suena?.ctx.close();
  for (const t of suena?.s.getTracks() || []) t.stop();
  suena = null;
}
/// La llama Ruster. Se pide también la imagen porque sin ella no se puede, y se suelta en el acto.
// eslint-disable-next-line no-unused-vars
async function capta() {
  para();
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    for (const t of s.getVideoTracks()) t.stop();
    if (!s.getAudioTracks().length) return false;
    const ctx = new AudioContext({ sampleRate: 16000 });
    suena = { s, ctx };
    await ctx.audioWorklet.addModule('subtitles-audio.js');
    const n = new AudioWorkletNode(ctx, 'trozos', {
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: 'explicit',
    });
    n.port.onmessage = e => ruster.di('suena', e.data);
    ctx.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(n);
    return true;
  } catch {
    para();
    return false;
  }
}
