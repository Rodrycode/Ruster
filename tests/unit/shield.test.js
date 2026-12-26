const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { motor } = require('../../app/shield/engine.js');

// El escudo.wasm que se reparte, no solo el código de Rust.
test('escudo.wasm corta, deja pasar y esconde', () => {
  const m = motor();
  assert.ok(
    m.abrir(
      m.construir([
        ['g', '||anuncios.com^\n##.publi\n'],
        ['d', '@@||anuncios.com/bueno.js\n'],
      ]),
    ),
  );
  assert.equal(m.bloquea('https://anuncios.com/a.js', 'https://web.com/', 'script'), true);
  assert.equal(m.bloquea('https://anuncios.com/bueno.js', 'https://web.com/', 'script'), false);
  assert.equal(m.bloquea('https://anuncios.com/a.js', 'https://anuncios.com/', 'script'), false, 'lo suyo, no');
  assert.equal(m.bloquea('https://web.com/a.js', 'https://web.com/', 'script'), false);
  assert.match(m.visual({ t: 'nombres', u: 'https://web.com/', c: ['publi', 'nada'] }), /\.publi/);
});
