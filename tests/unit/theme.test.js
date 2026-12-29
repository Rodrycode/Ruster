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
test('un perfil nuevo, y uno de antes, empiezan con la página de inicio avanzada', () => {
  assert.equal(abre()[0].tipoInicio, 'avanzada');
  assert.equal(abre({ barra: false })[0].tipoInicio, 'avanzada');
});
test('los botones de Windows 7 llevan el color de la fila donde van, y los demás ninguno', () => {
  require('electron').nativeTheme ||= { shouldUseDarkColors: false };
  const T = app('windows/theme.js'),
    css = fs.readFileSync(path.join(__dirname, '../../app/ui/toolbar.css'), 'utf8'),
    colores = [...css.matchAll(/--marco: (#\w+);\s*--marco2: (#\w+);\s*--barra: (#\w+);/g)].map(m =>
      m.slice(1).map(c => (c.length === 4 ? c.replace(/\w/g, '$&$&') : c)),
    );
  assert.deepEqual(colores, [T.FILA.claro, T.FILA.oscuro, T.FILA.privada]);
  assert.equal(T.botones(null, 40, 1, true).color, T.FILA.claro[1]);
  assert.equal(T.botones('x', 44, 2, true).color, T.FILA.privada[2]);
  assert.equal(T.botones(null).color, '#00000000');
});
