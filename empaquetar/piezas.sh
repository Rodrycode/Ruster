#!/bin/bash
# piezas.sh linux|windows|mac-arm64|mac-x64 carpeta: pone lo que hace falta para bajar vídeos, para que vaya dentro del instalador.
# Vienen de $K/piezas (yt, deno y ff), bajadas de sus páginas oficiales y con la huella o la firma comprobada.
set -e; K=${K:-$HOME/.cache/ruster-chromium}/piezas; D=$2; mkdir -p "$D"
case $1 in
  linux) install -m755 $K/yt/yt-dlp_linux "$D/yt-dlp"; install -m755 $K/deno/x86_64-unknown-linux-gnu/deno "$D/deno";;
  windows) cp $K/yt/yt-dlp.exe $K/deno/x86_64-pc-windows-msvc/deno.exe "$D"; unzip -ojq $K/ff/ffmpeg-master-latest-win64-gpl-shared.zip '*/bin/*' '*/LICENSE.txt' -x '*/ffplay.exe' -d "$D"; mv "$D/LICENSE.txt" "$D/FFmpeg-LICENSE.txt";;
  mac-arm64|mac-x64) [ $1 = mac-arm64 ] && { a=arm64; t=aarch64; } || { a=amd64; t=x86_64; }; cp $K/yt/yt-dlp_macos "$D/yt-dlp"; cp $K/deno/$t-apple-darwin/deno $K/ff/m-$a/{ffmpeg,ffprobe} "$D"; chmod 755 "$D"/*;;
  *) exit 1;;
esac
sha256sum $K/yt/yt-dlp.exe | cut -c1-16 > "$D/version.txt"
