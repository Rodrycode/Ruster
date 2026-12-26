// El proceso de fondo de una extensión: su icono, sus menús y sus reglas de bloqueo. Sin Playwright, que se engancha a esos
// procesos y les quita lo que Ruster les pone. Lo que se prueba está en extension/main.js, que va dentro de Ruster.
const { spawn } = require('child_process');
const LINUX = process.platform === 'linux',
  p = spawn(
    process.env.ELECTRON,
    [
      ...(LINUX ? ['--ozone-platform=x11', '--disable-gpu'] : ['--use-mock-keychain']),
      __dirname + '/extension/main.js',
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined }, stdio: ['ignore', 'inherit', 'inherit'] },
  );
p.on('close', c => process.exit(c ?? 1));
