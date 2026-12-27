#!/usr/bin/python3 -I
"""udif.py entrada.iso salida.dmg: imagen de disco comprimida de Apple (UDIF, bloques zlib), sin necesitar un Mac."""
import hashlib,plistlib,struct,sys,zlib
ISO,SAL=sys.argv[1:3]
with open(ISO,'rb') as f: b=f.read()
b+=bytes(-len(b)%2048); ns=len(b)//512; out=bytearray(); ent=b''; TR=512*512
suma=lambda x:struct.pack('>2I',2,32)+struct.pack('>I',x)+bytes(124)
for i in range(0,len(b),TR): z=zlib.compress(b[i:i+TR],9); n=len(b[i:i+TR])//512; ent+=struct.pack('>2I4Q',0x80000005,0,i//512,n,len(out),len(z)); out+=z
ent+=struct.pack('>2I4Q',0xffffffff,0,ns,0,len(out),0); c=zlib.crc32(b)
mish=b'mish'+struct.pack('>I3Q2I',1,0,ns,0,0x208,0)+bytes(24)+suma(c)+struct.pack('>I',len(ent)//40)+ent
# El disco entero es el -1. Con otro número, Finder la abre igual, pero hdiutil no, y Ruster lo usa para actualizarse.
pl=plistlib.dumps({'resource-fork':{'blkx':[{'Attributes':'0x0050','CFName':'whole disk (unknown partition : 0)','Data':mish,'ID':'-1','Name':'whole disk (unknown partition : 0)'}],'plst':[{'Attributes':'0x0050','Data':bytes(1032),'ID':'0','Name':''}]}})
koly=b'koly'+struct.pack('>3I5Q2I',4,512,1,0,0,len(out),0,0,1,1)+hashlib.sha256(b).digest()[:16]+suma(zlib.crc32(out))+struct.pack('>2Q',len(out),len(pl))+bytes(120)+suma(zlib.crc32(struct.pack('>I',c)))+struct.pack('>IQ3I',1,ns,0,0,0); assert len(koly)==512
with open(SAL,'wb') as f: f.write(bytes(out)+pl+koly)
