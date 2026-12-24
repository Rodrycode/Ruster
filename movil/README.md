# Ruster para móviles

Dos aplicaciones pequeñas que usan el motor de cada sistema (en iPhone, Apple casi no deja otra cosa) con la interfaz de Ruster y su escudo: el mismo código en Rust (`escudo/`) y los mismos guiones (`fuente/`) que en el ordenador.

| | Android | iPhone |
|---|---|---|
| Lenguaje | Java | Swift |
| Motor | WebView del sistema (Chromium) | WebKit |
| Mínimo | Android 8 | iOS 16 |
| Escudo | Mira cada petición, como en el ordenador | Reglas preparadas de antemano (`iphone/reglas`), y lo visual igual que en el ordenador |
| Listas del escudo | Se actualizan solas una vez al día | Se renuevan con cada versión |
| Incógnito | En un proceso aparte que se borra al cerrar | Solo en memoria |

Los dos llevan pestañas, favoritos, historial con «borrar todo», incógnito sin ninguna sugerencia, descargas, buscar en la página y versión de ordenador. **No llevan** todavía: bajar vídeos y música de YouTube, ni Tor. Tampoco torrents (los enlaces magnet se ofrecen a otra aplicación) ni el aviso de web rota. A Spotify y Netflix se les quitan los anuncios con `fuente/medios.js`, igual que en el ordenador, sin probar con una cuenta.

## Crearlas desde Debian

```sh
sudo apt install aapt apksigner default-jre-headless clang-19 lld-19 llvm-19 zip unzip
movil/preparar.sh android && movil/android/crear.sh
XCODE=~/Descargas/Xcode_27.1.xip movil/preparar.sh iphone && movil/iphone/crear.sh
```

Salen en `instaladores/`. `PRUEBA=1 movil/android/crear.sh salida.apk` hace una que se puede inspeccionar desde `chrome://inspect`: no es para repartir.

## Firma

- **Android**: la clave está en `~/.config/ruster-firma` (la crea `crear.sh` la primera vez) y no va en Git. Hay que guardarla bien: sin ella, Android no deja actualizar la aplicación instalada, hay que desinstalarla antes. Para que otra persona cree versiones compatibles, hay que pasarle esa carpeta en privado.
- **iPhone**: el `.ipa` sale sin firmar y así no se instala. Con el iPhone conectado, `xtool install archivo.ipa` lo firma con la cuenta de Apple de cada uno (primero, `xtool auth login`).

## Qué está probado

- Android: en un Android 13 de 64 bits dentro de una máquina virtual. En un móvil de verdad, sin probar.
- iPhone: compila y el paquete está bien formado. **No se ha abierto nunca en un iPhone.**
