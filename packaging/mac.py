#!/usr/bin/python3 -I
"""mac.py carpeta-de-electron salida.dmg: monta Ruster.app con firma local y crea el .dmg (sin necesitar un Mac)."""
import struct,hashlib,plistlib,os,shutil,subprocess,sys,re,json,tempfile,zlib
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ORI,SAL=map(os.path.abspath,sys.argv[1:3]); H=lambda b:hashlib.sha256(b).digest(); lee=lambda f:open(f,'rb').read()
V=json.load(open(A+'/app/package.json'))['version']; ID='com.yuanxrodry.ruster'; T=tempfile.mkdtemp(prefix='ruster-mac-'); os.chmod(T,0o755); R=T+'/Ruster.app'; C=R+'/Contents'
shutil.copytree(ORI+'/Electron.app',R,symlinks=True)
for d in (C+'/Resources',C+'/Frameworks/Electron Framework.framework/Versions/A/Resources'):
    for n in os.listdir(d):
        if n.endswith('.lproj') and n[:-6] not in ('es','es_419','en','en_GB','ca'): shutil.rmtree(d+'/'+n)
os.remove(C+'/Resources/default_app.asar'); os.remove(C+'/Resources/electron.icns'); shutil.copytree(A+'/app',C+'/Resources/app'); shutil.copy(A+'/THIRD_PARTY_LICENSES.txt',C+'/Resources/'); shutil.rmtree(C+'/Resources/herramientas',ignore_errors=True); subprocess.run(['node',A+'/scripts/tools.mjs','darwin-arm64' if 'arm64' in ORI else 'darwin-x64',C+'/Resources/herramientas'],check=True)
for n in ('LICENSE','LICENSES.chromium.html'): shutil.copy(ORI+'/'+n,C+'/Resources/')
os.rename(C+'/MacOS/Electron',C+'/MacOS/Ruster'); subprocess.run([sys.executable,'-I',A+'/packaging/fuses.py',C+'/Frameworks/Electron Framework.framework/Versions/A/Electron Framework'],check=True)
ic=b''
for t,n in (('icp4',16),('icp5',32),('ic11',32),('ic12',64),('ic07',128),('ic13',256),('ic08',256),('ic14',512),('ic09',512),('ic10',1024)):
    p=subprocess.run(['convert',A+'/packaging/icon.png','-resize',f'{n}x{n}','-strip','-define','png:exclude-chunks=date,time','PNG32:-'],capture_output=True,check=True).stdout; ic+=t.encode()+struct.pack('>I',len(p)+8)+p
open(C+'/Resources/ruster.icns','wb').write(b'icns'+struct.pack('>I',len(ic)+8)+ic)
i=plistlib.loads(lee(C+'/Info.plist')); i.pop('ElectronAsarIntegrity')
i.update(CFBundleDisplayName='Ruster',CFBundleName='Ruster',CFBundleExecutable='Ruster',CFBundleIconFile='ruster.icns',CFBundleIdentifier=ID,CFBundleShortVersionString=V,CFBundleVersion=V,CFBundleDevelopmentRegion='es',LSApplicationCategoryType='public.app-category.productivity',
 CFBundleURLTypes=[{'CFBundleURLName':'Web','CFBundleTypeRole':'Viewer','CFBundleURLSchemes':['http','https']},{'CFBundleURLName':'Magnet','CFBundleTypeRole':'Viewer','LSHandlerRank':'Alternate','CFBundleURLSchemes':['magnet']}],
 CFBundleDocumentTypes=[{'CFBundleTypeName':'Página web','CFBundleTypeRole':'Viewer','LSHandlerRank':'Default','LSItemContentTypes':['public.html','public.xhtml']},{'CFBundleTypeName':'PDF','CFBundleTypeRole':'Viewer','LSHandlerRank':'Alternate','LSItemContentTypes':['com.adobe.pdf']},{'CFBundleTypeName':'Torrent','CFBundleTypeRole':'Viewer','LSHandlerRank':'Alternate','LSItemContentTypes':['org.bittorrent.torrent'],'CFBundleTypeExtensions':['torrent']}],
 NSCameraUsageDescription='Una web quiere usar la cámara.',NSMicrophoneUsageDescription='Una web quiere usar el micrófono.',NSAudioCaptureUsageDescription='Una web quiere compartir el sonido.',NSBluetoothAlwaysUsageDescription='Una web quiere usar Bluetooth.',NSBluetoothPeripheralUsageDescription='Una web quiere usar Bluetooth.',NSLocationUsageDescription='Una web quiere saber dónde estás.',NSLocationWhenInUseUsageDescription='Una web quiere saber dónde estás.')
