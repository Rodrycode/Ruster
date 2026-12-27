#!/bin/bash
# windows.sh carpeta-de-electron salida.exe [7]. Con 7, la edición para Windows 7. Se usa desde scripts/installers.mjs.
set -e
O=$(realpath "$1"); S=$(realpath -m "$2"); cd "$(dirname "$0")"
V=$(node -p "require('../app/package.json').version"); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/p"; cp -r "$O"/. "$T/p/"; mv "$T/p/electron.exe" "$T/p/ruster.exe"
rm -rf "$T/p/version" "$T/p/ruster-version" "$T/p/resources/default_app.asar" "$T/p/resources/herramientas"
find "$T/p/locales" -type f ! -name 'es*' ! -name 'en-US*' ! -name 'en-GB*' ! -name 'ca*' -delete; cp ../THIRD_PARTY_LICENSES.txt "$T/p/"
if [ "$3" = 7 ]; then
  python3 -I ../windows7/adapt.py "$T/p/resources/app"; ../windows7/tools.sh "$T/p/resources/herramientas"
else
  cp -r ../app "$T/p/resources/app"; node ../scripts/tools.mjs win32-x64 "$T/p/resources/herramientas"
fi
python3 -I fuses.py "$T/p/ruster.exe"
node windows-resources.mjs "$T/p/ruster.exe"
makensis -V2 -DVERSION="$V" "-DORIGEN=$T/p" "-DSALIDA=$S" ${3:+-DWIN7} windows.nsi
