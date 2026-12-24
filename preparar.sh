#!/bin/bash
# preparar.sh — baja lo que no va en el repositorio (motor, yt-dlp, FFmpeg, Deno y Playwright) y comprueba cada huella o firma.
# Por defecto solo lo de Linux, para desarrollar. «preparar.sh todo» añade Windows y Mac, para crear todos los instaladores.
set -e; A=$(cd "$(dirname "$0")" && pwd); export K=${K:-$HOME/.cache/ruster-chromium}; P=$K/piezas; E=45.5.0+wvcus; DENO=2.9.10; PW=1.66.1
mkdir -p $P/{yt,deno,ff,motor} $K/pruebas; baja() { [ -s "$2" ] || { echo "bajando $(basename "$2")"; curl -sSfL --retry 3 "$1" -o "$2.parte"; mv "$2.parte" "$2"; }; }
H="linux-x64"; D="x86_64-unknown-linux-gnu"; Y="yt-dlp_linux"; [ "$1" = todo ] && { H="$H win32-x64 darwin-arm64 darwin-x64"; D="$D x86_64-pc-windows-msvc aarch64-apple-darwin x86_64-apple-darwin"; Y="$Y yt-dlp.exe yt-dlp_macos"; }
G=https://github.com/castlabs/electron-releases/releases/download/v${E/+/%2B}; baja $G/SHASUMS256.txt $P/motor/SHASUMS256-$E.txt
for h in $H; do z=electron-v$E-$h.zip; baja $G/${z/+/%2B} $P/motor/$z; (cd $P/motor; grep -F "$z" SHASUMS256-$E.txt | sed 's/ \*/  /' | sha256sum -c -); d=$K/cl-${h/linux-x64/linux}; [ "$(cat $d/version 2>/dev/null | tr -d v)" = $E ] || { mkdir -p $d; unzip -oq $P/motor/$z -d $d; }; done
G=https://github.com/yt-dlp/yt-dlp/releases/latest/download; [ -n "$(find $P/yt/SHA2-256SUMS -mtime -7 2>/dev/null)" ] || rm -f $P/yt/*; baja $G/SHA2-256SUMS $P/yt/SHA2-256SUMS
for f in $Y; do baja $G/$f $P/yt/$f; (cd $P/yt; grep " $f\$" SHA2-256SUMS | sha256sum -c -); done
for t in $D; do f=deno-$t.zip; for x in $f $f.sha256sum; do baja https://github.com/denoland/deno/releases/download/v$DENO/$x $P/deno/$x; done; h=$(grep -oiE '[0-9a-f]{64}' $P/deno/$f.sha256sum | tr A-F a-f); echo "$h  $P/deno/$f" | sha256sum -c -; unzip -oq $P/deno/$f -d $P/deno/$t; done
if [ "$1" = todo ]; then
  G=https://github.com/yt-dlp/FFmpeg-Builds/releases/latest/download; f=ffmpeg-master-latest-win64-gpl-shared.zip; baja $G/checksums.sha256 $P/ff/checksums.sha256; baja $G/$f $P/ff/$f; (cd $P/ff; grep " $f\$" checksums.sha256 | sha256sum -c -)
  # El FFmpeg de Mac no publica huellas: se comprueba la firma de Apple de su autor, Martin Riedl.
  baja https://www.apple.com/appleca/AppleIncRootCertificate.cer $P/apple.cer; openssl x509 -inform DER -in $P/apple.cer -out $P/apple.pem
  [ "$(openssl x509 -in $P/apple.pem -noout -fingerprint -sha256 | cut -d= -f2)" = B0:B1:73:0E:CB:C7:FF:45:05:14:2C:49:F1:29:5E:6E:DA:6B:CA:ED:7E:2C:68:C5:BE:91:B5:A1:10:01:F0:24 ]
  for a in arm64 amd64; do for b in ffmpeg ffprobe; do baja https://ffmpeg.martin-riedl.de/redirect/latest/macos/$a/release/$b.zip $P/ff/$b-$a.zip; unzip -oq $P/ff/$b-$a.zip -d $P/ff/m-$a; done; done
  RAIZ=$P/apple.pem python3 -I $A/empaquetar/firma-mac.py KU3N25YGLU $P/ff/m-*/ff*
