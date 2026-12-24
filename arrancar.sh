#!/bin/bash
# Abre Ruster desde el código, con un perfil de desarrollo aparte: no toca el Ruster instalado ni sus datos.
cd "$(dirname "$0")"; K=${K:-$HOME/.cache/ruster-chromium}; [ -x $K/cl-linux/electron ] || { echo "Falta el motor: ejecuta antes ./preparar.sh"; exit 1; }
python3 -I montar.py; unset ELECTRON_RUN_AS_NODE; exec $K/cl-linux/electron app --user-data-dir="$K/perfil-desarrollo" "$@"
