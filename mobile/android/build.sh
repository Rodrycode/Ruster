#!/bin/bash
# build.sh [salida.apk] — crea la aplicación de Android sin Android Studio ni el SDK de Google. Con DEBUG_APK=1 se puede mirar por dentro (solo para probar). Se usa desde scripts/installers.mjs.
set -e; A=$(cd "$(dirname "$0")" && pwd); R=$(realpath "$A/../.."); K=${K:-$HOME/.cache/ruster-chromium}/movil; B=$K/baja; T=$K/obra/apk; V=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' "$R/app/package.json"); S=$(realpath -m "${1:-$R/dist/Ruster-$V-Android.apk}")
# Se suman 20000 porque la numeración bajó de 1.3.5 (10305) a 0.5.0, y Android no actualiza a un número menor. No se puede quitar.
C=${SIGNING_KEY_DIR:-$HOME/.config/ruster-firma}; N=$(echo $V | awk -F. '{print 20000+$1*10000+$2*100+$3}')
rm -rf $T; mkdir -p $T/{res,gen,clases,dex,assets,lib,web} "$(dirname "$S")"
# El escudo, solo si ha cambiado.
if [ ! -s $K/obra/lib/x86_64/libescudo.so ] || [ -n "$(find $R/shield/src $R/shield/Cargo.toml $A/*.c $A/shield.sh -newer $K/obra/lib/x86_64/libescudo.so)" ]; then $A/shield.sh $K/obra/lib; fi; cp -r $K/obra/lib/. $T/lib/
# Lo que se mete en las páginas, de los mismos archivos que usa el ordenador.
node $R/scripts/inject.mjs android $T/assets; cp $R/app/shield/filters.dat $T/assets/escudo.motor; cp $R/app/shield/resources.json $T/assets/recursos.json; cp $R/THIRD_PARTY_LICENSES.txt $T/assets/licencias.txt
unzip -oq $B/webkit.aar classes.jar -d $T/web
aapt2 compile --dir $A/res -o $T/res.zip
aapt2 link ${DEBUG_APK:+--debug-mode} -I $B/android-all.jar --manifest $A/AndroidManifest.xml --java $T/gen --min-sdk-version 26 --target-sdk-version 34 --version-code $N --version-name $V -A $T/assets -0 .motor -o $T/base.apk $T/res.zip
java -m jdk.compiler/com.sun.tools.javac.Main -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -cp $B/android-all.jar:$T/web/classes.jar:$B/annotation.jar -d $T/clases $(find $A/java $T/gen -name '*.java')
java -cp $B/r8.jar com.android.tools.r8.D8 --release --min-api 26 --lib $B/android-all.jar --lib "$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")" --output $T/dex $(find $T/clases -name '*.class') $T/web/classes.jar $B/annotation.jar
cp $T/base.apk $T/junto.apk; (cd $T/dex; zip -qj $T/junto.apk classes*.dex); (cd $T; zip -q0r $T/junto.apk lib)
python3 -I $A/align.py $T/junto.apk $T/alineado.apk
# La clave tiene que ser siempre la misma o Android no dejará actualizar. No va en el repositorio.
if [ ! -s $C/ruster.keystore ]; then
  [ -n "$NEW_SIGNING_KEY" ] || { echo "No está la clave de firma. Pídesela a quien publica Ruster: con otra, Android no deja actualizar. Para probar con una nueva: NEW_SIGNING_KEY=1"; exit 1; }
  mkdir -p -m700 $C; (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > $C/clave.txt); keytool -genkeypair -keystore $C/ruster.keystore -storetype PKCS12 -alias ruster -keyalg RSA -keysize 4096 -validity 12000 -dname "CN=Ruster" -storepass "$(cat $C/clave.txt)"; chmod 600 $C/*; fi
apksigner sign --ks $C/ruster.keystore --ks-pass file:$C/clave.txt --ks-key-alias ruster --min-sdk-version 26 --out "$S" $T/alineado.apk; rm -f "$S.idsig"
apksigner verify --min-sdk-version 26 "$S"; ls -la "$S"
