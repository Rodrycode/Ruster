#!/bin/bash
sw_vers; uname -m; csrutil status; cd "$(mktemp -d)"; D="$HOME/Library/Application Support/PruebaDock"; mkdir -p "$D"
cat > color.m <<'X'
#import <Cocoa/Cocoa.h>
int main(int c,char**v){@autoreleasepool{NSBitmapImageRep*b=[[NSBitmapImageRep alloc]initWithBitmapDataPlanes:NULL pixelsWide:512 pixelsHigh:512 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];[NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:b]];[(v[1][0]=='r'?[NSColor colorWithDeviceRed:1 green:0 blue:0 alpha:1]:[NSColor colorWithDeviceRed:0 green:0 blue:1 alpha:1])set];NSRectFill(NSMakeRect(0,0,512,512));[[b representationUsingType:NSBitmapImageFileTypePNG properties:@{}]writeToFile:@(v[2]) atomically:YES];}}
X
cat > plug.m <<'X'
#import <Cocoa/Cocoa.h>
@interface PruebaDock:NSObject<NSDockTilePlugIn>@end
@implementation PruebaDock
-(void)setDockTile:(NSDockTile*)t{NSString*f=[NSHomeDirectory() stringByAppendingPathComponent:@"Library/Application Support/PruebaDock/icono.png"];NSImage*i=[[NSImage alloc]initWithContentsOfFile:f];NSLog(@"PRUEBADOCK setDockTile %@ archivo=%@ imagen=%@",t,f,i);if(!t)return;NSImageView*v=[[NSImageView alloc]initWithFrame:NSMakeRect(0,0,128,128)];if(!i){i=[[NSImage alloc]initWithSize:NSMakeSize(128,128)];[i lockFocus];[[NSColor greenColor]set];NSRectFill(NSMakeRect(0,0,128,128));[i unlockFocus];}v.image=i;v.imageScaling=NSImageScaleProportionallyUpOrDown;t.contentView=v;[t display];}
@end
X
cat > cuenta.m <<'X'
#import <Cocoa/Cocoa.h>
int main(int c,char**v){@autoreleasepool{NSBitmapImageRep*b=[NSBitmapImageRep imageRepWithData:[NSData dataWithContentsOfFile:@(v[1])]];long r=0,g=0,a=0;for(NSInteger y=b.pixelsHigh*3/4;y<b.pixelsHigh;y++)for(NSInteger x=0;x<b.pixelsWide;x++){NSUInteger p[5]={0};[b getPixel:p atX:x y:y];if(p[0]>200&&p[1]<70&&p[2]<70)r++;if(p[1]>200&&p[0]<130&&p[2]<130)g++;if(p[2]>200&&p[0]<70&&p[1]<70)a++;}printf("RESULTADO %s rojo=%ld verde=%ld azul=%ld (%ldx%ld)\n",v[2],r,g,a,(long)b.pixelsWide,(long)b.pixelsHigh);}}
X
echo 'int main(){return 0;}' > app.c
clang -framework Cocoa color.m -o color; clang -framework Cocoa cuenta.m -o cuenta
./color a azul.png; ./color r "$D/icono.png"; sips -s format icns azul.png --out azul.icns >/dev/null
A=/Applications/PruebaDock.app; mkdir -p $A/Contents/{MacOS,Resources,PlugIns/P.docktileplugin/Contents/MacOS}; clang app.c -o $A/Contents/MacOS/PruebaDock; cp azul.icns $A/Contents/Resources/
P=$A/Contents/PlugIns/P.docktileplugin; clang -arch arm64 -arch x86_64 -arch arm64e -bundle -fobjc-arc -framework Cocoa plug.m -o $P/Contents/MacOS/P || clang -arch arm64 -arch x86_64 -bundle -fobjc-arc -framework Cocoa plug.m -o $P/Contents/MacOS/P
pl(){ /usr/libexec/PlistBuddy -c "Add :$2 string $3" $1 >/dev/null; }
I=$A/Contents/Info.plist; for x in "CFBundleIdentifier com.yuanxrodry.pruebadock" "CFBundleExecutable PruebaDock" "CFBundleName PruebaDock" "CFBundlePackageType APPL" "CFBundleIconFile azul" "CFBundleVersion 1"; do pl $I $x; done
I2=$P/Contents/Info.plist; for x in "CFBundleIdentifier com.yuanxrodry.pruebadock.dock" "CFBundleExecutable P" "CFBundleName P" "CFBundlePackageType BNDL" "NSPrincipalClass PruebaDock" "CFBundleVersion 1"; do pl $I2 $x; done
mira(){ codesign --force --sign - $P 2>&1; codesign --force --sign - $A 2>&1; /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f $A
 defaults write com.apple.dock persistent-apps -array "<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>$A</string><key>_CFURLStringType</key><integer>0</integer></dict></dict></dict>"; defaults write com.apple.dock tilesize -int 96; killall Dock; sleep 14; screencapture -x $1.png; ./cuenta $1.png $1; }
mira sin-complemento
pl $I NSDockTilePlugIn P.docktileplugin
mira con-complemento
log show --last 1m --predicate 'eventMessage CONTAINS "PRUEBADOCK" OR eventMessage CONTAINS[c] "docktileplugin" OR (process CONTAINS "dock.external" ) OR eventMessage CONTAINS "pruebadock"' --style compact 2>/dev/null | cut -c1-330 | tail -50
ps aux | grep -i "dock" | grep -v grep | cut -c1-200
sips -Z 900 con-complemento.png --out c.jpg -s format jpeg -s formatOptions 45 >/dev/null; echo "FOTO:$(base64 -i c.jpg | tr -d '\n')"
