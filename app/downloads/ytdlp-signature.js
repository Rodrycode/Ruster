'use strict';
// La firma de yt-dlp. Sus autores firman (OpenPGP, RSA y SHA-512) la lista con las huellas de cada versión.
// Esta es su clave pública: AC0C BBE6 848D 6A87 3464 AF4E 57CF 6593 3B5A 7581, la que publican en github.com/yt-dlp/yt-dlp.
const crypto = require('crypto');
const CLAVE = `-----BEGIN PUBLIC KEY-----
MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEA9Kxfc4xjwLdLYZbeQtXm
83HAFV+zW9b/nqkI5PlhGXUxE1QoN1gDOZ4AK5R3Zv32as1IDvqQGKwetBinoO33
1A3/ktFxShGXXkS2HgGqqioUom1WpQ47zgTs7bt1utOxyxE0AKgO8Ez7iLdlqpqS
+tDSHMq9uy8apoHTd5jb2doizvmz9Jykfwvj4BPR+MrcsA2tdszMej5mQp1Tjjru
l2RBZnVMcXUPXxQ6nfS3ASmNiwznEmKNbGmNGFomVh7c1aGbtZDs450uRY6v8gRy
SyJgx+6TcR5u7Pz52rq6ZkBbQxa7pLftpYQ56SlJhq/yP9yB6h/1/vZz6EuLoqkO
R6W5QfASvuFn6WohIO+S577jj32SDymMl2v9AO0KIzMIDqw/PKM0/lQpCpJCfoo1
2e4BzY5nAWlHSiu3wyBDmCOty8nOkFpBkE4oBX30lF1hwwjvWlzYT93o6hVoBjLQ
lLK25HCZFrlmO6uQEcv9OR20jNyuA1PXqrZ8ZoldVkPJ17iPSYCUEb4eT05J8uS7
cas3Jqr1jvU4xwW67NeATxDvX3F8Si/whQW81w0r7wIAK3aqpTKJ3EP8onE5Xy+q
syfBChYqlteEDE3QJ+krrmU6HVwk4iJ8KE+1o47hTyinb3x9Rj+G56nc058y8Qkg
yBLX8nz7CF/vRiOyZJP82Y0CAwEAAQ==
-----END PUBLIC KEY-----`;

/// Comprueba la firma `f` de `datos`. Devuelve cuándo se firmó, en milisegundos. Si no vale, falla.
function firmado(datos, f, clave = CLAVE) {
  const mal = () => {
    throw Error('la firma de yt-dlp no es buena');
  };
  // Un solo paquete de firma, versión 4, de un archivo binario, RSA con SHA-512. Cualquier otra cosa, no.
  if (f.length < 20 || f.length > 4096) mal();
  let p, largo;
  if ((f[0] & 0xfc) === 0x88) {
    const k = f[0] & 3;
    if (k > 1) mal();
    largo = k ? f.readUInt16BE(1) : f[1];
    p = f.subarray(k ? 3 : 2);
  } else mal();
  if (p.length !== largo || p[0] !== 4 || p[1] !== 0 || p[2] !== 1 || p[3] !== 10) mal();
  const fin = 6 + p.readUInt16BE(4);
  if (fin + 4 > p.length) mal();
  // La fecha, solo de la parte firmada.
  let cuando = 0;
  for (let i = 6; i < fin;) {
    const n = p[i];
    if (!n || n > 191 || i + 1 + n > fin) mal();
    if ((p[i + 1] & 127) === 2 && n === 5) cuando = p.readUInt32BE(i + 2) * 1000;
    i += 1 + n;
  }
  const m = fin + 2 + p.readUInt16BE(fin) + 2; // Lo no firmado se salta, y detrás van los dos primeros bytes del resumen.
  if (m + 2 > p.length) mal();
  const n = (p.readUInt16BE(m) + 7) >> 3,
    r = p.subarray(m + 2),
    k = crypto.createPublicKey(clave),
    tam = k.asymmetricKeyDetails?.modulusLength / 8 || 512;
  if (r.length !== n || n > tam || !cuando) mal();
  const cola = Buffer.alloc(6);
  cola[0] = 4;
  cola[1] = 255;
  cola.writeUInt32BE(fin, 2);
  const s = Buffer.concat([Buffer.alloc(tam - n), r]);
  if (!crypto.verify('sha512', Buffer.concat([datos, p.subarray(0, fin), cola]), k, s)) mal();
  return cuando;
}
/// La huella de `nombre` en la lista ya comprobada.
const huella = (lista, nombre) =>
  String(lista)
    .split('\n')
    .map(l => /^([0-9a-f]{64}) [ *](\S+)$/.exec(l.trim()))
    .find(m => m?.[2] === nombre)?.[1] || '';
module.exports = { firmado, huella };
