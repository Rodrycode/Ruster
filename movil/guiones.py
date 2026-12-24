#!/usr/bin/python3 -I
"""guiones.py repositorio destino android|iphone: prepara para el móvil lo mismo que montar.py prepara para el ordenador."""
import sys
R, D, QUE = sys.argv[1:4]; lee = lambda n: open(f'{R}/fuente/{n}', encoding='utf-8').read(); pon = lambda n, t: open(f'{D}/{n}', 'w', encoding='utf-8').write(t)
v = lee('visual.js'); a = 'window.webkit?.messageHandlers?.rusterEscudo'; assert v.count(a) == 1
# La página no se queda con el puente: se guarda aquí y se quita de la vista.
# En el iPhone, WebKit da ese mismo puente en un mundo aparte que la página no ve.
if QUE == 'iphone': pon('visual.js', "(() => { if (!/^https?:$/.test(location.protocol)) return;\n" + v + '\n})();')
else: pon('visual.js', "(() => { if (!/^https?:$/.test(location.protocol)) return; const P = window.rusterPuente; try { delete window.rusterPuente } catch {} if (!P) return;\n" + v.replace(a, "{ postMessage: async x => P.pide(location.href, x) }") + '\n})();')
e = lee('enlaces.js').replace('__PARAMETROS__', lee('parametros.json')).replace('__REBOTES__', lee('rebotes.json'))
pon('comun.js', "(() => { if (!/^https?:$/.test(location.protocol)) return; try { Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true, enumerable: true }) } catch {}\n" + e + '\n})();\n' + lee('medios.js'))
pon('youtube.js', lee('youtube.js'))
