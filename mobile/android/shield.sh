#!/bin/bash
# shield.sh carpeta: compila el escudo para cada procesador de Android, sin el NDK. Las funciones del sistema las pone el propio móvil al cargarlo.
set -e; A=$(cd "$(dirname "$0")/../.." && pwd); K=${K:-$HOME/.cache/ruster-chromium}/movil; S=$(realpath -m "$1"); T=$K/obra; mkdir -p $T/inc; J=$(dirname "$(find -L ${JAVA_HOME:-/usr/lib/jvm} -name jni.h 2>/dev/null | head -1)")
echo 'typedef struct RUSTER_FILE FILE;' > $T/inc/stdio.h
printf '#include <stddef.h>\n' > $T/vacio.c
for x in "aarch64-linux-android arm64-v8a" "armv7-linux-androideabi armeabi-v7a" "x86_64-linux-android x86_64"; do set -- $x; t=$1; O=$T/$t; mkdir -p $O "$S/$2"
  c=${t/armv7-linux-androideabi/armv7a-linux-androideabi}26; CC="clang-19 --target=$c -fPIC -O2 -ffreestanding -isystem $T/inc -I $J -I $J/linux"
  # Bibliotecas huecas: solo sirven para que el enlazador apunte sus nombres.
  for l in c m dl log; do $CC -nostdlib -shared -fuse-ld=lld -Wl,-soname,lib$l.so $T/vacio.c -o $O/lib$l.so; done
  # Sin rastreo de pila: el escudo se compila con panic=abort y no lo necesita.
  $CC -c $A/mobile/android/stack.c -o $O/pila.o; rm -f $O/libunwind.a; llvm-ar-19 rc $O/libunwind.a $O/pila.o; llvm-ar-19 rc $O/libgcc.a
  $CC -c $A/mobile/android/bridge.c -o $O/puente.o
  (cd $A/shield; CARGO_TARGET_DIR=$K/objetos CARGO_ENCODED_RUSTFLAGS="" cargo rustc --release --locked --target $t --lib --crate-type staticlib) 2>&1 | tail -2
  clang-19 --target=$c -nostdlib -shared -fuse-ld=lld -Wl,-soname,libescudo.so -Wl,-z,max-page-size=16384 -Wl,--gc-sections -Wl,-s -Wl,--exclude-libs,ALL -Wl,-u,Java_com_yuanxrodry_ruster_Escudo_llama $O/puente.o $K/objetos/$t/release/libruster_escudo.a $O/libunwind.a -L $O -lc -lm -ldl -llog -o "$S/$2/libescudo.so"
  # Todo lo que quede sin resolver tiene que darlo Android.
  llvm-nm-19 -D --undefined-only "$S/$2/libescudo.so" | awk '{print $2}' | sed 's/@.*//' | sort -u > $O/pide.txt; echo "$2: $(stat -c %s "$S/$2/libescudo.so") bytes, pide $(wc -l < $O/pide.txt) funciones"
done