# El complemento que pinta el icono elegido en el Dock con Ruster cerrado: dock-tile.c. Lo carga el propio Dock.
DOCK='Ruster.docktileplugin'; i['NSDockTilePlugIn']=DOCK; PD=C+'/PlugIns/'+DOCK+'/Contents'; os.makedirs(PD+'/MacOS'); ar='arm64' if 'arm64' in ORI else 'x86_64'; LL='/usr/lib/llvm-19/bin/'
subprocess.run([LL+'clang',f'--target={ar}-apple-macos12','-c','-Os','-Wall','-Werror','-fvisibility=hidden','-o',T+'/dock.o',A+'/packaging/dock-tile.c'],check=True)
subprocess.run([LL+'ld64.lld','-bundle','-arch',ar,'-platform_version','macos','12.0','12.0','-fixup_chains','-adhoc_codesign','-o',PD+'/MacOS/RusterDock',T+'/dock.o',A+'/packaging/dock-tile.tbd'],check=True); os.remove(T+'/dock.o')
open(PD+'/Info.plist','wb').write(plistlib.dumps(dict(CFBundleIdentifier=ID+'.dock',CFBundleExecutable='RusterDock',CFBundleName='RusterDock',CFBundlePackageType='BNDL',NSPrincipalClass='RusterDock',CFBundleVersion=V,CFBundleShortVersionString=V,CFBundleInfoDictionaryVersion='6.0',LSMinimumSystemVersion='12.0')))
open(C+'/Info.plist','wb').write(plistlib.dumps(i))
for n in os.listdir(C+'/Frameworks'):
    f=C+'/Frameworks/'+n+'/Contents/Info.plist'
    if os.path.exists(f): x=plistlib.loads(lee(f)); x['CFBundleIdentifier']=x['CFBundleIdentifier'].replace('com.github.Electron',ID); x['CFBundleShortVersionString']=x['CFBundleVersion']=V; x['CFBundleExecutable']=n[:-4]; x.setdefault('CFBundlePackageType','APPL'); open(f,'wb').write(plistlib.dumps(x))

R1={'^Resources/':True,'^Resources/.*\\.lproj/':{'optional':True,'weight':1000.0},'^Resources/.*\\.lproj/locversion.plist$':{'omit':True,'weight':1100.0},'^Resources/Base\\.lproj/':{'weight':1010.0},'^version.plist$':True}
R2={'.*\\.dSYM($|/)':{'weight':11.0},'^(.*/)?\\.DS_Store$':{'omit':True,'weight':2000.0},'^(Frameworks|SharedFrameworks|PlugIns|Plug-ins|XPCServices|Helpers|MacOS|Library/(Automator|Spotlight|LoginItems))/':{'nested':True,'weight':10.0},'^.*':True,'^Info\\.plist$':{'omit':True,'weight':20.0},'^PkgInfo$':{'omit':True,'weight':20.0},'^Resources/':{'weight':20.0},'^Resources/.*\\.lproj/':{'optional':True,'weight':1000.0},'^Resources/.*\\.lproj/locversion.plist$':{'omit':True,'weight':1100.0},'^Resources/Base\\.lproj/':{'weight':1010.0},'^[^/]+$':{'nested':True,'weight':10.0},'^embedded\\.provisionprofile$':{'weight':20.0},'^version\\.plist$':{'weight':20.0}}
def regla(rs,p):
    m=[(1.0 if r is True else r.get('weight',1.0),{} if r is True else r) for k,r in rs.items() if re.search(k,p)]; return max(m,key=lambda x:x[0])[1] if m else None
