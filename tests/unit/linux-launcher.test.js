const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { execFileSync } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const guion = fs.readFileSync(path.join(__dirname, '../../packaging/linux.sh'), 'utf8');

/// El /usr/bin/ruster que se empaqueta, con un Ruster de mentira que dice qué variables y argumentos le llegan.
test(
  'un enlace abierto desde Discord no deja a Ruster con sus variables',
  { skip: process.platform === 'win32' },
  t => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lanzador-'));
    t.after(() => fs.rmSync(d, { recursive: true, force: true }));
    const lanzador = guion.match(/\/usr\/bin\/ruster <<'X'\n([\s\S]*?)\nX\n/)[1];
    assert.match(lanzador, /^D=\/opt\/ruster$/m);
    fs.writeFileSync(path.join(d, 'lanzador'), lanzador.replace('D=/opt/ruster', `D='${d}'`), { mode: 0o755 });
    fs.writeFileSync(
      path.join(d, 'ruster'),
      '#!/bin/sh\necho "[${CHROME_DESKTOP-no}] [${ELECTRON_RUN_AS_NODE-no}] $*"\n',
      { mode: 0o755 },
    );
    const sale = execFileSync(path.join(d, 'lanzador'), ['https://example.com/?a=1&b=2'], {
      encoding: 'utf8',
      env: { ...process.env, CHROME_DESKTOP: 'discord.desktop', ELECTRON_RUN_AS_NODE: '1' },
    });
    assert.equal(sale.trim(), '[no] [no] https://example.com/?a=1&b=2');
  },
);
