'use strict';
// Cómo se junta lo de varios equipos. Aquí no se lee ni se escribe nada: solo se calcula.
//
// El estado es una lista de cosas, cada una con sus campos, y cada campo con su valor, cuándo se escribió y en qué equipo.
// Juntar dos estados es quedarse, campo a campo, con lo último. El orden y las veces que se haga dan igual, y por eso un archivo viejo
// o repetido no puede deshacer nada.
//
// Una cosa: { m: cuándo se borró por última vez, o null; f: { campo: [valor, ms, vuelta, equipo] } }
// Los campos escritos antes de `m` no cuentan. Está viva si tiene el campo «_», que dice qué es.

/// El momento de un cambio: la hora, una vuelta para cuando el reloj no avanza y el equipo, para desempatar.
const compara = (a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0),
  momento = c => c.slice(1),
  /// Con el mismo momento y distinto valor (un equipo copiado entero), gana uno cualquiera, pero el mismo en todas partes.
  gana = (a, b) => {
    const n = compara(momento(a), momento(b));
    if (n) return n > 0;
    return JSON.stringify(a[0]) > JSON.stringify(b[0]);
  };
const viva = x => !!x?.f._;
function uneCosa(a, b) {
  const m = !a.m || (b.m && compara(b.m, a.m) > 0) ? b.m : a.m,
    f = {};
  for (const o of [a.f, b.f])
    for (const k in o) if ((!m || compara(momento(o[k]), m) > 0) && (!f[k] || gana(o[k], f[k]))) f[k] = o[k];
  return { m: m || null, f };
}
const igual = (a, b) => {
  const k = Object.keys(a.f);
  return (
    (a.m === b.m || (!!a.m && !!b.m && !compara(a.m, b.m))) &&
    k.length === Object.keys(b.f).length &&
    k.every(x => b.f[x] && !compara(momento(a.f[x]), momento(b.f[x])) && !gana(a.f[x], b.f[x]) && !gana(b.f[x], a.f[x]))
  );
};
/// Mete `b` en `a`. Dice si `a` ha cambiado.
function une(a, b) {
  let cambia = false;
  for (const [k, y] of b) {
    const x = a.get(k),
      z = x ? uneCosa(x, y) : y;
    if (x && igual(x, z)) continue;
    a.set(k, x ? z : { m: z.m, f: { ...z.f } });
    cambia = true;
  }
  return cambia;
}
/// El siguiente momento: después de todo lo que se ha visto, aunque el reloj de este equipo vaya atrasado.
function siguiente(estado, ahora, equipo) {
  let u = [0, 0, ''];
  const ve = t => {
    if (t && compara(t, u) > 0) u = t;
  };
  for (const x of estado.values()) {
    ve(x.m);
    for (const k in x.f) ve(momento(x.f[k]));
  }
  return ahora > u[0] ? [ahora, 0, equipo] : [u[0], u[1] + 1, equipo];
}

// --- el orden de una lista ---
// Cada cosa lleva su sitio en un texto, y entre dos siempre cabe otro. Al mover una solo cambia el suyo: lo que otro equipo haya añadido
// o movido mientras tanto se queda donde está.
const CIFRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  SITIO = /^[0-9A-Za-z]*[1-9A-Za-z]$/,
  LARGO = 40;
