# Comprueba la firma de un Mach-O: cada página contra su huella y la huella contra la firma del autor (CMS).
"""APPLE_ROOT=raiz-de-apple.pem check-signature.py ID archivo...: falla si alguno no lo firmó ese desarrollador."""
import struct,sys,hashlib,subprocess,os,tempfile
QUIEN=sys.argv[1]
for f in sys.argv[2:]:
    b=open(f,'rb').read(); n=struct.unpack('<I',b[16:20])[0]; o=32
    for _ in range(n):
        c,s=struct.unpack('<2I',b[o:o+8])
        if c==0x1d: i,t=struct.unpack('<2I',b[o+8:o+16])
        o+=s
    sb=b[i:i+t]; k=struct.unpack('>I',sb[8:12])[0]; ix=dict(struct.unpack('>2I',sb[12+8*j:20+8*j]) for j in range(k)); buenos=0; cds={}
    for q in ix:
        if q==0 or 0x1000<=q<0x1010:
            z=ix[q]; h=struct.unpack('>9I',sb[z:z+36]); cd=sb[z:z+h[1]]; hs,ht,_,pg=cd[36:40]; assert ht==2; lim=h[8]; P=1<<pg
            assert all(cd[h[4]+hs*j:h[4]+hs*j+hs]==hashlib.sha256(b[j*P:min((j+1)*P,lim)]).digest() for j in range(h[7])); cds[q]=cd; assert h[7]*P>=lim>=i-16
    z=ix[0x10000]; cms=sb[z+8:z+struct.unpack('>I',sb[z+4:z+8])[0]]; d=tempfile.mkdtemp(); open(d+'/c','wb').write(cms); open(d+'/d','wb').write(cds[0])
    r=subprocess.run(['openssl','cms','-verify','-inform','DER','-in',d+'/c','-content',d+'/d','-binary','-CAfile',os.environ['APPLE_ROOT'],'-purpose','any','-ignore_critical','-out','/dev/null','-signer',d+'/s'],capture_output=True,text=True)
    s=subprocess.run(['openssl','x509','-in',d+'/s','-noout','-subject'],capture_output=True,text=True).stdout if r.returncode==0 else ''
    if 'OU='+QUIEN not in s.replace(' ',''): sys.exit('FIRMA MALA: '+f+' '+r.stderr[:300])
    print('firma correcta:',f)
