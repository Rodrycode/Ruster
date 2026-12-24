# Ruster

Navegador web con motor Chromium, parecido a Chrome, con un escudo contra anuncios y rastreadores al estilo de Brave. Un solo código para Linux, Windows 10/11, Windows 7 y Mac, y dos aplicaciones para Android y iPhone que comparten el escudo.

## Empezar (Debian o Ubuntu)

```sh
sudo apt install curl unzip openssl ffmpeg python3 git
./preparar.sh      # baja el motor y las herramientas, y comprueba sus huellas (una vez)
./arrancar.sh      # abre Ruster desde el código, con un perfil de desarrollo aparte
```

Lo que se baja queda en `~/.cache/ruster-chromium`; se puede cambiar con la variable `K`.

## Qué hay en cada sitio

| Carpeta | Qué es |
|---|---|
| `app/` | El navegador. `main.js` arranca, `ventana.js` lleva ventanas y pestañas, `panel.js` los menús y avisos, `paginas/` el inicio, los ajustes y el historial |
| `app/escudo.js`, `app/listas.js` | El escudo y la actualización de sus listas |
| `app/descargas.js`, `app/descargas-filas.*` | Las descargas: archivos, vídeos, listas de enlaces y torrents, en una sola lista |
| `app/bajar.js`, `app/avanzada.js` | Bajar vídeos y música |
| `app/torrent.js`, `app/torrent-motor.js` | Torrents, en un proceso aparte. `app/webtorrent.js` **se genera** en `fuente/torrent` |
| `app/rota.js`, `app/banda.*` | El aviso de «puede que el escudo haya estropeado esta web» |
| `app/tor.js`, `app/proxy.js` | Ventanas con Tor y proxy |
| `fuente/` | Lo que se mete en cada página. **`app/preload.js` se genera** con `python3 -I montar.py`: no se edita a mano |
| `escudo/` | El motor del escudo, en Rust, compilado a WebAssembly |
| `empaquetar/` | Los instaladores |
| `windows7/` | Lo que cambia en la edición de Windows 7: `compat.js` pone en el motor antiguo lo que le falta y `adapta.py` lo aplica a una copia de `app/` |
| `movil/` | Las aplicaciones de Android y iPhone, con su propio `README.md` |
| `pruebas/` | Pruebas automáticas con Playwright |

## Abrirlo de varias maneras

`ruster`, `ruster --incognito`, `ruster --tor`, y también con el botón derecho sobre el icono.

## Cómo se decide que una web está rota

Si parece rota, se abre a escondidas en una sesión limpia, sin cookies, una vez sin el escudo y otra con él. Solo si sin él va bien y con él falla sale el aviso. No se hace con Tor, en bancos y sitios oficiales, ni con direcciones que lleven claves. Las pruebas están en `pruebas/rota.js`, y `pruebas/calle.js` lo repite con webs de verdad.

## Spotify y Netflix

`fuente/medios.js` quita sus anuncios y deja las promociones de sus propias series. Se apaga en Ajustes (en el móvil, no hay interruptor). Está probado con páginas que imitan sus datos, **no con una cuenta de verdad**, y puede dejar de funcionar si cambian algo. Las condiciones de Spotify prohíben quitar anuncios y puede cerrar la cuenta.

## Compilar el escudo

Solo si cambias algo de `escudo/`:

```sh
cd escudo && cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/ruster_escudo.wasm ../app/escudo.wasm
```

## Probar

```sh
sudo apt install xvfb imagemagick dbus gnome-keyring
pruebas/todo.sh light     # y también: pruebas/todo.sh dark
```

Para probar la edición de Windows 7 en Linux, con su motor de Linux (`electron-v22.3.27+wvcus-linux-x64.zip`, de castLabs) descomprimido en `MOTOR`:

```sh
python3 -I windows7/adapta.py /tmp/ruster7
ELECTRON=MOTOR/electron APP=/tmp/ruster7 pruebas/todo.sh dark
```

Con ese motor, Playwright a veces pierde de vista la pestaña y `paginas` falla entero: repítelo.

Cada grupo acaba en `OK` o `MAL`. Las capturas quedan en `pruebas/fotos`: conviene mirarlas. Algunas pruebas bajan un vídeo de verdad y necesitan conexión.

## Crear los instaladores

```sh
sudo apt install wine xvfb nsis gcc-mingw-w64-x86-64 genisoimage imagemagick make
./preparar.sh todo
empaquetar/todo.sh        # los cinco, en instaladores/ (Git no los guarda)
```

La versión se cambia en `app/package.json`. Todo se hace desde Linux, también el de Mac. yt-dlp, FFmpeg y Deno van dentro del instalador (en Linux, FFmpeg lo instala el paquete).

## Trabajar entre varios

- `main` es siempre la versión que funciona; en `desarrollo` se junta lo nuevo. Cada cambio va en su rama (`git switch -c nombre-del-cambio`) y se une a `desarrollo` cuando pasan las pruebas. Cómo subirlo a GitHub la primera vez: `SUBIR.md`.
- No hay una rama por sistema: el código es el mismo para todos.
- Nunca subas perfiles, contraseñas ni instaladores. Los instaladores van en la sección *Releases*.

## Por hacer

- Probar Android en un móvil de verdad y abrir por primera vez la de iPhone.
- Probar de verdad la 1.3.5, que de momento solo se ha usado en Linux. La 1.3.3 se ha usado en Mac y la 1.3.1 en Windows 10; Windows 11, sin probar.
- Probar Spotify y Netflix con una cuenta con anuncios.
- En los móviles faltan: bajar vídeos, listas y torrents, Tor y el aviso de web rota.
- YouTube pide a veces «confirmar que no eres un bot», en el navegador y también a yt-dlp. Se ha visto con perfiles nuevos y depende sobre todo de la conexión.
- Netflix en Windows y Mac necesita la firma VMP de castLabs (cuenta gratuita EVS).
- El panel de Claude solo funciona en Linux.
- Las aplicaciones no van firmadas: Windows y Mac avisan al abrirlas la primera vez.
- Probar la edición de Windows 7 en un equipo real. Su motor (Chromium 108) ya no recibe parches de seguridad: no hay otro oficial.
- Avisar dentro de Ruster cuando haya una versión nueva: el motor no se actualiza solo.

## Licencia

Código propio: MPL 2.0. Lo que incluye de otros está en `LICENCIAS.txt`.
