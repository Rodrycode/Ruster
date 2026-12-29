<p align="center"><img src="packaging/icon.png" width="112" alt="Icono de Ruster"></p>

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
- **Webs cifradas** siempre que se pueda: una dirección `http` se prueba antes por `https`. Si no puede, se abre igual y la barra dice «No cifrada», o te pregunta antes si lo pides en *Ajustes* > *Seguridad*. Lo de tu red, como el router, no se toca.
- **Ventanas de incógnito** y **ventanas con Tor**. Si Tor se cae, esas ventanas se quedan sin red: no salen por la conexión normal. En *Ajustes* > *General* se elige cuál sale al abrir Ruster: normal, de incógnito o con Tor.
- **VPN**: navegar desde otro país, gratis y sin cuenta, por la red Tor, o con una VPN tuya (un archivo de WireGuard o un servidor SOCKS5). Los países salen de diez en diez, y con la estrella se quedan arriba. Se enciende con el botón *VPN* de la barra o en *Ajustes* > *Seguridad*, vale para las ventanas normales y las de incógnito, y se queda puesta hasta que la apagues. Si se cae, esas ventanas se quedan sin red. Muchas webs no admiten la VPN gratuita: Ruster lo dice y ofrece probar otra salida del mismo país.
- En las ventanas con Tor: **nueva identidad**, **nuevo circuito**, páginas siempre cifradas y un título que no dice qué web ves. Esconden tu dirección, pero no dan el mismo anonimato que Tor Browser.
- **Cookies**: se borran las de una sola web, todas, o al cerrar Ruster menos en las que elijas. Se pueden bloquear las de terceros.
- **Proxy** del sistema, manual (HTTP, HTTPS, SOCKS4 y SOCKS5) o automático (PAC).
- **Enviar un vídeo a la tele** (Chromecast y teles con Google Cast), sin nada de Google en Ruster: menú > *Enviar el vídeo a la tele*, o botón derecho sobre él. Vale con los vídeos que tienen su propia dirección (MP4, WebM, HLS…), no con YouTube ni los protegidos. Aún sin probar con una tele de verdad.
- **Aparatos USB, HID y puertos serie**: si una web pide uno, eliges cuál, y solo puede usar ese. Se ven y se quitan en *Ajustes* > *Privacidad*. Ni llaves de seguridad ni teclados normales, y con Tor, ninguno. Bluetooth no se admite.
- **Ajustes por web**: en cada una eliges si se abre normal, de incógnito o con Tor, y si lleva escudo. Vienen ordenadas por categorías: televisión, música, trabajo, bancos…

**Descargas**

- Archivos, vídeos, música y torrents en una sola lista.
- **Vídeo y música** de YouTube, Vimeo, SoundCloud y otras webs, con yt-dlp y FFmpeg.
- **Listas de enlaces**: se pegan muchos y se bajan todos, en MP3 o en vídeo.
- **Torrents**: archivos `.torrent` y enlaces magnet.
- Carpetas distintas para lo normal, lo de incógnito y lo de Tor.

Baja solo aquello para lo que tengas permiso.

**Día a día**

- **Inicio por columnas**: historial, más visitado, marcadores y las que tú crees. Las páginas se arrastran de una a otra. Si prefieres algo más simple, hay uno tradicional.
- **Pestañas fijadas y grupos** con nombre y color, y cada ventana vuelve como estaba.
- **Dos webs a la vez**: botón derecho en una pestaña, *Ver al lado*. La que usas va en azul, y la barra, el candado y el escudo son siempre los suyos.
- **Las pestañas que no usas se duermen** a las dos horas: no gastan memoria y al volver siguen donde estaban, con su *Atrás*. Se elige el tiempo, o nunca, en *Ajustes* > *General*, y con el botón derecho en una pestaña se duerme al momento o se excluye su web.
- Pestañas, marcadores con carpetas, historial con búsqueda y contraseñas cifradas con el llavero del sistema.
- Propone contraseñas seguras y rellena los formularios con tus datos de contacto.
- Importa marcadores y contraseñas desde los archivos que exportan otros navegadores.
- Buscador a elegir: Google, DuckDuckGo, Brave, Bing o Ecosia. Y los tuyos, con un atajo: `w gato` busca en Wikipedia.
- **Modo lectura**: solo el artículo y sus imágenes, con letra cómoda. Con el botón que sale en la barra. No se guarda nada.
- **Lista de lectura**: páginas guardadas para después. Los artículos se leen también sin conexión.
- **Leer en voz alta** un artículo o lo seleccionado, con las voces del equipo. Las que mandan el texto a internet no se usan. En Linux hacen falta `speech-dispatcher` y `espeak-ng`.
- Guarda páginas como PDF, o como imagen: lo que se ve, un trozo o la página entera.
- **Escribir, subrayar, dibujar y firmar en un PDF**, en tu equipo y sin mandarlo a ningún sitio. Se guarda una copia; el original no se cambia. La firma es un dibujo, no una firma digital. En la edición de Windows 7 no está.
- **Vídeo flotante**: un vídeo en una ventana pequeña, siempre encima, para verlo desde otra pestaña u otro programa. Con su botón de la barra o el botón derecho.
- **Extensiones de Chrome**, desde la Web Store. Muchas funcionan, no todas.
- **Perfiles**: trabajo y personal por separado, cada uno con sus cuentas, historial, marcadores, contraseñas, extensiones y ajustes.
- **Sincronizar** columnas, marcadores y ajustes entre tus equipos, cifrado y sin servidor.
- Varios iconos para la aplicación, o una imagen tuya.
- Se actualiza desde dentro: avisa cuando hay una versión nueva y la instala si quieres.

