#!/usr/bin/python3 -I
# Cierra puertas que un navegador no necesita: usar el programa como Node (0), NODE_OPTIONS (2), el depurador por línea de órdenes (3)
# y que un archivo del disco abierto en una pestaña pueda leer los demás (7). En Linux el 0 se queda (--node): lo usan «ruster --mcp» y las listas.
import sys
f=sys.argv[1]; b=bytearray(open(f,'rb').read()); m=b'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'; assert b.count(m)==1; i=b.index(m)+len(m); assert b[i]==1 and b[i+1]>=4
for k in (2,3,7) if '--node' in sys.argv else (0,2,3,7):
  if k>=b[i+1]: continue # El motor de Windows 7 tiene menos.
  assert b[i+2+k] in b'01'; b[i+2+k]=ord('0')
open(f,'wb').write(b)
