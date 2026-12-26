const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { SINCERAS, sincera } = require('./fake-electron').app('network/honest-sites');

test('se dice la verdad solo al acceso de Google y a la comprobación de Cloudflare', () => {
  assert.deepEqual([...SINCERAS], ['challenges.cloudflare.com', 'accounts.google.com']);
  for (const u of [
    'https://accounts.google.com/',
    'https://accounts.google.com/v3/signin/identifier?continue=https://mail.google.com/',
    'https://ACCOUNTS.google.com/ServiceLogin',
    'https://challenges.cloudflare.com/turnstile/v0/api.js',
  ])
    assert.equal(sincera(u), true, u);
});
test('las direcciones parecidas no cuentan', () => {
  for (const u of [
    'https://accounts.google.com.otra.test/',
    'https://accounts.google.com@otra.test/',
    'https://otra.test/accounts.google.com',
    'https://otra.test/?u=https://accounts.google.com/',
    'https://accounts-google.com/',
    'https://xaccounts.google.com/',
    'https://a.accounts.google.com/',
    'https://google.com/',
    'https://www.google.com/',
    'https://mail.google.com/',
    'https://accounts.youtube.com/',
    'https://www.cloudflare.com/',
    'ftp://accounts.google.com/',
    'about:blank',
    'accounts.google.com',
    '',
  ])
    assert.equal(sincera(u), false, u);
});