def firma(f,ident,info=None,sello=None):
    """Firma local (sin cuenta de Apple) de un ejecutable; devuelve su huella."""
    b=bytearray(lee(f)); magia,_,_,tipo,n,tam,_,_=struct.unpack('<8I',b[:32]); assert magia==0xfeedfacf,f
    o=32; fi=le=tx=None; primera=len(b)
    for _ in range(n):
        c,s=struct.unpack('<2I',b[o:o+8])
        if c==0x19:
            g=bytes(b[o+8:o+24]).rstrip(b'\0')
            if g==b'__LINKEDIT': le=o
            if g==b'__TEXT': tx=struct.unpack('<2Q',b[o+40:o+56])
            for k in range(struct.unpack('<I',b[o+64:o+68])[0]):
                d=struct.unpack('<I',b[o+72+80*k+48:o+72+80*k+52])[0]
                if d: primera=min(primera,d)
        if c==0x1d: fi=o
        o+=s
    lo,lt=struct.unpack('<2Q',b[le+40:le+56])
    if fi is None:
        assert o+16<=primera,'sin hueco para la firma: '+f; fi=o; b[16:24]=struct.pack('<2I',n+1,tam+16); ini=(lo+lt+15)&~15; b[lo+lt:]=bytes(ini-lo-lt)
    else: ini=struct.unpack('<I',b[fi+8:fi+12])[0]; del b[ini:]
    ident=ident.encode()+b'\0'; ns=3 if sello else 2; nc=(ini+4095)//4096; cdl=88+len(ident)+32*(ns+nc); req=struct.pack('>3I',0xfade0c01,12,0); cms=struct.pack('>2I',0xfade0b01,8)
    tot=12+24+cdl+len(req)+len(cms); hueco=(tot+15)&~15; b[fi:fi+16]=struct.pack('<4I',0x1d,16,ini,hueco)
    nt=ini+hueco-lo; b[le+48:le+56]=struct.pack('<Q',nt); b[le+32:le+40]=struct.pack('<Q',(nt+16383)&~16383)
    cd=struct.pack('>9I4BI',0xfade0c02,cdl,0x20400,2,88+len(ident)+32*ns,88,ns,nc,ini,32,2,0,12,0)+struct.pack('>3I4Q',0,0,0,0,tx[0],tx[1],1 if tipo==2 else 0)+ident
    cd+=(H(sello) if sello else b'')+H(req)+(H(info) if info else bytes(32)); v=memoryview(bytes(b)); cd+=b''.join(H(v[i:min(i+4096,ini)]) for i in range(0,ini,4096)); assert len(cd)==cdl
    sb=struct.pack('>3I',0xfade0cc0,tot,3)+struct.pack('>6I',0,36,2,36+cdl,0x10000,36+cdl+len(req))+cd+req+cms
    m=os.stat(f).st_mode; open(f,'wb').write(bytes(b)+sb+bytes(hueco-tot)); os.chmod(f,m); return H(cd)[:20]
