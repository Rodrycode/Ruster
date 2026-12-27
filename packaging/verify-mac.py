#!/usr/bin/python3 -I
# Comprueba por separado cada firma y cada sello de una Ruster.app ya extraída.
import struct,hashlib,plistlib,os,sys
H=lambda b:hashlib.sha256(b).digest(); lee=lambda f:open(f,'rb').read(); n=0
def huella(f,info=None,sello=None):
    global n
    m=lee(f); o=32
    for _ in range(struct.unpack('<I',m[16:20])[0]):
        c,s=struct.unpack('<2I',m[o:o+8])
        if c==0x1d: ini,tam=struct.unpack('<2I',m[o+8:o+16])
        if c==0x19 and m[o+8:o+18]==b'__LINKEDIT': _,vs,fo,fs=struct.unpack('<4Q',m[o+24:o+56]); assert fo+fs==len(m)<=fo+vs
        o+=s
    sb=m[ini:]; g,l,k=struct.unpack('>3I',sb[:12]); assert g==0xfade0cc0 and ini+tam==len(m); ix=dict(struct.unpack('>2I',sb[12+8*i:20+8*i]) for i in range(k)); cd=sb[ix[0]:]; h=struct.unpack('>9I',cd[:36]); ho,ns,nc,lim=h[4],h[6],h[7],h[8]; hh=lambda i:cd[ho+32*i:ho+32*i+32]
    assert lim==ini and all(hh(i)==H(m[4096*i:min(4096*i+4096,lim)]) for i in range(nc)); assert hh(-1)==(H(info) if info else bytes(32)) and (not sello or ns==3 and hh(-3)==H(sello)); n+=1; return H(cd[:h[1]])[:20]
def paq(d,e,i):
    s=lee(d+'/_CodeSignature/CodeResources'); vistos=set()
    for r,v in plistlib.loads(s)['files2'].items():
        a=d+'/'+r; vistos.add(r)
        if 'symlink' in v: assert os.readlink(a)==v['symlink']
        elif 'hash2' in v: assert H(lee(a))==v['hash2'],a
        else:
            if r.endswith(('.app','.docktileplugin')): c=a+'/Contents'; x=plistlib.loads(lee(c+'/Info.plist')); h=paq(c,'MacOS/'+x['CFBundleExecutable'],c+'/Info.plist')
            elif r.endswith('.framework'): c=a+'/Versions/A'; h=paq(c,os.path.basename(r)[:-10],c+'/Resources/Info.plist')
            else: h=huella(a)
            assert h==v['cdhash'],a
    for p,_,fs in os.walk(d):
        for f in fs:
            r=os.path.relpath(p+'/'+f,d); assert r in vistos or r in (e,'Info.plist','PkgInfo') or r.startswith('_CodeSignature') or any(r.startswith(v+'/') for v in vistos),'sin sellar: '+r
    return huella(d+'/'+e,lee(i),s)
C=sys.argv[1]+'/Contents'; paq(C,'MacOS/Ruster',C+'/Info.plist'); print('firmas correctas:',n)
