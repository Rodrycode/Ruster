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

## Crearlas

Desde la raíz del repositorio, en Linux, Mac o Windows:

```sh
npm run instaladores -- android
npm run instaladores -- iphone
```

- **Android** se crea dentro del contenedor: solo hace falta Docker.
- **iPhone en un Mac** usa el Xcode instalado y [Rust](https://rustup.rs).
- **iPhone en Linux o Windows** se crea en el contenedor y necesita `Xcode_27.1.xip`, que Apple solo da [entrando con una cuenta](https://developer.apple.com/download/all/?q=Xcode%2027.1). Se indica dónde está con la variable `XCODE`:

  ```sh
  XCODE=~/Descargas/Xcode_27.1.xip npm run instaladores -- iphone
  ```

Salen en `instaladores/`.

## Firma

- **Android**: la clave está en `~/.config/ruster-firma` y no va en Git. Tiene que ser siempre la misma: con otra, Android no deja actualizar la aplicación instalada y hay que desinstalarla antes. Pídesela en privado a quien publica Ruster y guárdala bien. Para hacer pruebas con una clave nueva, `CLAVE_NUEVA=1 CLAVE=/otra/carpeta npm run instaladores -- android`.
- **iPhone**: el `.ipa` sale sin firmar y así no se instala. Con el iPhone conectado, `xtool install archivo.ipa` lo firma con la cuenta de Apple de cada uno (primero, `xtool auth login`).

## Qué está probado

- Android: en un Android 13 de 64 bits dentro de una máquina virtual. En un móvil de verdad, sin probar.
- iPhone: compila y el paquete está bien formado. **No se ha abierto nunca en un iPhone.**
