'use strict';
// Hace un código QR aquí mismo, sin pedírselo a ninguna web. ISO/IEC 18004, en bytes, con corrección media, o baja si es muy largo.
// Devuelve una matriz de unos y ceros, o null si no cabe en uno que se pueda leer bien con un móvil.
(() => {
  // Por versión, de la 1 a la 25: bytes de corrección en cada bloque y cuántos bloques. Más grande, un móvil ya no lo lee bien.
  const NIVELES = [
    {
      n: 0,
      corr: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28],
      bloq: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21],
      hasta: 15,
    },
    {
      n: 1,
      corr: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26],
      bloq: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12],
      hasta: 25,
    },
  ];
  /// Los bits que quedan para datos y corrección, quitados los dibujos fijos.
  const caben = v => {
    let r = (16 * v + 128) * v + 64;
    if (v > 1) {
      const a = Math.floor(v / 7) + 2;
      r -= (25 * a - 10) * a - 55;
      if (v > 6) r -= 36;
    }
    return r;
  };
  const por = (a, b) => {
    let r = 0;
    for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
    return r;
  };
  const divisor = n => {
    const d = [...Array(n - 1).fill(0), 1];
    let raiz = 1;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) d[j] = por(d[j], raiz) ^ (d[j + 1] || 0);
      raiz = por(raiz, 2);
    }
    return d;
  };
  const resto = (datos, d) => {
    const r = d.map(() => 0);
    for (const b of datos) {
      const f = b ^ r.shift();
      r.push(0);
      d.forEach((c, i) => (r[i] ^= por(c, f)));
    }
    return r;
  };
  const MASCARAS = [
    (x, y) => (x + y) % 2,
    (x, y) => y % 2,
    x => x % 3,
    (x, y) => (x + y) % 3,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => ((x * y) % 2) + ((x * y) % 3),
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
  ];
  function codifica(bytes) {
    for (const { n, corr, bloq, hasta } of NIVELES)
      for (let v = 1; v <= hasta; v++) {
        const total = caben(v) >> 3,
          c = corr[v - 1],
          k = bloq[v - 1],
          utiles = total - c * k,
          largo = v < 10 ? 8 : 16;
        if (4 + largo + bytes.length * 8 > utiles * 8) continue;
        const bits = [];
        const mete = (x, l) => {
          for (let i = l - 1; i >= 0; i--) bits.push((x >> i) & 1);
        };
        mete(4, 4);
        mete(bytes.length, largo);
        for (const b of bytes) mete(b, 8);
        mete(0, Math.min(4, utiles * 8 - bits.length));
        mete(0, -bits.length & 7);
        for (let r = 0xec; bits.length < utiles * 8; r ^= 0xec ^ 0x11) mete(r, 8);
        const datos = [];
        for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(''), 2));
        // En bloques, cada uno con su corrección, y entrelazados.
        const cortos = k - (total % k),
          corto = Math.floor(total / k) - c,
          d = divisor(c),
          bs = [];
        for (let i = 0, p = 0; i < k; i++) {
          const t = datos.slice(p, (p += corto + (i < cortos ? 0 : 1)));
          bs.push({ t, e: resto(t, d) });
        }
        const sale = [];
        for (let i = 0; i <= corto; i++) for (const b of bs) if (i < b.t.length) sale.push(b.t[i]);
        for (let i = 0; i < c; i++) for (const b of bs) sale.push(b.e[i]);
        return { v, n, sale };
      }
    return null;
  }
  function dibuja({ v, n, sale }) {
    const t = v * 4 + 17,
      m = Array.from({ length: t }, () => Array(t).fill(0)),
      fijo = m.map(f => f.map(() => false)),
      pon = (x, y, s) => {
        if (x < 0 || y < 0 || x >= t || y >= t) return;
        m[y][x] = +!!s;
        fijo[y][x] = true;
      };
    for (let i = 0; i < t; i++) {
      pon(6, i, i % 2 === 0);
      pon(i, 6, i % 2 === 0);
    }
    for (const [x, y] of [
      [3, 3],
      [t - 4, 3],
      [3, t - 4],
    ])
      for (let j = -4; j <= 4; j++)
        for (let i = -4; i <= 4; i++) {
          const q = Math.max(Math.abs(i), Math.abs(j));
          pon(x + i, y + j, q !== 2 && q !== 4);
        }
    if (v > 1) {
      const a = Math.floor(v / 7) + 2,
        paso = Math.ceil((v * 4 + 4) / (a * 2 - 2)) * 2,
        pos = [6];
      for (let p = t - 7; pos.length < a; p -= paso) pos.splice(1, 0, p);
      for (const x of pos)
        for (const y of pos)
          if (!((x === 6 && (y === 6 || y === t - 7)) || (x === t - 7 && y === 6)))
            for (let j = -2; j <= 2; j++)
              for (let i = -2; i <= 2; i++) pon(x + i, y + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
    }
    if (v > 6) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) {
        const x = t - 11 + (i % 3),
          y = Math.floor(i / 3);
        pon(x, y, (b >> i) & 1);
        pon(y, x, (b >> i) & 1);
      }
    }
    const formato = k => {
      const d = (n << 3) | k;
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412,
        q = i => (b >> i) & 1;
      for (let i = 0; i < 6; i++) pon(8, i, q(i));
      pon(8, 7, q(6));
      pon(8, 8, q(7));
      pon(7, 8, q(8));
      for (let i = 9; i < 15; i++) pon(14 - i, 8, q(i));
      for (let i = 0; i < 8; i++) pon(t - 1 - i, 8, q(i));
      for (let i = 8; i < 15; i++) pon(8, t - 15 + i, q(i));
      pon(8, t - 8, 1);
    };
    formato(0);
    let i = 0;
    for (let d = t - 1; d >= 1; d -= 2) {
      if (d === 6) d = 5;
      for (let z = 0; z < t; z++)
        for (let j = 0; j < 2; j++) {
          const x = d - j,
            y = (d + 1) & 2 ? z : t - 1 - z;
          if (fijo[y][x]) continue;
          m[y][x] = i < sale.length * 8 ? (sale[i >> 3] >> (7 - (i & 7))) & 1 : 0;
          i++;
        }
    }
    const cambia = k => {
      for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (!fijo[y][x] && !MASCARAS[k](x, y)) m[y][x] ^= 1;
    };
    // Se queda la máscara que deja el dibujo menos confuso para la cámara.
    let mejor = 0,
      menos = Infinity;
    for (let k = 0; k < 8; k++) {
      cambia(k);
      formato(k);
      const p = castigo(m);
      if (p < menos) [mejor, menos] = [k, p];
      cambia(k);
    }
    cambia(mejor);
    formato(mejor);
    return m;
  }
  function castigo(m) {
    const t = m.length;
    let p = 0,
      negros = 0;
    for (const l of [m.map(f => f.join('')), m.map((_, x) => m.map(f => f[x]).join(''))].flat()) {
      for (const [r] of l.matchAll(/0{5,}|1{5,}/g)) p += r.length - 2;
      p += 40 * [...l.matchAll(/(?=10111010000|00001011101)/g)].length;
    }
    for (let y = 0; y < t; y++)
      for (let x = 0; x < t; x++) {
        negros += m[y][x];
        if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
      }
    return p + 10 * Math.floor(Math.abs((negros * 20) / (t * t) - 10));
  }
  globalThis.codigoQR = texto => {
    const c = codifica(new TextEncoder().encode(texto));
    return c && dibuja(c);
  };
})();
