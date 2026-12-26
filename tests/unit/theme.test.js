const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');
/// Abre un perfil guardado con esto, como si Ruster acabara de arrancar.
const abre = guardado => {
  const f = path.join(carpeta, 'datos.json');
  guardado ? fs.writeFileSync(f, JSON.stringify(guardado)) : fs.rmSync(f, { force: true });
  delete require.cache[require.resolve('../../app/storage/data.js')];
  const D = app('storage/data.js'),
    d = D.datos();
  D.ya();
  return [d, JSON.parse(fs.readFileSync(f, 'utf8'))];
};
test('un perfil nuevo, y uno de antes, empiezan en automático', () => {
  assert.equal(abre()[0].tema, 'sistema');
  assert.equal(abre({ barra: false })[0].tema, 'sistema');
  assert.equal(abre({ vistaInicio: { tema: 'sistema', fondo: 'bosque' } })[0].tema, 'sistema');
});
test('el tema elegido en el inicio pasa a ser el de todo, y queda guardado', () => {
  for (const d of abre({ vistaInicio: { tema: 'oscuro', fondo: 'bosque' } })) {
    assert.equal(d.tema, 'oscuro');
    assert.deepEqual(d.vistaInicio, { fondo: 'bosque' });
  }
});
test('lo que ya se eligió en Ajustes no lo cambia el del inicio', () => {
  assert.equal(abre({ tema: 'claro', vistaInicio: { tema: 'oscuro' } })[0].tema, 'claro');
});
test('la página de inicio es la original, salvo a quien haya elegido la de columnas', () => {
  assert.equal(abre()[0].tipoInicio, 'tradicional');
  assert.equal(abre({ barra: false })[0].tipoInicio, 'tradicional');
  assert.equal(abre({ tipoInicio: 'avanzada' })[0].tipoInicio, 'avanzada');
});