/// Uno entre `a` y `b`. `a` vacío, desde el principio; `b` nulo, hasta el final.
function entre(a, b) {
  if (b !== null) {
    let n = 0;
    while ((a[n] || '0') === b[n]) n++;
    if (n) return b.slice(0, n) + entre(a.slice(n), b.slice(n));
  }
  const x = a ? CIFRAS.indexOf(a[0]) : 0,
    y = b !== null ? CIFRAS.indexOf(b[0]) : CIFRAS.length;
  if (y - x > 1) return CIFRAS[(x + y) >> 1];
  if (b !== null && b.length > 1) return b[0];
  return CIFRAS[x] + entre(a.slice(1), null);
}
/// `n` seguidos, repartidos.
function varios(a, b, n) {
  if (!n) return [];
  const i = n >> 1,
    m = entre(a, b);
  return [...varios(a, m, i), m, ...varios(m, b, n - i - 1)];
}
/// La parte más larga que ya está en orden: esas no se han movido.
function quietas(l, sitio) {
  const fin = [],
    antes = new Map();
  for (const k of l) {
    const s = sitio.get(k);
    if (!s) continue;
    let a = 0,
      b = fin.length;
    while (a < b) {
      const i = (a + b) >> 1;
      if (sitio.get(fin[i]) < s) a = i + 1;
      else b = i;
    }
    antes.set(k, fin[a - 1]);
    fin[a] = k;
  }
  const r = new Set();
  for (let k = fin.at(-1); k !== undefined; k = antes.get(k)) r.add(k);
  return r;
}
/// El sitio de cada una de `l`, que viene en orden, tocando los menos posibles de los que ya había.
function sitios(l, habia, desde = '') {
  const q = quietas(l, habia),
    r = new Map();
  let grupo = [];
  const cierra = hasta => {
    const s = varios(desde, hasta, grupo.length);
    grupo.forEach((k, i) => r.set(k, s[i]));
    grupo = [];
  };
  for (const k of l) {
    if (!q.has(k)) {
      grupo.push(k);
      continue;
    }
    cierra(habia.get(k));
    r.set(k, (desde = habia.get(k)));
  }
  cierra(null);
  // De tanto meter en el mismo hueco se alargan: se reparten todos otra vez.
  if (![...r.values()].some(s => s.length > LARGO)) return r;
  const s = varios('', null, l.length); // Sin mirar los de otros: se cruzarán, pero no se pierde ninguno.
  return new Map(l.map((k, i) => [k, s[i]]));
}

// --- lo que ha cambiado aquí ---
const delante = (a, s, b, z) => s < z || (s === z && a < b);
/// Apunta en `estado` las diferencias entre lo que hay y lo que había la última vez. Devuelve los tipos que han cambiado.
/// `hay`: { cosas: Map(clave → campos), listas: [{ claves, es(«_») }], noBorra(clave, campos) }; `es` dice si algo del estado va en esa lista. `habia`: Map(clave → campos), con su sitio.
/// Con `habia` vacío no se sabe qué ha cambiado: lo que ya esté en el estado manda, y no se borra nada.
function apunta(estado, hay, habia, ahora, equipo) {
  const t = siguiente(estado, ahora, equipo),
    tipos = new Set(),
    pon = (k, campos) => {
      const x = estado.get(k) || { m: null, f: {} };
      for (const c in campos) x.f[c] = [campos[c], ...t];
      estado.set(k, x);
      tipos.add(k[0]);
    };
  const distinto = (a, b) => JSON.stringify(a) !== JSON.stringify(b),
    nuevas = new Set();
  for (const [k, c] of hay.cosas) {
    const v = habia.get(k),
      x = estado.get(k);
    if (v && viva(x)) {
      const d = {};
      for (const n in c) if (distinto(c[n], v[n]) && distinto(c[n], x.f[n]?.[0])) d[n] = c[n];
      if (Object.keys(d).length) pon(k, d);
    } else if (viva(x)) {
      if (hay.gana?.(k, c, x)) pon(k, c);
    } else {
      // Nueva, o borrada en otro equipo pero tocada aquí después de la última vez: lo que se toca no se pierde.
      if (v && !Object.keys(c).some(n => distinto(c[n], v[n]))) continue;
      if (!v && x?.m && hay.muerta?.(k, c, x.m)) continue;
      pon(k, c);
      nuevas.add(k);
    }
  }
  for (const { claves, es } of hay.listas) {
    const mias = claves.filter(k => (habia.has(k) && viva(estado.get(k))) || nuevas.has(k)),
      antes = new Map(mias.filter(k => habia.get(k)?.sitio).map(k => [k, habia.get(k).sitio])),
      bien = mias.every(
        (k, i) => antes.has(k) && (!i || delante(mias[i - 1], antes.get(mias[i - 1]), k, antes.get(k))),
      );
    if (bien) continue;
    // Si aquí no había nada de esa lista, lo suyo va detrás de lo que ya tenga el grupo.
    let ultimo = '';
    if (!antes.size)
      for (const [k, x] of estado)
        if (k[0] === mias[0][0] && viva(x) && es(x.f._[0]) && x.f.sitio?.[0] > ultimo) ultimo = x.f.sitio[0];
    for (const [k, s] of sitios(mias, antes, ultimo)) if (s !== antes.get(k)) pon(k, { sitio: s });
  }
  for (const [k, v] of habia)
    if (!hay.cosas.has(k) && viva(estado.get(k)) && !hay.noBorra(k, v)) {
      estado.set(k, { m: t, f: {} });
      tipos.add(k[0]);
    }
  return tipos;
}
/// Las vivas de un tipo, en su orden: [clave, campos].
const vivas = (estado, tipo) =>
  [...estado]
    .filter(([k, x]) => k[0] === tipo && viva(x))
    .map(([k, x]) => [k, Object.fromEntries(Object.entries(x.f).map(([n, c]) => [n, c[0]]))])
    .sort(([a, x], [b, y]) => (delante(a, x.sitio ?? '~', b, y.sitio ?? '~') ? -1 : 1));

