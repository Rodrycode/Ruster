#!/bin/bash
# Monta Ruster.app con packaging/mac.py y mira qué icono enseña el Dock con Ruster cerrado.
A="$PWD"; F=datos.json; sw_vers; T=$(mktemp -d); export PATH="$T:$PATH"; which convert || brew install imagemagick
printf '#!/bin/bash\nfor d; do :; done\nrm -rf /Applications/Ruster.app; cp -R "$d/Ruster.app" /Applications/\nexit 1\n' > $T/genisoimage; chmod +x $T/genisoimage
python3 - <<'P'
import re
t=open('packaging/mac.py').read()
t=re.sub(r"subprocess\.run\(\[LL\+'clang'.*?check=True\)\n","",t,flags=re.S)
t=re.sub(r"subprocess\.run\(\[LL\+'ld64\.lld'.*?os\.remove\(T\+'/dock\.o'\)","shutil.copy(A+'/tests/smoke/RusterDock',PD+'/MacOS/RusterDock')",t,flags=re.S)
open('packaging/mac.py','w').write(t)
P
E1=$(node -e "import('./scripts/common.mjs').then(m=>console.log(m.programaMotor()))"); python3 -I packaging/mac.py "${E1%/Electron.app/*}" $T/x.dmg 2>&1 | tail -4
ls /Applications/Ruster.app/Contents/PlugIns; codesign --verify --deep --strict /Applications/Ruster.app && echo "RESULTADO firma bien"
D="$HOME/Library/Application Support/Ruster"; mkdir -p "$D"; cd $T
cat > color.m <<'X'
#import <Cocoa/Cocoa.h>
int main(int c,char**v){@autoreleasepool{NSBitmapImageRep*b=[[NSBitmapImageRep alloc]initWithBitmapDataPlanes:NULL pixelsWide:256 pixelsHigh:256 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];[NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:b]];[[NSColor colorWithDeviceRed:1 green:0 blue:0 alpha:1]set];NSRectFill(NSMakeRect(0,0,256,256));[[b representationUsingType:NSBitmapImageFileTypePNG properties:@{}]writeToFile:@(v[1]) atomically:YES];}}
X
cat > cuenta.m <<'X'
#import <Cocoa/Cocoa.h>
int main(int c,char**v){@autoreleasepool{NSBitmapImageRep*b=[NSBitmapImageRep imageRepWithData:[NSData dataWithContentsOfFile:@(v[1])]];long r=0;for(NSInteger y=b.pixelsHigh*3/4;y<b.pixelsHigh;y++)for(NSInteger x=0;x<b.pixelsWide;x++){NSUInteger p[5]={0};[b getPixel:p atX:x y:y];if(p[0]>200&&p[1]<70&&p[2]<70)r++;}printf("RESULTADO %s rojo=%ld\n",v[2],r);}}
X
clang -framework Cocoa color.m -o color; clang -framework Cocoa cuenta.m -o cuenta; ./color "$D/icono-mio.png"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f /Applications/Ruster.app
defaults write com.apple.dock persistent-apps -array "<dict><key>tile-type</key><string>file-tile</string><key>tile-data</key><dict><key>bundle-identifier</key><string>com.yuanxrodry.ruster</string><key>file-label</key><string>Ruster</string><key>file-type</key><integer>41</integer><key>file-data</key><dict><key>_CFURLString</key><string>file:///Applications/Ruster.app/</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>"; defaults write com.apple.dock tilesize -int 96; killall Dock; sleep 8
foto(){ screencapture -x $1.png; ./cuenta $1.png $1; }
abre(){ open /Applications/Ruster.app; sleep 14; foto $1-abierto; ls "$D" | grep icono; osascript -e 'tell application id "com.yuanxrodry.ruster" to quit' || true; sleep 3; pkill -x Ruster; sleep 5; pgrep -x Ruster && echo "sigue abierto"; foto $1-cerrado; }
pon(){ python3 -c "import json,sys,os;f=sys.argv[1];d=json.load(open(f)) if os.path.exists(f) else {};d['icono']=sys.argv[2];json.dump(d,open(f,'w'))" "$D/$F" "$1"; }
foto de-serie; pon mio; abre propio; killall Dock; sleep 8; foto propio-tras-reiniciar-dock; pon 2; abre otra-vez-de-serie
