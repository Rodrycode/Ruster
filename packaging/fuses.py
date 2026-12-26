#!/usr/bin/python3 -I
# Cierra puertas que un navegador no necesita: usar el programa como Node, NODE_OPTIONS y el depurador por línea de órdenes.
import sys
f=sys.argv[1]; b=bytearray(open(f,'rb').read()); m=b'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'; assert b.count(m)==1; i=b.index(m)+len(m); assert b[i]==1 and b[i+1]>=4
for k in (0,2,3): assert b[i+2+k] in b'01'; b[i+2+k]=ord('0')
open(f,'wb').write(b)
