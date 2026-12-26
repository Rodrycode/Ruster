#!/bin/bash
# Saca del dibujo los iconos de cada sistema.
set -e; cd "$(dirname "$0")"
python3 -c "
import gi; gi.require_version('GdkPixbuf','2.0'); from gi.repository import GdkPixbuf
GdkPixbuf.Pixbuf.new_from_file_at_scale('icon.svg',1024,1024,True).savev('icon.png','png',[],[])"
convert icon.png -strip icon.png; convert icon.png -define icon:auto-resize=256,128,64,48,32,24,16 icon.ico; convert icon.png -resize 256x256 ../app/icons/app.png
