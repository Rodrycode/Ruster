const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { lee } = require('./fake-electron').app('network/own-vpn');

const K = 'A'.repeat(43) + '=',
  BUENO = `[Interface]\nPrivateKey = ${K}\nAddress = 10.2.0.2/32\nDNS = 10.2.0.1\n\n[Peer]\nPublicKey = ${K}\nAllowedIPs = 0.0.0.0/0, ::/0\nEndpoint = 1.2.3.4:51820\n`;
test('un archivo de WireGuard se entiende', () => {
  const t = lee('\uFEFF' + BUENO.replaceAll('\n', '\r\n'));
  assert.match(t, /DNS = 10\.2\.0\.1/);
  assert.match(t, /Endpoint = 1\.2\.3\.4:51820/);
});
test('de él no se coge nada que ejecute, lea o abra otra cosa', () => {
  const t = lee(
    BUENO.replace('DNS', 'PostUp = rm -rf /\nMTU = $SECRETO\nDNS') +
      '\n[TCPServerTunnel]\nListenPort = 22\nTarget = localhost:22\n[Socks5]\nBindAddress = 0.0.0.0:1\n',
  );
  assert.doesNotMatch(t, /PostUp|SECRETO|Tunnel|Socks5|0\.0\.0\.0:1/);
});
test('sin DNS se pone uno, para que los nombres vayan también por la VPN', () => {
  assert.match(lee(BUENO.replace(/DNS.*\n/, '')), /DNS = 1\.1\.1\.1/);
  assert.match(lee(BUENO.replace('10.2.0.1', 'micasa.lan')), /DNS = 1\.1\.1\.1/);
});
test('si no vale, dice por qué', () => {
  assert.throws(() => lee('client\nremote vpn.es 1194'), /no es de WireGuard/);
  assert.throws(() => lee(BUENO.replace(/PrivateKey.*\n/, '')), /falta tu clave/);
  assert.throws(() => lee(BUENO.replace(/Endpoint.*\n/, '')), /falta el servidor/);
});
