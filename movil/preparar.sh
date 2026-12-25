#!/bin/bash
# preparar.sh [android|iphone] — baja lo necesario para crear las aplicaciones de móvil y comprueba sus huellas. Se usa desde tareas/instaladores.mjs, dentro del contenedor.
# iPhone: hace falta además Xcode_27.1.xip, que solo da Apple al entrar con una cuenta (https://developer.apple.com/download/all/?q=Xcode%2027.1).
#   XCODE=~/Descargas/Xcode_27.1.xip npm run instaladores -- iphone
# En un Mac no hace falta nada de esto: se usa su Xcode.
set -e; K=${K:-$HOME/.cache/ruster-chromium}/movil; B=$K/baja; Q=${1:-android}; mkdir -p $B; cd $B
baja(){ [ -s "$2" ] || { curl -sSfL --retry 3 -o "$2.parte" "$1"; mv "$2.parte" "$2"; }; }
if [ $Q = android ]; then
  M=https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar; G=https://dl.google.com/dl/android/maven2
  baja $M android-all.jar; baja $M.sha512 android-all.sha512; echo "$(cut -c1-128 android-all.sha512)  android-all.jar" | sha512sum -c -
  baja $G/com/android/tools/r8/9.6.3/r8-9.6.3.jar r8.jar; baja $G/com/android/tools/r8/9.6.3/r8-9.6.3.jar.sha256 r8.sha256; echo "$(cut -c1-64 r8.sha256)  r8.jar" | sha256sum -c -
  baja $G/androidx/webkit/webkit/1.14.0/webkit-1.14.0.aar webkit.aar; baja $G/androidx/annotation/annotation-jvm/1.8.1/annotation-jvm-1.8.1.jar annotation.jar
  rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
else
  rustup target add aarch64-apple-ios; [ -s "$XCODE" ] || { echo "Falta XCODE=/ruta/Xcode_27.1.xip"; exit 1; }
  I=$K/iphone; mkdir -p $I; cd $I; S=6.4.4; case $(uname -m) in
    aarch64|arm64) D=debian13-aarch64; XT=xtool-aarch64; XH=81075219339d1dc766dee6f1317bfd2713db6c2ea1642bf6e26943491a0f7616;;
    *) D=debian13; XT=xtool-x86_64; XH=1db531d39dcc96e18d7365b990f4803b896b20bbb5c2b4c9aac4da860460f26d;;
  esac
  U=https://download.swift.org/swift-$S-release/$D/swift-$S-RELEASE/swift-$S-RELEASE-$D.tar.gz
  baja https://github.com/xtool-org/xtool/releases/download/1.26.0/$XT.AppImage xtool.AppImage; echo "$XH  xtool.AppImage" | sha256sum -c -
  if [ ! -x swift/usr/bin/swift ]; then
    baja $U swift.tar.gz; baja $U.sig swift.sig; baja https://www.swift.org/keys/all-keys.asc claves.asc; mkdir -p -m700 gpg; gpg --homedir gpg -q --import claves.asc 2>/dev/null || true
    LC_ALL=C gpg --homedir gpg --verify swift.sig swift.tar.gz 2>&1 | grep "Good signature"; mkdir -p swift; tar -xzf swift.tar.gz -C swift --strip-components=1; rm swift.tar.gz
  fi
  [ -x xtool/AppRun ] || { chmod +x xtool.AppImage; ./xtool.AppImage --appimage-extract >/dev/null; rm -rf xtool; mv squashfs-root xtool; }
  # El SDK queda en ~/.swiftpm/swift-sdks
  PATH=$I/swift/usr/bin:$PATH xtool/AppRun sdk install "$XCODE"
fi
echo Listo
