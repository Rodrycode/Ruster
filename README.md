<p align="center"><img src="empaquetar/icono.png" width="112" alt="Icono de Ruster"></p>

<h1 align="center">Ruster</h1>

<p align="center">Navegador web con motor Chromium y un escudo contra anuncios y rastreadores.<br>
Para Linux, Windows, Mac, Android y iPhone.</p>

<p align="center"><b>En desarrollo</b> · Licencia MPL 2.0</p>

![Página de inicio de Ruster](docs/inicio.png)

**Para usarlo:** [Qué es](#qué-es) · [Qué hace](#qué-hace) · [Sistemas](#sistemas) · [Instalar](#instalar) · [Uso](#uso) · [Privacidad](#privacidad) · [Problemas frecuentes](#problemas-frecuentes)

**Para desarrollarlo:** [Empezar](#empezar) · [Cómo está hecho](#cómo-está-hecho) · [Compilar el escudo](#compilar-el-escudo) · [Probar](#probar) · [Crear los instaladores](#crear-los-instaladores) · [Contribuir](#contribuir) · [Por hacer](#por-hacer) · [Licencia](#licencia)

## Qué es

Ruster se maneja como Chrome y bloquea anuncios y rastreadores al estilo de Brave. En el ordenador es una aplicación de Electron, con la interfaz en JavaScript. El escudo está escrito en Rust sobre [adblock-rust](https://github.com/brave/adblock-rust), el motor de Brave, y usa las listas de EasyList, uBlock Origin y Brave.

Es un proyecto independiente, sin relación con Google, Brave ni las demás marcas que se mencionan aquí.

## Qué hace

**Privacidad**

- **Escudo** contra anuncios, rastreadores y avisos de cookies. Se puede apagar en cada web y sus listas se actualizan solas una vez al día.
- **Ventanas de incógnito** y **ventanas con Tor**. Si Tor se cae, esas ventanas se quedan sin red: no salen por la conexión normal.
- **Proxy** del sistema, manual (HTTP, HTTPS, SOCKS4 y SOCKS5) o automático (PAC).
- **Acceso privado** (mayores de 18): las webs que elijas se abren siempre de incógnito o con Tor.

**Descargas**

- Archivos, vídeos, música y torrents en una sola lista.
- **Vídeo y música** de YouTube, Vimeo, SoundCloud y otras webs, con yt-dlp y FFmpeg.
- **Listas de enlaces**: se pegan muchos y se bajan todos, en MP3 o en vídeo.
- **Torrents**: archivos `.torrent` y enlaces magnet.
- Carpetas distintas para lo normal, lo de incógnito y lo de Tor.

Baja solo aquello para lo que tengas permiso.

**Día a día**

- Pestañas, favoritos, historial con búsqueda y contraseñas cifradas con el llavero del sistema.
- Importa favoritos y contraseñas desde los archivos que exportan otros navegadores.
- Buscador a elegir: Google, DuckDuckGo, Brave, Bing o Ecosia.
- Guarda páginas como PDF.
- Varios iconos para la aplicación, o una imagen tuya.

**Además**

- **Aviso de web rota**: si el escudo estropea una web, Ruster lo comprueba y ofrece recargarla sin él.
- **Spotify y Netflix sin anuncios**. Lee antes [el aviso](#spotify-y-netflix).
- **Panel de Claude** junto a la página. En Linux, además, Claude puede manejar el navegador si se lo pides, nunca en ventanas privadas.

<details>
<summary>Más capturas</summary>

![Una web con el menú abierto](docs/menu.png)
![Ajustes](docs/ajustes.png)

</details>

## Sistemas

| | Linux | Windows 10/11 | Windows 7/8 | Mac | Android | iPhone |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Escudo, incógnito, favoritos e historial | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Descargar archivos | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Vídeo, música y listas de enlaces | ✅ | ✅ | ✅ | ✅ | — | — |
| Torrents y magnet | ✅ | ✅ | ✅ | ✅ | — | — |
| Ventanas con Tor | ✅ | ✅ | ✅ | ✅ | — | — |
| Aviso de web rota | ✅ | ✅ | ✅ | ✅ | — | — |
| Claude maneja el navegador | ✅ | — | — | — | — | — |

✅ indica que la función está incluida, no que esté probada en ese sistema. Lo probado hasta ahora (las versiones 1.3.x son anteriores a la 0.5.0):

| Sistema | Requisitos | Estado |
|---|---|---|
| Linux | Debian 13 o parecido, 64 bits | Es donde más se usa y donde corren las pruebas |
| Windows 10/11 | 64 bits | 1.3.1 usada en Windows 10. Windows 11, sin probar |
| Windows 7/8 | 64 bits | Sin probar en un equipo real |
| Mac | macOS 13 o posterior, chip Apple o Intel | 1.3.3 usada; de la 1.3.5 solo se ha comprobado que abre y navega, con chip Apple |
| Android | Android 8 o posterior | Probada en una máquina virtual con Android 13, no en un móvil |
| iPhone | iOS 16 o posterior | Compila, pero nunca se ha abierto en un iPhone |

> [!WARNING]
> La edición de Windows 7/8 usa Chromium 108, que ya no recibe parches de seguridad. No la uses para el banco ni para compras.

## Instalar

Los instaladores se publican en [Releases](https://github.com/Rodrycode/Ruster/releases). Si aún no hay ninguno, puedes [crearlos](#crear-los-instaladores).

| Sistema | Archivo |
|---|---|
| Linux | `Ruster-…-Linux.deb` |
| Windows 10/11 | `Ruster-…-Windows-10-11.exe` |
| Windows 7/8 | `Ruster-…-Windows-7.exe` |
| Mac con chip Apple (M1, M2…) | `Ruster-…-Mac-Chip-Apple.dmg` |
| Mac con Intel | `Ruster-…-Mac-Intel.dmg` |
| Android | `Ruster-…-Android.apk` |
| iPhone | `Ruster-…-iPhone-sin-firmar.ipa` |

Las aplicaciones no van firmadas con un certificado de pago, así que Windows y Mac avisan la primera vez.

- **Linux**: `sudo apt install ./Ruster-*-Linux.deb`
- **Windows**: en el aviso de «editor desconocido», *Más información* > *Ejecutar de todas formas*.
- **Mac**: arrastra Ruster a *Aplicaciones* y ábrelo. Cuando el Mac lo bloquee, ve a *Ajustes del Sistema* > *Privacidad y seguridad* > *Abrir igualmente*.
- **Android**: abre el `.apk` y permite instalar aplicaciones desconocidas.
- **iPhone**: hay que firmarlo antes con tu cuenta de Apple. Se explica en [`movil/README.md`](movil/README.md#firma).

Ruster no avisa todavía de las versiones nuevas. Conviene mirar *Releases* de vez en cuando, porque los parches de seguridad de Chromium llegan con cada versión.

## Uso

En Linux, desde la terminal:

```sh
ruster                          # ventana normal
ruster --incognito              # ventana de incógnito
ruster --tor                    # ventana con Tor
ruster --tor https://ejemplo.com
ruster --app=whatsapp           # WhatsApp Web como aplicación aparte
```

En Linux y Windows, las ventanas de incógnito y con Tor también salen con el botón derecho sobre el icono.

| Acción | Linux y Windows | Mac |
|---|---|---|
| Pestaña nueva / cerrar pestaña | `Ctrl+T` / `Ctrl+W` | `⌘T` / `⌘W` |
| Volver a abrir la cerrada | `Ctrl+Mayús+T` | `⇧⌘T` |
| Pestaña siguiente / anterior | `Ctrl+Tab` / `Ctrl+Mayús+Tab` | `⌃Tab` / `⌃⇧Tab` |
| Ventana nueva | `Ctrl+N` | `⌘N` |
| Ventana de incógnito | `Ctrl+Mayús+N` | `⇧⌘N` |
| Ventana con Tor | `Alt+Mayús+N` | `⌥⇧N` |
| Ir a la barra de direcciones | `Ctrl+L` | `⌘L` |
| Buscar en la página | `Ctrl+F` | `⌘F` |
| Añadir a favoritos | `Ctrl+D` | `⌘D` |
| Historial | `Ctrl+H` | `⌘Y` |
| Descargas | `Ctrl+J` | `⌥⌘L` |
| Ajustes | `Ctrl+,` | `⌘,` |
| Herramientas para desarrolladores | `F12` | `⌥⌘I` |

## Privacidad

El historial, los favoritos y los ajustes se guardan en tu equipo:

| Sistema | Carpeta |
|---|---|
| Linux | `~/.config/Ruster` |
| Windows | `%APPDATA%\Ruster` |
| Mac | `~/Library/Application Support/Ruster` |

Las contraseñas se cifran con el llavero del sistema. Si no hay llavero, Ruster no las guarda.

Aparte de las webs que visitas, Ruster se conecta por su cuenta para:

- actualizar las listas del escudo (GitHub, EasyList y Adblock Plus);
- pedir los iconos de tus favoritos a sus propias webs;
- bajar Widevine, de Google, que hace falta para ver vídeo protegido;
- bajar Tor de la web del Tor Project la primera vez que lo usas, comprobando su huella;
- poner al día yt-dlp cuando bajas vídeos o música;
- abrir claude.ai, solo si abres el panel de Claude.

En un torrent, los demás participantes ven tu dirección IP.

### Spotify y Netflix

Ruster quita sus anuncios y deja las promociones de sus propias series. **Las condiciones de Spotify lo prohíben y puede cerrarte la cuenta.** En el ordenador se apaga en *Ajustes* > *Escudo*; en el móvil no hay interruptor. Está probado con páginas que imitan sus datos, no con cuentas de verdad, y puede dejar de funcionar si cambian algo.

## Problemas frecuentes

- **Una web se ve mal o no funciona.** Pulsa el escudo, junto a la barra de direcciones, y apágalo en esa web.
- **YouTube pide «confirmar que no eres un bot».** Depende sobre todo de la conexión y pasa más con perfiles nuevos. También puede afectar a las descargas.
- **Netflix no se reproduce en Windows o Mac.** Falta la firma VMP de castLabs. Está [por hacer](#por-hacer).
- **Linux no guarda las contraseñas.** Instala un llavero, por ejemplo `gnome-keyring`.

---

## Empezar

El desarrollo se hace en Linux (Debian o Ubuntu). `preparar.sh` y `arrancar.sh` no funcionan en Mac ni en Windows.

```sh
sudo apt install curl unzip openssl ffmpeg python3 git
git clone https://github.com/Rodrycode/Ruster.git && cd Ruster
./preparar.sh      # baja el motor y las herramientas, y comprueba sus huellas (una vez)
./arrancar.sh      # abre Ruster desde el código, con un perfil de desarrollo aparte
```

Lo que se baja queda en `~/.cache/ruster-chromium`; se puede cambiar con la variable `K`.

## Cómo está hecho

Todas las ediciones de ordenador salen del mismo código. Las de móvil usan el motor del sistema (WebView en Android, WebKit en iPhone) y comparten con ellas el escudo y lo que se mete en cada página.

| Carpeta | Qué es |
|---|---|
| `app/` | El navegador. `main.js` arranca, `ventana.js` lleva ventanas y pestañas, `panel.js` los menús y avisos, `paginas/` el inicio, los ajustes y el historial |
| `app/escudo.js`, `app/listas.js` | El escudo y la actualización de sus listas |
| `app/descargas.js`, `app/descargas-filas.*` | La lista de descargas |
| `app/bajar.js`, `app/avanzada.js` | Bajar vídeos y música |
| `app/torrent.js`, `app/torrent-motor.js` | Torrents, en un proceso aparte |
| `app/rota.js`, `app/banda.*` | El aviso de web rota |
| `app/tor.js`, `app/proxy.js` | Ventanas con Tor y proxy |
| `app/claude.js`, `app/mcp.js` | El control del navegador desde Claude, por MCP |
| `fuente/` | Lo que se mete en cada página |
| `escudo/` | El motor del escudo, en Rust, compilado a WebAssembly |
| `empaquetar/` | Los instaladores |
| `windows7/` | Lo que cambia en Windows 7: `compat.js` pone en el motor antiguo lo que le falta y `adapta.py` lo aplica a una copia de `app/` |
| `movil/` | Las aplicaciones de Android y iPhone, con [su propio README](movil/README.md) |
| `pruebas/` | Pruebas automáticas con Playwright |

**Archivos generados, que no se editan a mano:**

| Archivo | Sale de |
|---|---|
| `app/preload.js` | `fuente/`, con `python3 -I montar.py` |
| `app/webtorrent.js` | `fuente/torrent/` |
| `app/escudo.wasm` | `escudo/` |

### Cómo se decide que una web está rota

Si una web parece rota, se abre a escondidas en una sesión limpia, sin cookies, una vez sin el escudo y otra con él. El aviso sale solo si sin él va bien y con él falla. No se hace con Tor, en bancos y sitios oficiales, ni con direcciones que lleven claves. Las pruebas están en `pruebas/rota.js`, y `pruebas/calle.js` lo repite con webs de verdad.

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

Cada grupo acaba en `OK` o `MAL`. Las capturas quedan en `pruebas/fotos`: conviene mirarlas. Algunas pruebas bajan un vídeo de verdad y necesitan conexión.

<details>
<summary>Probar la edición de Windows 7 en Linux</summary>

Con su motor de Linux (`electron-v22.3.27+wvcus-linux-x64.zip`, de castLabs) descomprimido en `MOTOR`:

```sh
python3 -I windows7/adapta.py /tmp/ruster7
ELECTRON=MOTOR/electron APP=/tmp/ruster7 pruebas/todo.sh dark
```

Con ese motor, Playwright a veces pierde de vista la pestaña y `paginas` falla entero: repítelo.

</details>

## Crear los instaladores

```sh
sudo apt install wine xvfb nsis gcc-mingw-w64-x86-64 genisoimage imagemagick make
./preparar.sh todo
empaquetar/todo.sh        # los cinco de ordenador, en instaladores/ (Git no los guarda)
```

Todo se hace desde Linux, también los de Mac. yt-dlp, FFmpeg y Deno van dentro del instalador (en Linux, FFmpeg lo instala el paquete). Los de Android y iPhone se crean aparte: [`movil/README.md`](movil/README.md#crearlas-desde-debian).

La versión se cambia en `app/package.json`, y tiene que ser de tres números (`X.Y.Z`), sin añadidos como `-beta`: el instalador de Windows no los admite.

Mientras Ruster esté en desarrollo, la versión es `0.x`: sube el segundo número con funciones nuevas y el tercero con arreglos. La 0.5.0 es la que sigue a la 1.3.5; la numeración se bajó porque aún no es una versión estable.

## Contribuir

- `main` es siempre la versión que funciona; en `develop` se junta lo nuevo.
- Cada cambio va en su rama, que sale de `develop` y vuelve a ella con un *pull request* cuando pasan las pruebas.
- No hay una rama por sistema: el código es el mismo para todos.
- Nunca subas perfiles, contraseñas ni claves de firma. Los instaladores van en *Releases*.

Para contar un fallo, abre una [incidencia](https://github.com/Rodrycode/Ruster/issues) con el sistema, la versión de Ruster (*Ajustes* > *Acerca de*), los pasos para repetirlo y, si se puede, una captura.

## Por hacer

**Probar**

- La 0.5.0 a fondo fuera de Linux, y Ruster en Windows 11 y en un Windows 7 real.
- Android en un móvil de verdad y iPhone por primera vez.
- Spotify y Netflix con cuentas con anuncios.

**Añadir**

- Aviso de versión nueva dentro de Ruster.
- Firma de las aplicaciones, y la VMP de castLabs (cuenta gratuita EVS) para Netflix en Windows y Mac.
- En los móviles: bajar vídeos, listas de enlaces, torrents, Tor y el aviso de web rota.
- El control desde Claude fuera de Linux.

## Licencia

El código propio usa la [Mozilla Public License 2.0](LICENSE). Los componentes de terceros y sus licencias están en [`LICENCIAS.txt`](LICENCIAS.txt).

En las capturas se ve un artículo de [Wikipedia](https://es.wikipedia.org/wiki/Gallus_gallus_domesticus), con licencia CC BY-SA 4.0.
