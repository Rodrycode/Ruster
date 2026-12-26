#!/bin/bash
# Trabaja con el mismo usuario que tiene el repositorio, para que en Linux lo creado no quede a nombre de root.
set -e
u=$(stat -c %u /ruster); g=$(stat -c %g /ruster)
if [ "$u" = 0 ]; then u=1000; g=1000; fi
# Electron y dbus necesitan que el usuario exista.
getent passwd "$u" >/dev/null || echo "ruster:x:$u:$g::/home/node:/bin/bash" >> /etc/passwd
for d in /cache /ruster/node_modules /ruster/inject/torrent/node_modules /home/node; do
  mkdir -p "$d"; [ "$(stat -c %u "$d")" = "$u" ] || chown -R "$u:$g" "$d"
done
mkdir -p -m1777 /tmp/.X11-unix
exec setpriv --reuid="$u" --regid="$g" --clear-groups "$@"
