#!/bin/bash
# Vuelve a crear los cinco instaladores. Para actualizar el motor:
# cambiar la versión en preparar.sh y ejecutar «preparar.sh todo».
K=${K:-$HOME/.cache/ruster-chromium}; cd "$(dirname "$0")"; S=${1:-$PWD/../instaladores}; V=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' ../app/package.json); mkdir -p "$S"
./linux.sh $K/cl-linux "$S/Ruster-$V-Linux.deb" & ./mac.py $K/cl-darwin-arm64 "$S/Ruster-$V-Mac-Chip-Apple.dmg" & ./mac.py $K/cl-darwin-x64 "$S/Ruster-$V-Mac-Intel.dmg" &
mkdir -p $K/wine; WINEPREFIX=$K/wine xvfb-run -a ./windows.sh $K/cl-win32-x64 "$S/Ruster-$V-Windows-10-11.exe"
WINEPREFIX=$K/wine xvfb-run -a ./windows.sh $K/w7/win32-x64 "$S/Ruster-$V-Windows-7.exe" 7; wait
