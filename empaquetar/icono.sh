#!/bin/bash
# Saca del dibujo los iconos de cada sistema.
set -e; cd "$(dirname "$0")"
python3 -c "
import gi; gi.require_version('GdkPixbuf','2.0'); from gi.repository import GdkPixbuf
GdkPixbuf.Pixbuf.new_from_file_at_scale('icono.svg',1024,1024,True).savev('icono.png','png',[],[])"
convert icono.png -strip icono.png; convert icono.png -define icon:auto-resize=256,128,64,48,32,24,16 icono.ico; convert icono.png -resize 256x256 ../app/icono.png
