#!/bin/bash
# build.sh [salida.ipa] — crea la aplicación de iPhone desde Linux con xtool, o desde un Mac. Sin firmar: la firma cada uno con su cuenta de Apple al instalarla.
# Antes: Swift, xtool y su SDK de iPhone (README.md de esta carpeta). HERRAMIENTAS dice dónde están si no van en el PATH.
set -e; A=$(cd "$(dirname "$0")" && pwd); R=$(cd "$A/../.." && pwd); C=${K:-$HOME/.cache/ruster-chromium}; M=$C/movil; T=$M/obra/iphone; H=${HERRAMIENTAS:-$M/iphone}
V=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' "$R/app/package.json"); S=${1:-$R/dist/Ruster-$V-iPhone-sin-firmar.ipa}; case $S in /*) ;; *) S=$PWD/$S;; esac
export PATH=$H/swift/usr/bin:$PATH; X=${XTOOL:-$([ -x $H/xtool/AppRun ] && echo $H/xtool/AppRun || command -v xtool)}
rm -rf $T/{Sources,recursos,Escudo.xcframework,xtool}; mkdir -p $T/recursos $T/Escudo.xcframework/ios-arm64/Headers/Escudo "$(dirname "$S")"
cp -r $A/{Sources,Package.swift,xtool.yml} $T/; sed "s/VERSION/$V/" $A/Info.plist > $T/Info.plist
# El escudo, para el procesador del iPhone.
(cd $R/shield; IPHONEOS_DEPLOYMENT_TARGET=16.0 CARGO_TARGET_DIR=$M/objetos cargo rustc --release --locked --target aarch64-apple-ios --lib --crate-type staticlib 2>&1 | tail -1)
cp $M/objetos/aarch64-apple-ios/release/libruster_escudo.a $T/Escudo.xcframework/ios-arm64/libescudo.a; cp $A/shield/{escudo.h,module.modulemap} $T/Escudo.xcframework/ios-arm64/Headers/; rmdir $T/Escudo.xcframework/ios-arm64/Headers/Escudo; cp $A/shield/marco.plist $T/Escudo.xcframework/Info.plist
# Las reglas de bloqueo, de las mismas listas que el ordenador.
(cd $A/rules; CARGO_TARGET_DIR=$M/objetos-reglas cargo build --release --locked 2>&1 | tail -1); $M/objetos-reglas/release/reglas ${LISTAS:-$C/listas-iphone} $T/recursos/reglas.json
node $R/scripts/inject.mjs iphone $T/recursos; cp $R/app/shield/filters.dat $T/recursos/escudo.motor; cp $R/app/shield/resources.json $T/recursos/recursos.json; cp $R/THIRD_PARTY_LICENSES.txt $T/recursos/licencias.txt; cp $A/Icon.png $T/recursos/
cd $T; $X dev build -c release --ipa; mv xtool/*.ipa "$S"; ls -la "$S"