fi
if [ "$1" = todo ]; then # Windows 7: su último motor oficial, Python, QuickJS, la biblioteca C de Microsoft y un FFmpeg compilado aquí.
  W=$K/w7; mkdir -p $W/{win32-x64,py,ucrt,z,zz}; z=electron-v22.3.27+wvcus-win32-x64.zip; igual() { echo "$1  $2" | sha256sum -c -; }
  baja https://github.com/castlabs/electron-releases/releases/download/v22.3.27%2Bwvcus/${z/+/%2B} $W/$z; igual 9595906a2fe3b4ecc137dba8e2311294193d851eebb536f12d49cef7b6e6e910 $W/$z; unzip -oq $W/$z -d $W/win32-x64
  baja https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip $W/py.zip; igual 009d6bf7e3b2ddca3d784fa09f90fe54336d5b60f0e0f305c37f400bf83cfd3b $W/py.zip; unzip -oq $W/py.zip -d $W/py
  baja https://github.com/quickjs-ng/quickjs/releases/download/v0.19.0/qjs-windows-x86_64.exe $W/qjs.exe; igual b1315b129faab4fd7fa466946289f33446917476e86cbb5ad523124318e6628c $W/qjs.exe
  baja https://www.nuget.org/api/v2/package/Microsoft.NETCore.App.Runtime.win-x64/6.0.36 $W/net.zip; igual 2e68c0f4f4022b92469b32a7626090f9c57ffc5a7858008fa44df33d0d9cae97 $W/net.zip; unzip -ojq $W/net.zip '*/native/api-ms-win-crt-*' '*/native/ucrtbase.dll' -d $W/ucrt
  baja https://files.pythonhosted.org/packages/6d/39/5eec3296860b94ac20bb8ed807725b88f6adfab3f343df592afd975f5f86/certifi-2026.11.20-py3-none-any.whl $W/certifi.whl; igual 7422df25243767b9877031a2248cb14d09ddac9beee846f4cef3d5c9191d488f $W/certifi.whl; rm -f $W/yt-dlp; baja https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp $W/yt-dlp; igual "$(grep ' yt-dlp$' $P/yt/SHA2-256SUMS | cut -d' ' -f1)" $W/yt-dlp
  baja https://deb.debian.org/debian/pool/main/l/lame/lame_3.100.orig.tar.gz $W/lame.tar.gz; igual ddfe36cab873794038ae2c1210557ad34857a4b6bdc515785d1da9e175b1da1e $W/lame.tar.gz; baja https://ffmpeg.org/releases/ffmpeg-9.1.tar.xz $W/ffmpeg-9.1.tar.xz; igual 1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433 $W/ffmpeg-9.1.tar.xz
  (cd $W/z; [ -d usr ] || { apt-get download libz-mingw-w64-dev; dpkg-deb -x libz-mingw-w64-dev*.deb .; }; cp usr/x86_64-w64-mingw32/include/z*.h usr/x86_64-w64-mingw32/lib/libz.a ../zz/)
  [ -s $W/ffmpeg.exe ] || "$A/windows7/ffmpeg.sh" $W
fi
"$A/empaquetar/piezas.sh" linux $K/cl-linux/resources/herramientas
baja https://registry.npmjs.org/playwright-core/-/playwright-core-$PW.tgz $K/pruebas/pw-$PW.tgz; echo "94fe5e7c097e8185a29c0c58e7bc3d366af1f38286e714f1c0d90ca7ec328041555c72cb8d222856a46a5b40e02652dc4ddaf8a8e2a3ca2c8c6f7b4b1f124102  $K/pruebas/pw-$PW.tgz" | sha512sum -c -; mkdir -p $K/pruebas/node_modules/playwright-core; tar -xzf $K/pruebas/pw-$PW.tgz -C $K/pruebas/node_modules/playwright-core --strip-components=1
echo "Listo. Para abrir Ruster: ./arrancar.sh"
