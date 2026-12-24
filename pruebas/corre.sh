#!/bin/bash
# corre.sh nombre pantalla guion.js — Playwright sobre Ruster en una pantalla invisible, con carpetas y llavero propios.
# Con ELECTRON=… y APP=… se prueba otro motor: el de Windows 7 necesita la copia de app/ que hace windows7/adapta.py.
A=$(cd "$(dirname "$0")" && pwd); K=${K:-$HOME/.cache/ruster-chromium}; R=$K/pruebas/r-$1; mkdir -p -m700 $R/{run,datos,conf,cache}
export HOME=$R XDG_DATA_HOME=$R/datos XDG_CONFIG_HOME=$R/conf XDG_CACHE_HOME=$R/cache XDG_RUNTIME_DIR=$R/run DISPLAY=:$2 NOMBRE=$1 DATOS=$R/perfil-$$ XDG_SESSION_TYPE=x11 XDG_CURRENT_DESKTOP=GNOME ELECTRON=${ELECTRON:-$K/cl-linux/electron} NODO=$K/cl-linux/electron APP=${APP:-$A/../app} NODE_PATH=$K/pruebas/node_modules; unset WAYLAND_DISPLAY DBUS_SESSION_BUS_ADDRESS; APP=$(realpath $APP); mkdir -p $DATOS
Xvfb :$2 -screen 0 1400x960x24 -extension GLX >/dev/null 2>&1 & X=$!; sleep .6
GUION=$A/$3 dbus-run-session bash -c 'echo -n x | gnome-keyring-daemon --unlock --components=secrets >/dev/null 2>&1; ELECTRON_RUN_AS_NODE=1 timeout '${TOPE:-70}' nice -n 5 $NODO $GUION' 2>&1 | grep --line-buffered -v "ERROR:\|WARNING:\|^dbus-daemon\|^SpiRegistry" ; kill $X