// --- para guardarlo ---
const EQUIPO = /^[0-9a-f]{16}$/,
  CLAVE = /^[ckrah]:[\w-]{22}$/,
  texto = v => typeof v === 'string',
  siNo = v => typeof v === 'boolean',
  numero = v => Number.isFinite(v),
  /// Cada campo, con lo que puede llevar: quien tenga la frase puede escribir cualquier cosa, y un texto que no lo sea rompería lo demás.
  CAMPOS = new Map(
    Object.entries({
      _: v => v !== '' && texto(v),
      sitio: v => texto(v) && v.length <= 200 && SITIO.test(v),
      tipo: texto,
      nombre: texto,
      icono: texto,
      color: texto,
      orden: texto,
      t: numero,
      fija: siNo,
      c: texto,
      solo: siNo,
      m: texto,
      titulo: texto,
      propio: texto,
      n: v => Number.isSafeInteger(v) && v > 0,
      v: v => texto(v) || siNo(v) || numero(v),
    }),
  ),
  /// Una página en una columna es la columna y la dirección.
  par = v => Array.isArray(v) && v.length === 2 && v.every(x => texto(x) && x),
  vale = (k, n, v) => (n === '_' && k[0] === 'r' ? par(v) : !!CAMPOS.get(n)?.(v));
const esMomento = t =>
  Array.isArray(t) &&
  t.length === 3 &&
  Number.isSafeInteger(t[0]) &&
  t[0] >= 0 &&
  t[0] <= 8.64e15 &&
  Number.isSafeInteger(t[1]) &&
  t[1] >= 0 &&
  t[1] < 2 ** 50 &&
  EQUIPO.test(t[2]);
const saca = estado => [...estado].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, x.m || 0, x.f]);
/// De un archivo ya descifrado. Lo que no se entienda se deja fuera, sin perder lo demás.
function mete(l) {
  const r = new Map();
  if (!Array.isArray(l)) throw Error('el estado no se entiende');
  for (const x of l) {
    if (!Array.isArray(x) || !CLAVE.test(x[0]) || (x[1] && !esMomento(x[1])) || typeof x[2] !== 'object' || !x[2])
      continue;
    const y = { m: x[1] || null, f: {} };
    for (const n of Object.keys(x[2])) {
      const c = x[2][n];
      if (!Array.isArray(c) || c.length !== 4 || !esMomento(c.slice(1)) || !vale(x[0], n, c[0])) continue;
      y.f[n] = c;
    }
    // Por si viniera con campos anteriores a su borrado.
    if (y.m || Object.keys(y.f).length) r.set(x[0], uneCosa(r.get(x[0]) || y, y));
  }
  return r;
}
module.exports = { compara, viva, une, siguiente, entre, sitios, apunta, vivas, saca, mete };
