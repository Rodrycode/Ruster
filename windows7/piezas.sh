#!/bin/bash
# piezas.sh carpeta: las herramientas para bajar vídeos en Windows 7. Salen de $K/w7, donde las deja tareas/windows7.mjs.
# Python 3.11 y no el yt-dlp.exe normal, porque ese pide Windows 10; QuickJS en lugar de Deno, por lo mismo.
set -e; A=$(cd "$(dirname "$0")" && pwd); W=${K:-$HOME/.cache/ruster-chromium}/w7; D=$2; [ -n "$D" ] || D=$1; mkdir -p "$D/python"
cp $W/ffmpeg.exe $W/ffprobe.exe $W/yt-dlp "$D/"; cp $W/qjs.exe "$D/qjs.exe"; cp $W/py/* "$D/python/"; rm -f "$D/python/"{_msi.pyd,winsound.pyd,pythonw.exe}
x86_64-w64-mingw32-gcc -Os -s -shared -nostdlib -fno-builtin -Wl,-e,DllMain -o "$D/python/api-ms-win-core-path-l1-1-0.dll" $A/pathcch.c $A/pathcch.def -lkernel32
cp $W/ucrt/* "$D/"; cp $W/ucrt/* "$D/python/"
unzip -oq $W/certifi.whl 'certifi/*' -d "$D/python/"; printf 'python311.zip\n.\n' > "$D/python/python311._pth"
node -p "require('$A/../versiones.json').ytdlp.version" | tr -d '\n' > "$D/version.txt"
