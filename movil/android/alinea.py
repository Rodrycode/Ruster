#!/usr/bin/python3 -I
"""alinea.py entrada salida: hace lo que zipalign. Lo que va sin comprimir empieza en múltiplo de 4, y las bibliotecas, de 16 KB."""
import struct, sys, zipfile
e, s = sys.argv[1:3]
with zipfile.ZipFile(e) as a, zipfile.ZipFile(s, 'w') as b:
    for i in a.infolist():
        if i.is_dir(): continue
        n = zipfile.ZipInfo(i.filename, (2009, 1, 1, 0, 0, 0)); n.compress_type = i.compress_type; n.external_attr = 0o644 << 16
        if i.compress_type == 0:
            m = 16384 if i.filename.endswith('.so') else 4; p = b.fp.tell() + 30 + len(i.filename.encode()); f = -p % m
            if f and f < 4: f += m
            if f: n.extra = struct.pack('<HH', 0xd935, f - 4) + bytes(f - 4)
        b.writestr(n, a.read(i))
