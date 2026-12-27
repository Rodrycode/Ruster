// Prepara app/shield/resources.json: node shield-resources.mjs CARPETA SALIDA. CARPETA lleva «ub» (gorhill/uBlock, etiqueta 1.78.0) y «adblock-resources-master» (brave/adblock-resources).
import fs from 'fs';
const R = process.argv[2],
  salida = process.argv[3];
const { builtinScriptlets } = await import(R + '/ub/src/js/resources/scriptlets.js');
const mapa = (await import(R + '/ub/src/js/redirect-resources.js')).default,
  MIME = {
    js: 'application/javascript',
    gif: 'image/gif',
    png: 'image/png',
    html: 'text/html',
    css: 'text/css',
    json: 'application/json',
    mp3: 'audio/mp3',
    mp4: 'video/mp4',
    txt: 'text/plain',
    xml: 'text/xml',
  };
const l = [],
  b = x => Buffer.from(x).toString('base64');
for (const [n, p] of mapa) {
  const f = R + '/ub/src/web_accessible_resources/' + n;
  if (n === 'google-ima-dai.js' || n === 'click2load.html' || !fs.existsSync(f)) continue;
  l.push({
    name: n,
    aliases: [].concat(p.alias || []),
    kind: { mime: MIME[n.split('.').pop()] || 'text/plain' },
    content: fs.readFileSync(f).toString('base64'),
  });
}
l.push(...JSON.parse(fs.readFileSync(R + '/adblock-resources-master/dist/resources.json')));
for (const s of builtinScriptlets)
  l.push({
    name: s.name,
    aliases: s.aliases || [],
    kind: { mime: s.name.endsWith('.fn') ? 'fn/javascript' : 'application/javascript' },
    content: b(s.fn.toString()),
    dependencies: s.dependencies || [],
  }); // el permiso de «trusted-» se mira en listas.js, por procedencia
// Arreglos propios a la pieza de anuncios de Google: no se para si la web vigila `googletag.cmd`, y lleva las funciones que le faltaban.
{
  const g = l.find(x => x.name === 'googletagservices_gpt.js');
  let t = Buffer.from(g.content, 'base64').toString();
  const cambia = (a, c) => {
    if (t.split(a).length !== 2) throw Error('la pieza gpt ha cambiado: ' + a);
    t = t.replace(a, () => c);
  };
  cambia(
    'gpt.cmd = [];\n    gpt.cmd.push = function(a) {',
    "const pon = (o, k, x) => { try { o[k] = x; } catch { } if ( o[k] !== x ) { try { Object.defineProperty(o, k, { value: x, writable: true, configurable: true }); } catch { } } };\n    pon(gpt, 'cmd', []);\n    const haz = function(a) {",
  );
  cambia('gpt.companionAds = function', "pon(gpt.cmd, 'push', haz);\n    gpt.companionAds = function");
  cambia('gpt.cmd.push(cmd.shift());', 'haz(cmd.shift());');
  cambia('const cmd = gpt.cmd || [];', 'const cmd = Array.from(gpt.cmd || []);');
  cambia(
    'p.updateTargetingFromMap = noopthisfn;\n    //\n    const gpt',
    'p.updateTargetingFromMap = noopthisfn;\n    p.setForceSafeFrame = noopthisfn;\n    p.setSafeFrameConfig = noopthisfn;\n    p.setConfig = noopfn;\n    p.getConfig = function() { return {}; };\n    p.getServices = nooparrayfn;\n    p.getOutOfPage = function() { return false; };\n    p.getHtml = noopstrfn;\n    p.getSizes = nooparrayfn;\n    //\n    const gpt',
  );
  cambia(
    'gpt.setConfig = noopfn;',
    'gpt.setConfig = noopfn;\n    gpt.getConfig = function() { return {}; };\n    gpt.openConsole = noopfn;\n    gpt.enums = gpt.enums || { OutOfPageFormat: {}, RewardedPayload: {}, TrafficSource: {} };\n    gpt.secureSignalProviders = gpt.secureSignalProviders || [];',
  );
  // Vacía, delata que no es la de Google.
  cambia('gpt.getVersion = noopstrfn;', "gpt.getVersion = function() { return '2026121001'; };");
  g.content = b(t);
}
// La de Amazon no atendía lo que la web había dejado en cola: llega en una lista, no en dos partes.
{
  const g = l.find(x => x.name === 'amazon_apstag.js'),
    t = Buffer.from(g.content, 'base64').toString(),
    a = '_Q.push = function(prefix, args) {';
  if (t.split(a).length !== 2) throw Error('la pieza apstag ha cambiado');
  g.content = b(t.replace(a, () => a + '\n        if ( Array.isArray(prefix) ) { [ prefix, args ] = prefix; }'));
}
const v = new Set(),
  u = l.filter(x => !v.has(x.name) && v.add(x.name));
fs.writeFileSync(salida, JSON.stringify(u));
console.log(u.length, 'recursos', fs.statSync(salida).size, 'repetidos', l.length - u.length);
