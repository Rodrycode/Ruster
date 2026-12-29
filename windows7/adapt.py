#!/usr/bin/python3 -I
"""adapt.py destino: copia app/ con los cambios para el motor de Windows 7. Falla si el original ha cambiado y ya no encajan."""
import json, os, re, shutil, sys
A = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = sys.argv[1]
shutil.copytree(A + '/app', D); shutil.copy(A + '/windows7/compat.js', D)
def cambia(f, *l):
    t = open(f'{D}/{f}', encoding='utf-8').read()
    for a, b in l: assert t.count(a) == 1, (f, t.count(a), a); t = t.replace(a, b)
    open(f'{D}/{f}', 'w', encoding='utf-8').write(t)
cambia('main.js', ("'use strict';\n", "'use strict';\nrequire('./compat');\n"))
cambia('windows/window.js', ('const { BrowserWindow, WebContentsView, session }', "const { WebContentsView } = require('../compat'), { BrowserWindow, session }"))
for f in ('windows/tabs.js', 'windows/panel.js', 'windows/extensions-bar.js', 'windows/own-view.js'): cambia(f, ("const { WebContentsView } = require('electron');", "const { WebContentsView } = require('../compat');"))
cambia('language/subtitles.js', ("const { WebContentsView, ipcMain, session } = require('electron')", "const { WebContentsView } = require('../compat'), { ipcMain, session } = require('electron')"))
# Si otra parte empieza a crear vistas, que no se quede con las del motor nuevo.
for p, _, fs in os.walk(D):
    for f in fs:
        if f.endswith('.js') and f not in ('compat.js', 'webtorrent.js', 'pdf-lib.min.js'):
            t = open(f'{p}/{f}', encoding='utf-8').read(); assert not re.search(r"\{[^}]*WebContentsView[^}]*\} = require\('electron'\)", t), f
# Las extensiones piden un motor más nuevo: ni la página ni su enlace.
cambia('pages/common.js', ("    extensiones: t('paginas.extensiones'),\n", ''))
shutil.rmtree(D + '/extensions/generated', ignore_errors=True)
# Este motor no tiene executeInMainWorld. Lo que se pasa como función va por un puente con nombre al azar.
cambia('preload.js', ("contextBridge.executeInMainWorld({ func, args });", """const a = args.map(x => {
      if (typeof x !== 'function') return JSON.stringify(x);
      const n = '_' + crypto.getRandomValues(new Uint32Array(2)).join('');
      contextBridge.exposeInMainWorld(n, (...y) => x(...y));
      return `window[${JSON.stringify(n)}]`;
    });
    webFrame.executeJavaScript(`(${func})(${a.join(',')})`).catch(() => {});"""))
# Muchas webs no miran lo que sabe hacer el motor, solo su número, y con el 108 no dejan entrar. Se presenta con el de los demás Ruster, y
# page.js le pone lo que le falta. A las webs a las que se dice que es Electron se les dice la versión de verdad.
V = json.load(open(A + '/versions.json', encoding='utf-8'))['electron']['chrome']; assert V > 108
cambia('network/user-agent.js', (".replace(/(Chrome\\/\\d+)[\\d.]*/, '$1.0.0.0');", f".replace(/Chrome\\/[\\d.]+/, 'Chrome/{V}.0.0.0').replace(/Windows NT [\\d.]+/, 'Windows NT 10.0');"),
    ("marcas(parseInt(process.versions.chrome) || 0)", f"marcas({V})"),
    ("  for (const k in PISTAS) if (!ya.has(k)) h[k] = PISTAS[k];\n", "  for (const k in PISTAS) if (!ya.has(k)) h[k] = PISTAS[k];\n  if (/ Electron\\//.test(h['User-Agent']) && !ya.has('sec-ch-ua')) h['sec-ch-ua'] = marcas(parseInt(process.versions.chrome));\n"))
pagina = open(A + '/windows7/page.js', encoding='utf-8').read(); assert pagina.count('__VERSION__') == 1
cambia('preload.js', ("const mundo = (func, args = []) => {", "webFrame.executeJavaScript(" + json.dumps(pagina, ensure_ascii=False) + ".replace('__VERSION__', () => /^https?:$/.test(location.protocol) && ipcRenderer.sendSync('con-escudo', 'sincera') ? 0 : " + str(V) + ")).catch(() => {});\nconst mundo = (func, args = []) => {"))
# color-mix() es de Chromium 111: se hace lo mismo con una capa del color encima, por canales.
n = 0
for f in ('ui/toolbar.css', 'ui/panel.css', 'pages/internal.css', 'pages/home/home.css'):
    p = f'{D}/{f}'; t = open(p, encoding='utf-8').read()
    def rgb(m): return m.group(0) + ''.join(f';--{k}-c:{",".join(str(int(h, 16)) for h in ([v[0]*2, v[1]*2, v[2]*2] if len(v) == 3 else [v[:2], v[2:4], v[4:6]]))}' for k, v in [(m.group(1), m.group(2))])
    t = re.sub(r'--(t|ac|barra):\s*#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b', rgb, t)
    t, k = re.subn(r'color-mix\(in srgb,\s*var\(--(\w+)\) (\d+)%,\s*transparent\)', lambda m: f'rgba(var(--{m.group(1)}-c),{int(m.group(2))/100})', t); n += k
    faltan = {v for v in re.findall(r'var\(--(\w+-c)\)', t) if f'--{v}:' not in t}; assert not faltan, (f, faltan)
    assert 'color-mix' not in t, f; open(p, 'w', encoding='utf-8').write(t)
print('colores adaptados:', n)
