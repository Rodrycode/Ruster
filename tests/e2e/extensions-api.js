// Lo que las extensiones piden a Ruster: capturar, descargar, entrar con una cuenta, el panel lateral… Sin Playwright, por lo mismo que
// extensions-background.js. Lo que se prueba está en extension-api/main.js, que va dentro de Ruster.
const { spawn } = require('child_process');
const LINUX = process.platform === 'linux',
  p = spawn(
    process.env.ELECTRON,
    [
      ...(LINUX ? ['--ozone-platform=x11', '--disable-gpu'] : ['--use-mock-keychain']),
      __dirname + '/extension-api/main.js',
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined }, stdio: ['ignore', 'inherit', 'inherit'] },
  );
p.on('close', c => process.exit(c ?? 1));
