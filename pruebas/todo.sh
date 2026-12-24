#!/bin/bash
# todo.sh [light|dark] [pantalla] — todos los grupos, de cuatro en cuatro. Resultados en $K/pruebas; capturas en pruebas/fotos.
cd "$(dirname "$0")"; T=${1:-light}; K=${K:-$HOME/.cache/ruster-chromium}; S=$K/pruebas; mkdir -p $S; rm -rf $S/r-{rastro,rastro2,modos}-$T/{.uno,.dos,.oculta}; n=${2:-151}
for g in ventanas paneles paginas atajos privado modos rastro rastro2 lista medios avanzada avanzada2 avanzada3 pdf cierre identidad avance descargas torrents rota rota2 novedades; do while [ $(jobs -rp | wc -l) -ge 4 ]; do sleep .3; done; TOPE=${TOPE:-200} TEMA=$T ./corre.sh $g-$T $n $g.js > $S/$g-$T.txt 2>&1 & n=$((n+1)); done; wait; grep -hE "^(OK|MAL) " $S/*-$T.txt
