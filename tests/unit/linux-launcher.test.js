const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { execFileSync } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const guion = fs.readFileSync(path.join(__dirname, '../../packaging/linux.sh'), 'utf8');

/// Lo monta con un Ruster de mentira que dice lo que se le pida.
function monta(t, dice) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lanzador-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const lanzador = guion.match(/\/usr\/bin\/ruster <<'X'\n([\s\S]*?)\nX\n/)[1];
  assert.match(lanzador, /^D=\/opt\/ruster$/m);
  fs.writeFileSync(path.join(d, 'lanzador'), lanzador.replace('D=/opt/ruster', `D='${d}'`), { mode: 0o755 });
  fs.writeFileSync(path.join(d, 'ruster'), `#!/bin/sh\necho "${dice}"\n`, { mode: 0o755 });
  return d;
}
/// El /usr/bin/ruster que se empaqueta, con un Ruster de mentira que dice qué variables y argumentos le llegan.
test(
  'un enlace abierto desde Discord no deja a Ruster con sus variables',
  { skip: process.platform === 'win32' },
  t => {
    const d = monta(t, '[${CHROME_DESKTOP-no}] [${ELECTRON_RUN_AS_NODE-no}] $*');
    const sale = execFileSync(path.join(d, 'lanzador'), ['https://example.com/?a=1&b=2'], {
      encoding: 'utf8',
      env: { ...process.env, CHROME_DESKTOP: 'discord.desktop', ELECTRON_RUN_AS_NODE: '1' },
    });
    assert.equal(sale.trim(), '[no] [no] https://example.com/?a=1&b=2');
  },
);

test(
  'el idioma elegido llega al motor antes de abrirlo, igual que lo pone Ruster',
  { skip: process.platform === 'win32' },
  t => {
    const { sinRepetir } = require('./fake-electron').app('network/languages'),
      d = monta(t, '${LANGUAGE-no} $#'),
      conf = path.join(d, 'conf con espacios'),
      lanza = env =>
        execFileSync(path.join(d, 'lanzador'), ['una web', '*'], {
          encoding: 'utf8',
          env: { PATH: process.env.PATH, HOME: d, XDG_CONFIG_HOME: conf, ...env },
        }).trim();
    assert.equal(lanza({ LANG: 'es_ES.UTF-8' }), 'no 2', 'sin elegir, no toca nada');
    fs.mkdirSync(path.join(conf, 'Ruster'), { recursive: true });
    for (const idioma of ['es', 'en'])
      for (const env of [
        { LANG: 'es_ES.UTF-8' },
        { LANG: 'en_GB.UTF-8' },
        { LANG: 'fr_FR.UTF-8@euro' },
        { LANG: 'C.UTF-8' },
        {},
        { LANG: 'es_ES.UTF-8', LC_ALL: 'en_US.UTF-8' },
        { LANG: 'es_ES.UTF-8', LANGUAGE: 'gl:es_ES:es:en' },
        { LANG: 'en_US.UTF-8', LANGUAGE: 'en:es_MX' },
      ]) {
        fs.writeFileSync(path.join(conf, 'Ruster', 'idioma'), idioma + '\n');
        const [suyo] = lanza(env).split(' '),
          con = { ...env, ...(suyo !== 'no' && { LANGUAGE: suyo }) },
          sin = { ...env };
        // Con lo del lanzador y sin ello, Ruster tiene que acabar en lo mismo.
        for (const e of [con, sin]) sinRepetir(e, 'linux', idioma);
        assert.equal(con.LANGUAGE, sin.LANGUAGE, JSON.stringify([idioma, env]));
        if (!(env.LANGUAGE || env.LC_ALL || env.LANG || '').startsWith(idioma)) assert.equal(suyo, sin.LANGUAGE);
      }
    fs.writeFileSync(path.join(conf, 'Ruster', 'idioma'), '$(touch mal)\n');
    assert.equal(lanza({ LANG: 'es_ES.UTF-8' }), 'no 2', 'lo que no es un idioma no cuenta');
  },
);