def anidada(h): return {'cdhash':h,'requirement':'cdhash H"%s"'%h.hex()}
def paquete(d,ejec,info):
    """Firma por dentro y luego el propio paquete (d: Contents, o Versions/A en un framework)."""
    f1,f2={},{}; principal=os.path.join(d,ejec)
    def anda(p):
        for n in sorted(os.listdir(p)):
            a=p+'/'+n; r=os.path.relpath(a,d)
            if r=='_CodeSignature' or a==principal: continue
            if os.path.isdir(a) and not os.path.islink(a) and n.endswith(('.app','.docktileplugin')): x=plistlib.loads(lee(a+'/Contents/Info.plist')); f2[r]=anidada(paquete(a+'/Contents','MacOS/'+x['CFBundleExecutable'],a+'/Contents/Info.plist')); continue
            if os.path.isdir(a) and not os.path.islink(a) and n.endswith('.framework'): f2[r]=anidada(paquete(a+'/Versions/A',n[:-10],a+'/Versions/A/Resources/Info.plist')); continue
            if os.path.isdir(a) and not os.path.islink(a): anda(a); continue
            q=regla(R2,r)
            if os.path.islink(a):
                if q is not None and not q.get('omit'): f2[r]={'symlink':os.readlink(a)}
                continue
            if lee(a)[:4]==b'\xcf\xfa\xed\xfe' and not r.startswith('Resources/herramientas/'): # Estas conservan la firma de sus autores.
                h=firma(a,re.sub(r'\.dylib$','',n))
                if q.get('nested'): f2[r]=anidada(h); continue
            assert not q.get('nested'),r
            b=lee(a); op={'optional':True} if q.get('optional') else {}
            if not q.get('omit'): f2[r]={'hash2':H(b),**op}
            q=regla(R1,r)
            if q is not None and not q.get('omit'): h=hashlib.sha1(b).digest(); f1[r]={'hash':h,'optional':True} if q.get('optional') else h
    anda(d); s=plistlib.dumps({'files':f1,'files2':f2,'rules':R1,'rules2':R2}); os.makedirs(d+'/_CodeSignature',exist_ok=True); open(d+'/_CodeSignature/CodeResources','wb').write(s)
    x=lee(info); return firma(principal,plistlib.loads(x)['CFBundleIdentifier'],x,s)
paquete(C,'MacOS/Ruster',C+'/Info.plist')
subprocess.run([sys.executable,'-I',A+'/packaging/verify-mac.py',R],check=True) # Una firma mal hecha no se nota hasta abrirla en un Mac.

os.symlink('/Applications',T+'/Applications'); shutil.copy(A+'/packaging/README-Mac.txt',T+'/LEEME.txt'); iso=SAL+'.iso'
subprocess.run(['genisoimage','-quiet','-D','-l','-V','Ruster','-no-pad','-R','-uid','0','-gid','0','-publisher','','-p','','-A','Ruster','-o',iso,T],check=True)
# Imagen de disco comprimida de Apple (UDIF, bloques zlib).
b=lee(iso); b+=bytes(-len(b)%2048); ns=len(b)//512; out=bytearray(); ent=b''; TR=512*512
suma=lambda x:struct.pack('>2I',2,32)+struct.pack('>I',x)+bytes(124)
for i in range(0,len(b),TR): z=zlib.compress(b[i:i+TR],9); n=len(b[i:i+TR])//512; ent+=struct.pack('>2I4Q',0x80000005,0,i//512,n,len(out),len(z)); out+=z
ent+=struct.pack('>2I4Q',0xffffffff,0,ns,0,len(out),0); c=zlib.crc32(b)
mish=b'mish'+struct.pack('>I3Q2I',1,0,ns,0,0x208,0)+bytes(24)+suma(c)+struct.pack('>I',len(ent)//40)+ent
pl=plistlib.dumps({'resource-fork':{'blkx':[{'Attributes':'0x0050','CFName':'whole disk (unknown partition : 0)','Data':mish,'ID':'0','Name':'whole disk (unknown partition : 0)'}],'plst':[{'Attributes':'0x0050','Data':bytes(1032),'ID':'0','Name':''}]}})
koly=b'koly'+struct.pack('>3I5Q2I',4,512,1,0,0,len(out),0,0,1,1)+H(b)[:16]+suma(zlib.crc32(out))+struct.pack('>2Q',len(out),len(pl))+bytes(120)+suma(zlib.crc32(struct.pack('>I',c)))+struct.pack('>IQ3I',1,ns,0,0,0); assert len(koly)==512
open(SAL,'wb').write(bytes(out)+pl+koly); os.remove(iso); shutil.rmtree(T); print('listo',SAL,os.path.getsize(SAL))
