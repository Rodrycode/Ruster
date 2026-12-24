#!/usr/bin/python3 -I
"""Junta las piezas de `fuente` en app/preload.js: un preload aislado no puede cargar otros archivos."""
import os, re
R = os.path.dirname(os.path.abspath(__file__)); lee = lambda n: open(f'{R}/fuente/{n}', encoding='utf-8').read()
v = lee('visual.js'); a = 'window.webkit?.messageHandlers?.rusterEscudo'
assert v.count(a) == 1
v = v.replace(a, "{ postMessage: x => ipcRenderer.invoke('visual', x) }")
e = lee('enlaces.js').replace('__PARAMETROS__', lee('parametros.json')).replace('__REBOTES__', lee('rebotes.json'))
s = lee('preload.js')
for k, t in (('__YOUTUBE__', lee('youtube.js')), ('__MEDIOS__', lee('medios.js')), ('__VISUAL__', v), ('__ENLACES__', e)):
    assert s.count(k) == 1; s = s.replace(k, t)
open(f'{R}/app/preload.js', 'w', encoding='utf-8').write(s)
