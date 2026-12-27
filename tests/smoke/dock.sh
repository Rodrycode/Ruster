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
cat > app.m <<'X'
#import <Cocoa/Cocoa.h>
int main(){@autoreleasepool{NSApplication*a=[NSApplication sharedApplication];[a setActivationPolicy:NSApplicationActivationPolicyRegular];dispatch_after(dispatch_time(DISPATCH_TIME_NOW,6*NSEC_PER_SEC),dispatch_get_main_queue(),^{[a terminate:nil];});[a run];}}
X
clang -framework Cocoa color.m -o color; clang -framework Cocoa cuenta.m -o cuenta; clang -framework Cocoa app.m -o app
./color a azul.png; ./color r "$D/icono.png"; sips -s format icns azul.png --out azul.icns >/dev/null
pl(){ /usr/libexec/PlistBuddy -c "Add :$2 string $3" $1 >/dev/null; }
crea(){ A=/Applications/$1.app; P=$A/Contents/PlugIns/P$1.$2; mkdir -p $A/Contents/{MacOS,Resources} $P/Contents/MacOS; cp app $A/Contents/MacOS/$1; cp azul.icns $A/Contents/Resources/
 sed "s/PruebaDock:/C$1:/; s/@implementation PruebaDock/@implementation C$1/" plug.m > p$1.m; clang $3 -bundle -fobjc-arc -framework Cocoa p$1.m -o $P/Contents/MacOS/P$1 || return
 I=$A/Contents/Info.plist; for x in "CFBundleIdentifier com.yuanxrodry.$1" "CFBundleExecutable $1" "CFBundleName $1" "CFBundlePackageType APPL" "CFBundleIconFile azul" "CFBundleVersion 1" "CFBundleShortVersionString 1.0" "CFBundleInfoDictionaryVersion 6.0" "LSMinimumSystemVersion 12.0" "NSPrincipalClass NSApplication" "NSDockTilePlugIn P$1.$2"; do pl $I "${x%% *}" "${x#* }"; done
 I2=$P/Contents/Info.plist; for x in "CFBundleIdentifier com.yuanxrodry.$1.dock" "CFBundleExecutable P$1" "CFBundleName P$1" "CFBundlePackageType BNDL" "NSPrincipalClass C$1" "CFBundleVersion 1" "CFBundleShortVersionString 1.0" "CFBundleInfoDictionaryVersion 6.0" "LSMinimumSystemVersion 12.0"; do pl $I2 "${x%% *}" "${x#* }"; done
 codesign --force --sign - $P 2>&1; codesign --force --sign - $A 2>&1; codesign --verify --deep --strict $A && echo "firma bien $1"; /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f $A; }
crea uno docktileplugin "-arch arm64 -arch x86_64"; crea dos plugin "-arch arm64e -arch arm64 -arch x86_64"
ficha(){ echo "<dict><key>tile-type</key><string>file-tile</string><key>tile-data</key><dict><key>bundle-identifier</key><string>$2</string><key>file-label</key><string>$3</string><key>file-type</key><integer>41</integer><key>file-data</key><dict><key>_CFURLString</key><string>file://$1/</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>"; }
defaults write com.apple.dock persistent-apps -array "$(ficha /Applications/uno.app com.yuanxrodry.uno uno)" "$(ficha /Applications/dos.app com.yuanxrodry.dos dos)" "$(ficha /System/Applications/Calendar.app com.apple.iCal Calendar)"; defaults write com.apple.dock tilesize -int 96; killall Dock; sleep 12
foto(){ screencapture -x $1.png; ./cuenta $1.png $1; ps ax | grep -i "dock.*extra" | grep -v grep; }
foto recien-anclada; open /Applications/uno.app; open /Applications/dos.app; sleep 4; foto abierta; sleep 8; foto cerrada; killall Dock; sleep 12; foto tras-reiniciar-dock
ls /System/Library/CoreServices/Dock.app/Contents/XPCServices; plutil -extract NSDockTilePlugIn raw /System/Applications/Calendar.app/Contents/Info.plist; ls /System/Applications/Calendar.app/Contents/PlugIns
log show --last 90s --predicate 'eventMessage CONTAINS "PRUEBADOCK" OR (process CONTAINS "dock.external") OR (eventMessage CONTAINS[c] "Puno") OR (eventMessage CONTAINS[c] "Pdos") OR (process == "Dock" AND (eventMessage CONTAINS[c] "plug" OR eventMessage CONTAINS[c] "extra"))' --style compact 2>/dev/null | cut -c1-360 | tail -60
sips -Z 900 cerrada.png --out c.jpg -s format jpeg -s formatOptions 45 >/dev/null; echo "FOTO:$(base64 -i c.jpg | tr -d '\n')"
