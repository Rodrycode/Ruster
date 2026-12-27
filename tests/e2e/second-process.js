// Otro Ruster a la vez que el de la prueba, con la misma carpeta de datos: para probar dos perfiles.
const { _electron } = require('playwright-core');
/// Abre otro proceso con ese perfil. `a.evaluate` habla con él.
module.exports = (...args) =>
  _electron.launch({
    executablePath: process.env.ELECTRON,
    args: [
      ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : ['--use-mock-keychain']),
      __dirname + '/launch.js',
      ...args,
    ],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined },
    timeout: 30000,
    colorScheme: null,
  });
