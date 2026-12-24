#!/bin/bash
# windows.sh carpeta-de-electron salida.exe [7] (usa wine para poner el icono; WINEPREFIX aparte). Con 7, la edición para Windows 7.
set -e; O=$(realpath "$1"); S=$(realpath -m "$2"); cd "$(dirname "$0")"; V=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' ../app/package.json); T=$(mktemp -d)
mkdir $T/p; cp -r "$O"/. $T/p/; mv $T/p/electron.exe $T/p/ruster.exe; rm -f $T/p/version $T/p/resources/default_app.asar; find $T/p/locales -type f ! -name 'es*' ! -name 'en-US*' ! -name 'ca*' -delete; cp ../LICENCIAS.txt $T/p/
if [ "$3" = 7 ]; then ../windows7/adapta.py $T/p/resources/app; ../windows7/piezas.sh $T/p/resources/herramientas; else cp -r ../app $T/p/resources/app; ./piezas.sh windows $T/p/resources/herramientas; fi
python3 -I seguros.py $T/p/ruster.exe
printf '1 ICON "icono.ico"\n1 VERSIONINFO\nFILEVERSION %s,0\nPRODUCTVERSION %s,0\nFILEOS 0x40004\nFILETYPE 1\nBEGIN\nBLOCK "StringFileInfo"\nBEGIN\nBLOCK "040904B0"\nBEGIN\nVALUE "FileDescription","Ruster"\nVALUE "ProductName","Ruster"\nVALUE "CompanyName","Ruster"\nVALUE "FileVersion","%s"\nVALUE "ProductVersion","%s"\nVALUE "OriginalFilename","ruster.exe"\nEND\nEND\nBLOCK "VarFileInfo"\nBEGIN\nVALUE "Translation",0x409,1200\nEND\nEND\n' ${V//./,} ${V//./,} $V $V > $T/r.rc
x86_64-w64-mingw32-windres -I . $T/r.rc -O coff -o $T/r.o; x86_64-w64-mingw32-gcc -municode -O2 -s recursos.c $T/r.o -o $T/recursos.exe
WINEDEBUG=-all WINEDLLOVERRIDES="winemenubuilder.exe,mscoree,mshtml=d" wine $T/recursos.exe "Z:$T/p/ruster.exe"
makensis -V2 -DVERSION=$V "-DORIGEN=$T/p" "-DSALIDA=$S" ${3:+-DWIN7} windows.nsi; ls -la "$S"; rm -rf "$T"
