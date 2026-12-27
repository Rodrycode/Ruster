#!/bin/bash
# Crea el .deb: linux.sh carpeta-de-electron salida.deb
set -e; E=$(realpath "$1"); S=$(realpath -m "$2"); cd "$(dirname "$0")/.."; V=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' app/package.json); T=$(mktemp -d); chmod 755 "$T"
mkdir -p $T/{DEBIAN,opt/ruster,usr/bin,usr/share/polkit-1/actions,usr/share/applications,usr/share/doc/ruster,usr/share/icons/hicolor/scalable/apps}
cp -a "$E"/. $T/opt/ruster/; mv $T/opt/ruster/electron $T/opt/ruster/ruster; python3 -I packaging/fuses.py $T/opt/ruster/ruster --node; rm -rf $T/opt/ruster/resources/{default_app.asar,herramientas} $T/opt/ruster/version $T/opt/ruster/ruster-version
find $T/opt/ruster/locales -type f ! -name 'es*' ! -name 'en-US*' ! -name 'ca*' -delete
cp -r app $T/opt/ruster/resources/app; node scripts/tools.mjs linux-x64 $T/opt/ruster/resources/herramientas
cat > $T/usr/bin/ruster <<'X'
#!/bin/sh
# «ruster --mcp» es el puente para que Claude maneje el navegador; lo demás abre el navegador.
D=/opt/ruster
if [ "$1" = --mcp ]; then ELECTRON_RUN_AS_NODE=1 RUSTER_COMMAND="$0" exec $D/ruster $D/resources/app/claude/mcp.js; fi
# Discord y otros dejan puesta CHROME_DESKTOP al abrir un enlace, y con ella heredada el motor se cae al arrancar.
unset ELECTRON_RUN_AS_NODE CHROME_DESKTOP
exec $D/ruster "$@"
X
cat > $T/usr/share/applications/com.yuanxrodry.ruster.desktop <<'X'
[Desktop Entry]
Type=Application
Name=Ruster
Comment=Navegador web con motor Chromium
Exec=/usr/bin/ruster %U
Icon=com.yuanxrodry.ruster
Terminal=false
Categories=Network;WebBrowser;
MimeType=text/html;application/xhtml+xml;application/pdf;application/x-bittorrent;x-scheme-handler/http;x-scheme-handler/https;x-scheme-handler/magnet;
StartupNotify=true
StartupWMClass=com.yuanxrodry.ruster
Keywords=navegador;internet;web;
Actions=normal;incognito;tor;

[Desktop Action normal]
Name=Nueva ventana
Exec=/usr/bin/ruster --nueva

[Desktop Action incognito]
Name=Nueva ventana de incógnito
Exec=/usr/bin/ruster --incognito

[Desktop Action tor]
Name=Nueva ventana con Tor
Exec=/usr/bin/ruster --tor
X
cp packaging/com.yuanxrodry.ruster.policy $T/usr/share/polkit-1/actions/ # Para preguntar quién es antes de enseñar una contraseña.
cp packaging/icon.svg $T/usr/share/icons/hicolor/scalable/apps/com.yuanxrodry.ruster.svg
cp packaging/com.yuanxrodry.ruster.WhatsApp.svg $T/usr/share/icons/hicolor/scalable/apps/; cp packaging/com.yuanxrodry.ruster.WhatsApp.desktop $T/usr/share/applications/
# Quien venga de una versión con otro identificador conserva su icono anclado y su navegador predeterminado.
for viejo in com.yuanx.Ruster com.yuanx.Ruster13; do
  for n in '' .WhatsApp; do sed '/^StartupWMClass/d; s/^Terminal=.*/&\nNoDisplay=true/' $T/usr/share/applications/com.yuanxrodry.ruster$n.desktop > $T/usr/share/applications/$viejo$n.desktop; done
done
cp THIRD_PARTY_LICENSES.txt $T/usr/share/doc/ruster/copyright
cat > $T/DEBIAN/control <<X
Package: ruster
Version: $V
Architecture: amd64
Maintainer: Ruster <ruster@localhost>
Installed-Size: $(du -sk $T/opt | cut -f1)
Depends: libgtk-3-0t64 | libgtk-3-0, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0t64 | libatspi2.0-0, libuuid1, libsecret-1-0, libgbm1, libasound2t64 | libasound2, ffmpeg
Recommends: gnome-keyring, polkitd
Section: web
Priority: optional
Description: Navegador Ruster, con motor Chromium
 Parecido a Chrome, con bloqueo de anuncios y rastreadores al estilo de Brave
 y el escudo hecho en Rust.
X
mkdir -p $T/usr/lib/systemd/user/timers.target.wants; cp packaging/ruster-lists.{service,timer} $T/usr/lib/systemd/user/; ln -s ../ruster-lists.timer $T/usr/lib/systemd/user/timers.target.wants/
chmod 755 $T/usr/bin/ruster; find $T -type d -exec chmod 755 {} +; find $T/opt/ruster/resources $T/usr/share $T/usr/lib -type f -exec chmod 644 {} +; chmod 755 $T/opt/ruster/resources/herramientas/{yt-dlp,deno}; chmod 4755 $T/opt/ruster/chrome-sandbox
dpkg-deb -Zxz -z6 --root-owner-group -b $T "$S" >/dev/null; rm -rf "$T"; ls -la "$S"