**Además**

- **Aviso de web rota**: si el escudo estropea una web, Ruster lo comprueba y ofrece recargarla sin él.
- **Spotify y Netflix sin anuncios**. Lee antes [el aviso](#spotify-y-netflix).
- **Panel de Claude** junto a la página. En Linux, además, Claude puede manejar el navegador si se lo pides, nunca en ventanas privadas. No lee el texto escondido de una página, y antes de enviar, pagar o borrar te pregunta Ruster.

<details>
<summary>Más capturas</summary>

![Una web con el menú abierto](docs/menu.png)
![Ajustes](docs/ajustes.png)

</details>

## Sistemas

| | Linux | Windows 10/11 | Windows 7/8 | Mac | Android | iPhone |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Escudo, incógnito, marcadores e historial | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Inicio por columnas | ✅ | ✅ | ✅ | ✅ | — | — |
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
> La edición de Windows 7/8 usa Chromium 108, que ya no recibe parches de seguridad. No la uses para el banco ni para compras. Muchas webs echan a los navegadores antiguos solo por su número de versión, así que esta edición se presenta con el de los demás Ruster y lleva las funciones que le faltaban. Eso la hace compatible, no más segura: que un banco ya no avise no quiere decir que sea buena idea.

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
- **iPhone**: hay que firmarlo antes con tu cuenta de Apple. Se explica en [`mobile/README.md`](mobile/README.md#firma).

### Versiones nuevas

Ruster mira si hay una al abrirse y una vez al día, y avisa una sola vez de cada una. En *Ajustes* > *Acerca de* están sus novedades, el botón para buscarla en el momento y el interruptor para que no mire solo. *Instalar* la baja, comprueba que es de Ruster y pregunta antes de reiniciar. Al volver, siguen tus pestañas, tu historial y tus ajustes; las ventanas de incógnito y de Tor, no.

| Sistema | Qué hace al reiniciar |
|---|---|
| Linux | Pide la contraseña de administrador e instala el `.deb` |
| Windows | El instalador espera a que Ruster se cierre y lo vuelve a abrir |
| Mac | Cambia la aplicación. Si la nueva no se abre, vuelve la que había. macOS puede pedir otra vez permiso para el llavero, la cámara o el micrófono |

Si Ruster está en otra carpeta o no puede escribir en la suya, el botón abre la página de la versión para bajarla a mano. Conviene tenerlo al día: los parches de seguridad de Chromium llegan con cada versión.

## Uso

En Linux, desde la terminal:

```sh
ruster                          # ventana normal
ruster --incognito              # ventana de incógnito
ruster --tor                    # ventana con Tor
ruster --tor https://ejemplo.com
ruster --app=whatsapp           # WhatsApp Web como aplicación aparte
ruster --perfil=ID              # con otro perfil; «principal» es el de siempre
```

En Linux y Windows, las ventanas de incógnito y con Tor también salen con el botón derecho sobre el icono.

| Acción | Linux y Windows | Mac |
|---|---|---|
| Pestaña nueva / cerrar pestaña | `Ctrl+T` / `Ctrl+W` | `⌘T` / `⌘W` |
| Volver a abrir la cerrada | `Ctrl+Mayús+T` | `⇧⌘T` |
| Buscar entre las pestañas | `Ctrl+Mayús+A` | `⇧⌘A` |
| Pestaña siguiente / anterior | `Ctrl+Tab` / `Ctrl+Mayús+Tab` | `⌃Tab` / `⌃⇧Tab` |
| Ventana nueva | `Ctrl+N` | `⌘N` |
| Ventana de incógnito | `Ctrl+Mayús+N` | `⇧⌘N` |
| Modo lectura | `Alt+R` | `⌥⌘R` |
| Capturar la página | `Ctrl+Mayús+S` | `⇧⌘S` |
| Ventana con Tor | `Alt+Mayús+N` | `⌥⇧N` |
| Ir a la barra de direcciones | `Ctrl+L` | `⌘L` |
| Buscar en la página | `Ctrl+F` | `⌘F` |
| Guardar la página en una columna | `Ctrl+D` | `⌘D` |
| Historial | `Ctrl+H` | `⌘Y` |
| Descargas | `Ctrl+J` | `⌥⌘L` |
| Administrador de tareas | `Mayús+Esc` | |
| Ajustes | `Ctrl+,` | `⌘,` |
| Herramientas para desarrolladores | `F12` | `⌥⌘I` |

### La barra de direcciones

Al escribir salen las páginas guardadas y visitadas, con su icono, y lo que hayas buscado antes. Si una empieza igual, se completa sola: *Intro* va a ella y al borrar se quita. La `×` de una fila la borra del historial. Todo sale de tu equipo: mientras escribes no se pregunta nada a ninguna web. En las ventanas privadas no sale nada de eso.

También salen las pestañas que ya tienes abiertas, con *Ir a la pestaña*. Las de una ventana privada solo se ven desde ella, y ella solo ve las suyas.

**Buscadores con atajo**: escribe el atajo, un espacio y lo que buscas: `w gato`, en Wikipedia; `y gato`, en YouTube. Se añaden, se cambian y se quitan en *Ajustes* > *Búsqueda y descargas*, y uno de ellos puede ser el principal. En una ventana con Tor también van por Tor; sin atajo, ahí se busca siempre en DuckDuckGo.

### Los marcadores

- **Barra**: sale cuando hay algún marcador o alguna carpeta. Clic derecho en un marcador, en una carpeta o en un hueco para añadir, editar, mover, cortar, pegar o abrirlos todos. También se arrastran, y los que no caben salen en el botón `»`.
- **Carpetas**: se crean desde ese menú o en la página de *Marcadores*, y son de un solo nivel. Al importar de otro navegador, las subcarpetas se juntan en la de fuera.

### La página de inicio

Hay dos, y se elige en *Ajustes* > *General* > *Página de nueva pestaña*:

- **Avanzada**, la de serie: tus páginas en columnas.
- **Tradicional**: el buscador y las ocho últimas páginas que has visitado.

Cambiar de una a otra no toca las columnas ni lo guardado. En las ventanas privadas, las dos enseñan solo el buscador.

![La página de inicio tradicional](docs/inicio-tradicional.png)

En la avanzada, *Historial* y *Más visitado* se llenan solas. *Marcadores* y las columnas que crees las ordenas tú, y una página puede estar en varias.

- **Guardar**: la estrella de la barra abre un menú para elegir en qué columnas.
- **Arrastrar**: dentro de una columna, a otra, o un enlace desde cualquier web. Entre dos columnas tuyas pregunta si moverla o añadirla; con `Ctrl` (`⌥` en Mac) la añade sin preguntar, y con `Mayús` la mueve. De las automáticas nunca sale nada.
- **Clic derecho** sobre una página o sobre el nombre de una columna: todo lo demás, como fijar, ocultar, cambiar el título, ordenar o poner color.
- **Clic derecho** en un hueco: añadir una columna o personalizar el inicio.
- **Color y ancho**: cada columna lleva el suyo, que se cambia desde su menú. Todas empiezan con el mismo ancho; arrastrando el borde de una cambia solo esa, y con doble clic vuelve al de serie.
- **Deshacer**: `Ctrl+Z` o `⌘Z`, mientras Ruster siga abierto.
- **Llevarlo a otro equipo**: en *Personalizar el inicio* se guarda en un archivo y se trae en el otro. Junta las columnas de los dos sin repetir páginas. El historial no va en él.

Ocultar una página de una columna automática no la borra del historial.

### Las extensiones

En el menú, *Extensiones* > *Ir a la Web Store*. Antes de añadir una, Ruster comprueba su firma y enseña qué podrá hacer y qué no le funcionará. La pieza de puzle de la barra abre la lista, y con la chincheta se dejan a la vista. Se gestionan en `ruster://extensiones/`.

**Una extensión puede leer lo que ves y escribes en las webs, contraseñas incluidas.** También actúa en el panel de Claude. No puede entrar en las páginas de Ruster, ni en las ventanas de incógnito o con Tor.

Probadas a la vez las 100 más usadas con más de 4 estrellas: 63 van sin un error, 13 dan errores que no vienen de Ruster, a 16 les falta algo de lo de abajo, 2 no abren bien y 6 son de quitar anuncios. Está probado que se abren, no todo lo que hacen: en las que piden una cuenta, por ejemplo, no se ha entrado.

| Funciona | No funciona |
|---|---|
| Ventanita, opciones, menús, avisos y atajos de teclado | Cambiar la conexión: **una VPN de extensión no protege** |
| Panel lateral, en el sitio del de Claude | Guiones propios (Tampermonkey abre, pero no los ejecuta) |
| Capturar la pestaña y descargar | Grabar el sonido de una pestaña |
| Entrar con la cuenta de una web | Entrar con la cuenta de Google del navegador |
| Guardar sus ajustes, sin sincronizarlos con otros equipos | Marcadores, historial y programas del equipo |

**Las de quitar anuncios no se instalan**: de eso se encarga el escudo. Las que solo cortan ventanas emergentes, sí. Tampoco hay extensiones en Windows 7 ni en los móviles.

### Los perfiles

Se crean en *Ajustes* > *Perfiles*. Cada uno tiene su carpeta de datos y su proceso, así que nada de uno llega a otro, y dos abiertos gastan más memoria. Lo que ya tenías es el perfil principal y no se mueve de sitio.

- **Cambiar**: el botón redondo de la barra, con su color y su inicial. Solo sale si hay más de uno. En Linux cada perfil tiene además su entrada en el menú de aplicaciones.
- **Enlaces de otros programas**: van al último perfil que se usó, o al que elijas. Con el botón derecho en un enlace, *Abrir enlace en otro perfil*.
- **Ajustes propios**: también la VPN y el proxy. Encenderla en uno no la enciende en los demás.
- **Borrar** uno se lleva todo lo suyo de este equipo, menos lo descargado.
- **Claude** habla con un solo perfil: el principal o, con `ruster --mcp --perfil=ID`, ese.
- Las versiones nuevas, las listas del escudo, Tor, WireGuard y yt-dlp se bajan una vez para todos. Al actualizar se cierran todos y vuelven con sus pestañas.

**Un perfil separa, no protege.** Quien use tu misma cuenta del equipo puede abrirlos todos, y en Linux y Mac comparten la clave del llavero. Para eso están las cuentas del sistema.

### Sincronizar entre equipos

En *Ajustes* > *Sincronizar*. No hay cuentas ni servidor de Ruster: eliges una carpeta que se vea desde todos tus equipos (de la nube, de la red o de un disco) y cada uno deja en ella un archivo cifrado con lo suyo. Ruster no se conecta a ninguna parte para esto; si la carpeta es de la nube, la sube su programa.

1. En el primero, *Elegir carpeta*. Ruster te da una frase de ocho palabras. **Apúntala: si se pierde, no se puede recuperar.**
2. En los demás, *Unir este equipo a otro*, con la frase y la misma carpeta.

- **Se sincronizan** las columnas, los marcadores y los ajustes de aspecto y de uso. El historial, solo si lo activas.
- **No salen del equipo** las contraseñas, las passkeys, las cookies, los permisos, las carpetas de descarga, la VPN, el proxy ni nada de las webs que abres siempre de incógnito o con Tor, tampoco sus marcadores.
- Al empezar se guarda una copia: *Volver a como estaba* la recupera.
- Quitar un equipo no borra lo que ya tenía copiado. Si lo has perdido, cambia también la frase.

Es nuevo y su cifrado aún no lo ha revisado nadie de fuera. El formato está en [docs/sincronizar.md](docs/sincronizar.md).

### El tema

En *Ajustes* > *Aspecto*: automático (el del sistema), claro u oscuro. Cambia todo Ruster al momento, y las webs que tienen modo oscuro también lo siguen. Las ventanas privadas llevan siempre la barra oscura, para distinguirlas.

Ahí mismo, *Posición de las pestañas*: arriba o a la izquierda, en una columna que se ensancha por su borde y se puede dejar solo con los iconos.

### El idioma

Español o inglés. La primera vez, Ruster coge el primero de los idiomas de tu sistema que tenga, y si no tiene ninguno, el inglés. Se cambia en *Ajustes* > *General* > *Idioma* y vale al reiniciar Ruster: tus pestañas vuelven, las ventanas de incógnito y con Tor no. Las webs te hablan en ese mismo idioma si lo tienen.

## Privacidad

El historial, las columnas y los ajustes se guardan en tu equipo:

| Sistema | Carpeta |
|---|---|
| Linux | `~/.config/Ruster` |
| Windows | `%APPDATA%\Ruster` |
| Mac | `~/Library/Application Support/Ruster` |

Los demás perfiles van dentro, en `perfiles/`.

Ahí se apuntan también las webs que solo dejan entrar si Ruster dice que su motor es Electron, para acertar a la primera la próxima vez. Con Tor y de incógnito no se guardan, y se borran con el historial.

También qué webs no se han podido abrir cifradas, durante una semana, para no probarlo cada vez. De incógnito no se guarda, y se borra con el historial.

Las contraseñas se cifran con el llavero del sistema. Si no hay llavero, Ruster no las guarda. Para verlas, copiarlas, editarlas o exportarlas, el equipo pregunta antes quién eres, y vale un minuto: en Linux con polkit, en Mac con Touch ID o la clave, y en Windows con Windows Hello. Si el equipo no puede preguntarlo, la página de contraseñas lo dice. El archivo que se exporta no va cifrado.

Los datos de contacto de *Ajustes* > *Tus datos* se cifran igual. Una web no sabe que los hay hasta que eliges una ficha, y recibe solo lo de los campos que se ven. En incógnito hay que pedirlo con el botón derecho, y con Tor no se rellenan.

La lista de lectura guarda en `lecturas/` el texto y las imágenes de cada artículo, sin cifrar, hasta que lo quitas de ella. Al guardarlo se piden sus imágenes a la web, sin cookies. De incógnito, con Tor y de las webs que abres siempre así no se guarda.

Aparte de las webs que visitas, Ruster se conecta por su cuenta para:

- actualizar las listas del escudo (GitHub, EasyList y Adblock Plus);
- bajar varias veces al día las listas de webs fraudulentas, y cada media hora las novedades (GitHub y GitLab). Se consultan en tu equipo: no se manda a nadie lo que visitas;
- preguntar a GitHub si hay una versión nueva de Ruster, sin cookies ni ningún dato tuyo, y bajarla si pulsas *Instalar*. Se apaga en *Ajustes* > *Acerca de*;
- preguntar a Have I Been Pwned por tus contraseñas, solo si lo enciendes. Se le manda un trozo de la huella, nunca la contraseña ni la web;
- pedir los iconos de las páginas que guardas a sus propias webs;
- bajar Widevine, de Google, que hace falta para ver vídeo protegido;
- bajar los diccionarios del corrector, también de Google, en Linux y Windows;
- bajar Tor de la web del Tor Project la primera vez que lo usas, comprobando su huella;
- bajar [wireproxy](https://github.com/whyvl/wireproxy) de GitHub la primera vez que enciendes una VPN de WireGuard, comprobando su huella;
- con una VPN propia, abrir una conexión con `www.google.com` al encenderla, para saber si funciona;
- bajar el traductor y sus idiomas del [depósito público de Mozilla](https://github.com/mozilla/translations), en Google Cloud Storage, y su guion de arranque, de GitHub. Solo la primera vez que traduces de cada idioma, comprobando su huella. Lo que traduces no sale del equipo;
- bajar de [Moonshine](https://github.com/moonshine-ai/moonshine) lo que reconoce la voz, de GitHub y de `download.moonshine.ai`, solo la primera vez que pides subtítulos automáticos en cada idioma, comprobando su huella. Se oye la pestaña, nunca el micrófono, y el sonido no sale del equipo ni se guarda;
- poner al día yt-dlp cuando bajas vídeos o música;
- abrir claude.ai, solo si abres el panel de Claude;
- buscar versiones nuevas de tus extensiones en la Web Store, de Google, una vez al día y solo si tienes alguna.

Con la VPN encendida todo esto va también por ella, menos bajar Tor o wireproxy, que hacen falta para que la haya.

Al enviar un vídeo a la tele, Ruster pregunta en tu red qué aparatos hay, solo en ese momento, y le da al elegido la dirección del vídeo y su título. **La tele se lo baja ella, por la conexión de casa y no por la VPN**: esa web ve tu dirección. Con VPN o proxy se avisa antes, y con Tor no se puede.

En un torrent, los demás participantes ven tu dirección IP.

### Spotify y Netflix

Ruster quita sus anuncios y deja las promociones de sus propias series. **Las condiciones de Spotify lo prohíben y puede cerrarte la cuenta.** En el ordenador se apaga en *Ajustes* > *Escudo*; en el móvil no hay interruptor. Está probado con páginas que imitan sus datos, no con cuentas de verdad, y puede dejar de funcionar si cambian algo.

## Problemas frecuentes

- **Una web se ve mal o no funciona.** Pulsa el escudo, junto a la barra de direcciones, y apágalo en esa web.
- **YouTube pide «confirmar que no eres un bot».** Depende sobre todo de la conexión y pasa más con perfiles nuevos. También puede afectar a las descargas.
- **Netflix no se reproduce en Windows o Mac.** Falta la firma VMP de castLabs. Está [por hacer](#por-hacer).
- **Una web pide una passkey.** En Linux y Mac puedes guardarla en el equipo, con un PIN que no se puede recuperar: ten otra forma de entrar. También vale una llave de seguridad USB, si no pide PIN. Con el móvil y un código QR todavía no se puede: Ruster ya está preparado, pero falta que su motor lo ofrezca (#120).
- <a id="un-aparato-no-conecta-en-linux"></a>**Una web no conecta con un aparato en Linux.** Puede que tu usuario no tenga permiso para usarlo. Con un puerto serie, `sudo usermod -aG dialout $USER` y vuelve a entrar en tu sesión. Con uno USB o HID, crea `/etc/udev/rules.d/70-mi-aparato.rules` con las líneas de abajo, cambiando `2341` por los cuatro primeros caracteres que salen junto a su nombre al elegirlo; luego, `sudo udevadm control --reload` y vuelve a enchufarlo:

  ```
  SUBSYSTEM=="usb", ATTR{idVendor}=="2341", TAG+="uaccess"
  KERNEL=="hidraw*", ATTRS{idVendor}=="2341", TAG+="uaccess"
  ```
- **Linux no guarda las contraseñas.** Instala un llavero, por ejemplo `gnome-keyring`.

---

## Empezar

Se puede desarrollar desde **Linux, Mac o Windows** (x64 y ARM), con las mismas órdenes. Hace falta [Git](https://git-scm.com) y [Node](https://nodejs.org) 22.12 o posterior; en Linux, además, `unzip` y `ffmpeg`.

```sh
git clone https://github.com/Rodrycode/Ruster.git
cd Ruster
npm ci
npm run setup      # baja el motor y las herramientas, comprueba sus huellas y crea lo que falta
npm start             # abre Ruster desde el código, con un perfil de desarrollo aparte
```

Lo que se baja queda en `~/.cache/ruster-chromium`; se puede cambiar con la variable `K`. Para pasarle algo a Ruster: `npm start -- --incognito`.

Según lo que vayas a hacer, puede que necesites algo más:

| Para… | Hace falta | Linux | Mac | Windows |
|---|---|:-:|:-:|:-:|
| Cambiar la aplicación y abrirla | Node | ✅ | ✅ | ✅ |
| Tests unitarios y de humo | Node | ✅ | ✅ | ✅ |
| Pruebas E2E | [Docker](https://docs.docker.com/get-docker/) | ✅ | ✅ | ✅ |
| Cambiar el escudo | [Rust](https://rustup.rs), o Docker | ✅ | ✅ | ✅ |
| Instaladores de ordenador y Android | Docker | ✅ | ✅ | ✅ |
| Aplicación de iPhone | Mac: Xcode y Rust. En los demás: Docker y el archivo de Xcode | ✅ | ✅ | ✅ |

### Todas las órdenes

| Orden | Qué hace |
|---|---|
| `npm run setup` | Deja listo el equipo. Con `-- --all` vuelve a crear también las listas y el motor de torrents |
| `npm start` | Abre Ruster desde el código |
| `npm run format` | Da formato a todo el código |
| `npm run lint` | Comprueba el formato y busca errores |
| `npm test` | Tests unitarios |
| `npm run test:smoke` | Abre Ruster en este equipo y comprueba lo básico |
| `npm run test:e2e` | Pruebas E2E |
| `npm run test:rust` | Tests del escudo |
| `npm run build:shield` | Compila el escudo |
| `npm run build:lists` | Pone al día las listas de serie del escudo |
| `npm run build:installers` | Crea los instaladores |
| `npm run build:web` | Monta la landing en `dist/web`. Con `-- --serve` la abre en `localhost:4173`, y con `--draft` enseña también una versión en borrador |
| `npm run web:screens` | Vuelve a hacer las capturas de la landing |
| `npm run docker -- ORDEN` | Ejecuta algo dentro del contenedor |
| `npm run release:key` | Crea la clave con la que se firman las versiones. Una sola vez |
| `npm run release:sign` | Firma los instaladores del borrador |
| `npm run update:versions` | Apunta las huellas de las versiones de `versions.json` |
| `npm run update:models` | Apunta de dónde se bajan los modelos para traducir y para los subtítulos, con su huella |

## Cómo está hecho

Todas las ediciones de ordenador salen del mismo código. Las de móvil usan el motor del sistema (WebView en Android, WebKit en iPhone) y comparten con ellas el escudo y lo que se mete en cada página.

| Carpeta | Qué es |
|---|---|
| `app/` | El navegador. `main.js` lo arranca |
| `app/windows/` | Ventanas, pestañas, menús, atajos y permisos. `window.js` crea la ventana y suma las demás partes |
| `app/ui/` | La barra, los menús y los avisos |
| `app/pages/` | La página de inicio, la de error y las internas: ajustes, historial, marcadores, descargas y contraseñas. `serve.js` las monta, la de inicio está en `home/` (la tradicional, en `home-classic.html`), y cada sección de Ajustes va en su archivo dentro de `settings/` |
| `app/i18n/` | Los textos de Ruster, un archivo por idioma, y en cuál se abre |
| `app/reading/` | El modo lectura: sacar el artículo con [Readability](https://github.com/mozilla/readability) y limpiarlo. Su página no tiene acceso a los ajustes |
| `app/capture/` | La captura de la página entera |
| `app/shield/` | El escudo, sus listas y el aviso de web rota |
| `app/downloads/` | Archivos, vídeos, música y torrents. Los torrents van en un proceso aparte |
| `app/network/` | Tor, proxy y con qué nombre se presenta Ruster ante las webs, y la limpieza de direcciones |
| `app/pdf/` | [pdf-lib](https://github.com/Hopding/pdf-lib), sin modificar, para meter el texto en la copia de un PDF. Corre dentro del visor, no en Ruster |
| `app/updates/` | Las versiones nuevas de Ruster |
| `app/claude/` | El control del navegador desde Claude, por MCP |
| `app/profiles/` | Los perfiles: cuál se abre, cómo se hablan entre ellos y lo que comparten |
| `app/sync/` | Sincronizar entre equipos: el cifrado, cómo se junta y qué se lleva |
| `app/storage/` | Lo que se guarda en el equipo, con las columnas del inicio en `columns.js`, y las listas de webs que vienen de serie |
| `inject/` | Lo que se mete en cada página |
| `shield/` | El motor del escudo, en Rust, compilado a WebAssembly |
| `scripts/` | Lo que hay detrás de cada `npm run` |
| `docker/` | La imagen de Docker para las pruebas E2E y los instaladores |
| `packaging/` | Los instaladores |
| `windows7/` | Lo que cambia en Windows 7: `compat.js` pone en el motor antiguo lo que le falta, `page.js` hace lo mismo dentro de las webs y `adapt.py` lo aplica a una copia de `app/` |
| `mobile/` | Las aplicaciones de Android y iPhone, con [su propio README](mobile/README.md) |
| `web/` | La landing. Las descargas las rellena `scripts/web.mjs` con la última versión publicada, y GitHub la sube sola al publicar otra |
| `tests/` | Las pruebas: `e2e/` maneja Ruster con Playwright, `unit/` comprueba piezas sueltas, `smoke/` mira que se abra y `fixtures/` lleva los vídeos de ejemplo |

**Archivos generados, que no se editan a mano:**

| Archivo | Sale de | Con | ¿En Git? |
|---|---|---|---|
| `app/preload.js` | `inject/` | `npm run build:inject`; `npm start` ya lo hace | No |
| `app/downloads/webtorrent.js` | `inject/torrent/` | `npm run build:torrent` | No |
| `app/extensions/generated/` | `inject/extensions/` | `npm run build:extensions` | No |
| `app/shield/filters.dat` | Las listas públicas de ese día | `npm run build:lists` | No |
| `app/shield/shield.wasm` | `shield/` | `npm run build:shield` | Sí, para que no todos necesiten Rust |
| `app/shield/resources.json` | uBlock Origin y Brave | `packaging/shield-resources.mjs` | Sí |

### Textos e idiomas

Ningún texto que vea el usuario va escrito en el código: va en `app/i18n/es.json` y `en.json`, con la misma clave en los dos, y se pide con `t('clave', { dato })`. En el HTML, con `data-t="clave"`. Da siempre texto sin más, así que se pone con `textContent`: puede llevar datos de una web.

- Los que cambian con la cantidad llevan `one` y `other`, y se elige con el dato `n`. Fechas, números y orden: `t.fecha`, `t.hora`, `t.momento`, `t.numero` y `t.compara`.
- Nunca se compara ni se guarda un texto traducido: para eso, un código.
- `npm run texts` falla si queda un texto escrito en el código, o si a un idioma le falta una clave o un `{dato}`. Lo mismo comprueba `npm test`. Lo que se queda en español a propósito lleva `sin traducir` en un comentario.
- **Añadir otro idioma:** su archivo en `app/i18n/`, su línea en `IDIOMAS` (`app/i18n/index.js`), dejar su paquete de Chromium en `packaging/linux.sh`, `windows.sh` y `mac.py`, y sus frases en los `.desktop`, `windows.nsi` y `mac.py`.

### Versiones

Electron, yt-dlp y Deno están fijados con su huella en `versions.json`; Node, en `.nvmrc`; Rust, en `rust-toolchain.toml`; y lo de npm, en `package-lock.json`. Para actualizar algo de `versions.json`, cambia su `version`, ejecuta `npm run update:versions` y revisa el cambio. Lo que se baja para traducir y para los subtítulos está en `app/language/pieces.json`: se pone al día con `npm run update:models` y se prueba con `node scripts/e2e.mjs light language-real`.

No están fijadas las listas del escudo ni el FFmpeg de Windows y Mac, que se bajan en su última versión: las listas viejas bloquean peor, y el de Windows solo se conserva unos días en su web. Siempre se comprueba la huella o la firma de FFmpeg.

### Cómo se decide que una web está rota

Si una web parece rota, se abre a escondidas en una sesión limpia, sin cookies, una vez sin el escudo y otra con él. El aviso sale solo si sin él va bien y con él falla. No se hace con Tor, en bancos y sitios oficiales, ni con direcciones que lleven claves. Las pruebas están en `tests/e2e/broken-site-ignored.js`, y `tests/e2e/real-sites.js` lo repite con webs de verdad.

## Compilar el escudo

Solo si cambias algo de `shield/`:

```sh
npm run test:rust
npm run build:shield  # deja app/shield/shield.wasm, que sí va en Git
```

Sin Rust instalado: `npm run docker -- npm run build:shield`.

## Probar

```sh
npm run lint && npm test                          # segundos
npm run test:smoke                                # abre Ruster en tu sistema
npm run test:e2e                                  # todas; necesita Docker
npm run test:e2e -- dark                          # con el tema oscuro
npm run test:e2e -- windows shortcuts             # solo esos grupos
npm run test:e2e -- --offline                     # sin las que bajan vídeos de verdad
```

Las E2E abren Ruster en una pantalla invisible, dentro de un contenedor de Linux, y lo manejan con Playwright. Cada grupo acaba en `OK` o `MAL`. Lo que ha dicho y sus capturas quedan en `tests/screenshots`: conviene mirarlas. En Linux, si tienes `xvfb imagemagick dbus gnome-keyring`, van sin Docker.

`media-button` y `download-progress` bajan un vídeo de Vimeo: con una conexión lenta, `download-progress` falla.

<details>
<summary>Probar la edición de Windows 7 en Linux x64</summary>

Con su motor de Linux (`electron-v22.3.27+wvcus-linux-x64.zip`, de castLabs) descomprimido en `MOTOR`:

```sh
python3 -I windows7/adapt.py /tmp/ruster7
LEGACY_ENGINE=1 ELECTRON=MOTOR/electron APP=/tmp/ruster7 npm run test:e2e -- dark
```

Con ese motor, Playwright a veces pierde de vista la pestaña y `internal-pages` falla entero: repítelo.

</details>

## Crear los instaladores

```sh
npm run build:installers                              # los cinco de ordenador
npm run build:installers -- windows mac-arm64         # solo esos
npm run build:installers -- android
npm run build:installers -- iphone
```

Quedan en `dist/`, que Git no guarda. Están `linux`, `windows`, `windows7`, `mac-arm64`, `mac-x64`, `android` e `iphone`. Se crean dentro del contenedor desde cualquier sistema, salvo el de iPhone en un Mac, que usa su Xcode. La primera vez tarda bastante, porque baja los motores y compila un FFmpeg para Windows 7. Lo propio de los móviles, como la clave de firma, está en [`mobile/README.md`](mobile/README.md).

Lo resuelto en cada versión se apunta en [`CHANGELOG.md`](CHANGELOG.md), con su incidencia. La versión se cambia en `app/package.json`, y tiene que ser de tres números (`X.Y.Z`), sin añadidos como `-beta`: el instalador de Windows no los admite.

Mientras Ruster esté en desarrollo, la versión es `0.x`: sube el segundo número con funciones nuevas y el tercero con arreglos. La 0.5.0 es la que sigue a la 1.3.5; la numeración se bajó porque aún no es una versión estable.

### Publicar una versión

1. Sube una etiqueta con esa misma versión (`v0.9.1`). GitHub crea los cinco de ordenador y los deja en un borrador de *Releases*.
2. Añade los de móvil a mano.
3. `npm run release:sign`: baja los cinco del borrador, apunta su tamaño y su huella en `update.json`, lo firma y sube los dos archivos, `update.json` y `update.json.sig`. Necesita [`gh`](https://cli.github.com) con la sesión iniciada. Con `-- 0.9.1` firma otra versión, y con `-- --folder=dist`, los de una carpeta, sin tocar GitHub.
4. Revisa el borrador y publícalo. Si cambias un instalador después de firmar, hay que volver a firmar.

**La clave.** Ruster solo acepta versiones firmadas con ella. Se crea una vez, con `npm run release:key`:

- La privada queda en `~/.config/ruster-firma/actualizaciones.pem`, junto a la de Android (se cambia con `SIGNING_KEY_DIR`). **No va en Git ni en GitHub**, tampoco en sus *secrets*: guarda una copia en otro sitio y pásala en privado a quien vaya a publicar.
- La pública se apunta en `app/updates/public-key.txt`, que sí va en Git. Vale a partir de la primera versión que la lleve dentro.
- Para cambiarla, publica antes una versión, firmada con la vieja, que lleve las dos en ese archivo.

## Contribuir

- `main` es siempre la versión que funciona; en `develop` se junta lo nuevo.
- Cada cambio va en su rama, que sale de `develop` y vuelve a ella con un *pull request*.
- GitHub comprueba en cada *pull request* a `develop` o a `main` el formato, los tests, que Ruster se abra en Linux, Mac y Windows, y las pruebas E2E. No lo unas si algo está en rojo.
- Antes de subir nada: `npm run format`, `npm run lint` y `npm test`.
- Para pasarlo todo en GitHub en cualquier rama: *Actions* > *Tests* > *Run workflow*.
- No hay una rama por sistema: el código es el mismo para todos.
- Nunca subas perfiles, contraseñas ni claves de firma. Los instaladores van en *Releases*.

Para contar un fallo, abre una [incidencia](https://github.com/Rodrycode/Ruster/issues) con el sistema, la versión de Ruster (*Ajustes* > *Acerca de*), los pasos para repetirlo y, si se puede, una captura.

## Por hacer

**Probar**

- La 0.9.1 a fondo fuera de Linux, y Ruster en Windows 11 y en un Windows 7 real.
- Android en un móvil de verdad y iPhone por primera vez.
- Spotify y Netflix con cuentas con anuncios.

**Añadir**

- Firma de las aplicaciones, y la VMP de castLabs (cuenta gratuita EVS) para Netflix en Windows y Mac.
- Sincronizar las columnas entre equipos: hoy se llevan en un archivo.
- En los móviles: la página de inicio por columnas, bajar vídeos, listas de enlaces, torrents, Tor y el aviso de web rota.
- El control desde Claude fuera de Linux.

## Licencia

El código propio usa la [Mozilla Public License 2.0](LICENSE). Los componentes de terceros y sus licencias están en [`THIRD_PARTY_LICENSES.txt`](THIRD_PARTY_LICENSES.txt).

En las capturas se ve un artículo de [Wikipedia](https://es.wikipedia.org/wiki/Gallus_gallus_domesticus), con licencia CC BY-SA 4.0.
