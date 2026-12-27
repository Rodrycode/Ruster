'use strict';
// Dibuja un código QR (ISO/IEC 18004) con corrección media. Solo cifras, mayúsculas y « $%*+-./:», que es lo que lleva el de una passkey.
const LETRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:',
  // Por versión, de la 1 a la 20: cuánta corrección lleva cada bloque, y cuántos bloques.
  CORRIGE = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26],
  BLOQUES = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16],
  MASCARAS = [
    (x, y) => (x + y) % 2,
    (x, y) => y % 2,
    x => x % 3,
    (x, y) => (x + y) % 3,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => ((x * y) % 2) + ((x * y) % 3),
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
  ];
/// Los octetos que caben en una versión, quitando las marcas fijas.
function caben(v) {
  let n = (16 * v + 128) * v + 64;
  if (v > 1) {
    const a = Math.floor(v / 7) + 2;
    n -= (25 * a - 10) * a - 55;
    if (v > 6) n -= 36;
  }
  return n >> 3;
}
const utiles = v => caben(v) - CORRIGE[v - 1] * BLOQUES[v - 1];
/// Multiplica en el campo de Galois del QR.
function por(a, b) {
  let r = 0;
  for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
  return r;
}
function divisor(n) {
  const r = Array(n).fill(0);
  r[n - 1] = 1;
  for (let i = 0, raiz = 1; i < n; i++, raiz = por(raiz, 2))
    for (let j = 0; j < n; j++) r[j] = por(r[j], raiz) ^ (r[j + 1] || 0);
  return r;
}
function resto(datos, d) {
  const r = Array(d.length).fill(0);
  for (const b of datos) {
    const f = b ^ r.shift();
    r.push(0);
    d.forEach((x, i) => (r[i] ^= por(x, f)));
  }
  return r;
}
/// El texto en octetos, con su relleno y su corrección, ya entrelazados.
function octetos(texto, v) {
  const bits = [],
    pon = (x, n) => {
      while (n--) bits.push((x >> n) & 1);
    };
  pon(2, 4);
  pon(texto.length, v < 10 ? 9 : 11);
  for (let i = 0; i < texto.length; i += 2)
    if (i + 1 < texto.length) pon(LETRAS.indexOf(texto[i]) * 45 + LETRAS.indexOf(texto[i + 1]), 11);
    else pon(LETRAS.indexOf(texto[i]), 6);
  const total = utiles(v) * 8;
  if (bits.length > total) return null;
  pon(0, Math.min(4, total - bits.length));
  pon(0, -bits.length & 7);
  for (let r = 0xec; bits.length < total; r ^= 0xec ^ 0x11) pon(r, 8);
  const datos = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const n = BLOQUES[v - 1],
    d = divisor(CORRIGE[v - 1]),
    corto = Math.floor(datos.length / n),
    cortos = n - (datos.length % n),
    bloques = Array.from({ length: n }, (_, i) => {
      const de = i * corto + Math.max(0, i - cortos);
      return datos.slice(de, de + corto + (i >= cortos));
    }),
    r = [];
  for (let i = 0; i <= corto; i++) for (const b of bloques) if (i < b.length) r.push(b[i]);
  const c = bloques.map(b => resto(b, d));
  for (let i = 0; i < d.length; i++) for (const b of c) r.push(b[i]);
  return r;
}
/// Lo que cuesta leerlo: tiras y cuadros de un color, dibujos que parecen una esquina y demasiado negro o blanco.
function pega(m) {
  const T = m.length;
  let p = 0,
    negros = 0;
  for (const g of [m, m[0].map((_, x) => m.map(f => f[x]))])
    for (const f of g) {
      const s = f.join('');
      for (const t of s.match(/0{5,}|1{5,}/g) || []) p += t.length - 2;
      for (let i = 0; i <= T - 11; i++) if (/^(10111010000|00001011101)/.test(s.slice(i, i + 11))) p += 40;
    }
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      negros += m[y][x];
      if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
    }
  return p + Math.floor(Math.abs((negros * 20) / (T * T) - 10)) * 10;
}
/// Filas de unos y ceros. `null` si no cabe o lleva algo que no puede.
function qr(texto) {
  if (![...texto].every(c => LETRAS.includes(c))) return null;
  let v = 0,
    datos = null;
  while (!datos && v < 20) datos = octetos(texto, ++v);
  if (!datos) return null;
  const T = v * 4 + 17,
    m = Array.from({ length: T }, () => Array(T).fill(0)),
    fijo = Array.from({ length: T }, () => Array(T).fill(false)),
    pon = (x, y, n) => {
      if (x < 0 || y < 0 || x >= T || y >= T) return;
      m[y][x] = +n;
      fijo[y][x] = true;
    };
  for (let i = 0; i < T; i++) {
    pon(6, i, i % 2 === 0);
    pon(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [T - 4, 3],
    [3, T - 4],
  ])
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        pon(cx + x, cy + y, d !== 2 && d !== 4);
      }
  if (v > 1) {
    const n = Math.floor(v / 7) + 2,
      paso = Math.ceil((T - 13) / (2 * n - 2)) * 2,
      sitios = [6, ...Array.from({ length: n - 1 }, (_, i) => T - 7 - (n - 2 - i) * paso)];
    sitios.forEach((cx, i) =>
      sitios.forEach((cy, j) => {
        if ((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) return;
        for (let y = -2; y <= 2; y++)
          for (let x = -2; x <= 2; x++) pon(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
      }),
    );
  }
  if (v > 6) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    for (let i = 0, b = (v << 12) | r; i < 18; i++) {
      const a = T - 11 + (i % 3),
        c = Math.floor(i / 3);
      pon(a, c, (b >> i) & 1);
      pon(c, a, (b >> i) & 1);
    }
  }
  const formato = k => {
    let r = k;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const b = ((k << 10) | r) ^ 0x5412,
      bit = i => (b >> i) & 1;
    for (let i = 0; i < 6; i++) pon(8, i, bit(i));
    pon(8, 7, bit(6));
    pon(8, 8, bit(7));
    pon(7, 8, bit(8));
    for (let i = 9; i < 15; i++) pon(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) pon(T - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) pon(8, T - 15 + i, bit(i));
    pon(8, T - 8, 1);
  };
  formato(0);
  let i = 0;
  for (let d = T - 1; d > 0; d -= 2) {
    if (d === 6) d = 5;
    for (let k = 0; k < T; k++)
      for (const x of [d, d - 1]) {
        const y = (d + 1) & 2 ? k : T - 1 - k;
        if (!fijo[y][x] && i < datos.length * 8) m[y][x] = (datos[i >> 3] >> (7 - (i++ & 7))) & 1;
      }
  }
  let mejor = null;
  MASCARAS.forEach((f, k) => {
    formato(k);
    const c = m.map((fila, y) => fila.map((n, x) => (fijo[y][x] ? n : n ^ (f(x, y) === 0))));
    const p = pega(c);
    if (!mejor || p < mejor.p) mejor = { p, c };
  });
  return mejor.c;
}
/// Para un <svg>: el lado, con su margen blanco, y el trazo.
function dibujo(texto) {
  const m = qr(texto);
  return (
    m && {
      lado: m.length + 8,
      d: m.flatMap((f, y) => f.map((n, x) => (n ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join(''),
    }
  );
}
module.exports = { qr, dibujo };
