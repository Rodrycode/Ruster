# Historial

Los errores resueltos y lo nuevo de cada versión, con su incidencia. Las versiones anteriores están en [Releases](https://github.com/Rodrycode/Ruster/releases).

## 0.9.1

- **Las pestañas en las que trabaja Claude van en un grupo amarillo «Claude»**, como en Chrome: con ⏳ mientras trabaja y ✅ al terminar (#165).
- **Ajustes por web**, en lugar de *Acceso privado*: en cada web eliges si se abre normal, de incógnito o con Tor, y si lleva escudo. Con categorías nuevas ya hechas, como televisión, música, trabajo o bancos. Tu lista sigue como la tenías (#172).
- **Rechazar las cookies de Google y YouTube** sin preguntar, antes de entrar. Se apaga en *Ajustes* > *Escudo*. YouTube Music se quedaba en blanco la primera vez por ese aviso (#171).

### Windows 7 y 8

- **Webs que echaban a Ruster por antiguo**: ya dejan entrar Spotify, Slack, Notion, Figma, Zalando e iCloud, y dejan de fallar Grok, Replit, GitHub, Proton, Autodesk y el Washington Post. No es una lista de webs: se han encendido funciones que el motor traía apagadas, se han añadido las que le faltaban y se presenta con el número de los demás Ruster (#169). Compatible no es lo mismo que seguro: este motor sigue sin recibir parches.
- Salía una ventana de error, y Ruster se quedaba parado, al pasar por muchas webs que redirigen a otra dirección (#170).
- Los botones de minimizar, maximizar y cerrar salían en negro y parpadeaban (#166).

## 0.9.0

La actualización más grande hasta ahora: Ruster habla inglés, traduce páginas y pone subtítulos sin mandar nada a nadie, enseña dos webs a la vez, tiene perfiles y se sincroniza entre tus equipos.

### Lo más importante

- **Ruster en inglés**, además de en español. La primera vez coge el de tu sistema, y se cambia en *Ajustes* > *General* > *Idioma*. Quien ya lo usaba sigue en español (#92).
- **Traducir páginas** en tu equipo, sin mandar el texto a nadie: con el botón que sale en la barra si la página está en otro idioma, o con el botón derecho sobre un texto. Desde más de 50 idiomas; cada uno se baja la primera vez (#102).
- **Dos webs a la vez**, una al lado de la otra: con el botón derecho en una pestaña, *Ver al lado*, o en un enlace, *Abrir enlace al lado*. Cada una lleva su nombre encima, y la que usas va en azul: la barra, el candado y el escudo son siempre los suyos. Se reparte el sitio arrastrando y se recuerda al volver a abrir (#147).
- **Perfiles**: trabajo, personal o lo que haga falta, cada uno con sus cuentas, historial, marcadores, contraseñas, extensiones y ajustes. En *Ajustes* > *Perfiles*. Si no creas ninguno, todo sigue igual (#105).
- **Sincronizar** columnas, marcadores y ajustes entre tus equipos por una carpeta común, cifrado y sin servidor. En *Ajustes* > *Sincronizar*. El historial, solo si lo pides; las contraseñas y las passkeys, nunca (#106).
- **Subtítulos automáticos** en cualquier vídeo o sonido, reconociendo la voz en tu equipo: con el botón derecho sobre el vídeo o en el menú. En español, inglés y alemán; se bajan la primera vez y no salen con vídeo protegido (#153).
- Antiphishing: Ruster avisa de las webs que imitan a tu banco o a otra web, de las denunciadas y de las que piden la contraseña de otra, las palabras de una cartera o que pegues una orden. Se decide en tu equipo, sin mandar a nadie lo que visitas (#161, #93).

### Seguridad y privacidad

- **Repaso de seguridad** de todo Ruster: contraseñas, extensiones, VPN, páginas internas, vídeos y archivos bajados. Conviene actualizar cuanto antes.
- **Solo HTTPS**: cualquier dirección `http` se prueba antes cifrada, también en los enlaces y de incógnito. Si la web no puede, se abre igual y la barra dice «No cifrada»; en *Ajustes* > *Seguridad* se puede pedir que pregunte antes (#94).
- **Borrar los datos de una web**, sin cerrar la sesión en las demás: desde el escudo o en *Ajustes* > *Privacidad* (#96).
- **Borrar al cerrar** el historial, las cookies o los archivos temporales, menos en las webs que digas (#96).
- **Bloquear las cookies de terceros**, si se quiere. Vale para todas las webs, sin excepciones (#96).
- Al borrar las cookies se perdía también lo que guardaban las extensiones (#96).
- **Correos y webs con órdenes escondidas para la IA**: Claude ya no lee lo que tú no ves, y para enviar, pagar, borrar o llevar datos de una web a otra te pregunta Ruster (#142).
- La primera vez que Claude quiera usar el navegador, Ruster te lo pregunta (#158).
- El programa que baja los vídeos (yt-dlp) solo se actualiza si la versión nueva la firman sus autores (#159).
- Al publicar: las piezas de fuera van fijadas por su huella, también FFmpeg, y solo se firma lo que salió de la compilación (#156).

### Contraseñas, passkeys y tus datos

- **Contraseñas**: buscar, ver, editar, añadir a mano y exportar. Antes de enseñar una, el equipo pregunta quién eres: tu clave en Linux, Touch ID o la clave en Mac y Windows Hello en Windows. Si una web tiene varias cuentas, eliges; y al registrarte, Ruster propone una segura (#95).
- **Contraseñas filtradas**: si lo enciendes en *Contraseñas*, Ruster te dice cuáles han salido en una filtración, sin mandar a nadie la contraseña ni la web (#146).
- **Passkeys en este equipo**, en Linux y Mac: se guardan aquí, cifradas, y se usan con un PIN. Sin móvil, sin llave USB y sin cuenta en ningún sitio. Se ven y se borran en *Contraseñas* (#130).
- **Entrar con el móvil y un código QR**: preparado, pero aún no sale. Se encenderá cuando el motor de Ruster lo ofrezca, y el equipo tendrá que tener Bluetooth 4.0 o más (#120).
- **Tus datos**: guarda nombre, correo, teléfono y dirección, cifrados, y rellena con ellos los formularios. La web no recibe nada hasta que eliges, y solo se rellena lo que se ve (#104).

### Pestañas y ventanas

- **Dormir pestañas**: las que llevan dos horas sin verse dejan de gastar memoria y vuelven donde estaban al entrar en ellas. Con 20 pestañas de prueba, de 1.750 MB a 345. No se duerme lo que suena, una llamada, una descarga ni algo a medio escribir. Se cambia en *Ajustes* > *General* (#98).
- **Fijar pestañas**: pequeñas, delante y siempre ahí al abrir Ruster (#97).
- **Grupos de pestañas**, con nombre y color. Se pliegan, se ordenan arrastrando y se llevan a otra ventana (#97).
- **Seguir donde lo dejé** vuelve a poner cada ventana en su sitio, con sus pestañas. Antes acababan todas en una (#97).
- **Barra de direcciones**: encuentra también las pestañas abiertas y te lleva a ellas, y con `Ctrl+Mayús+A` salen todas. En *Ajustes* > *Búsqueda y descargas* puedes añadir buscadores con su atajo; ya vienen Wikipedia (`w gato`) y YouTube (`y gato`) (#99).
- Al arrastrar deprisa una pestaña, a veces se quedaba a medias (#97).
- Administrador de tareas: cuánta memoria y procesador gasta cada pestaña, las extensiones y Ruster, y cerrar la que sobre. En el menú o con Mayús+Esc (#151).

### Leer, guardar y compartir

- **Modo lectura**: el artículo limpio, con la letra, el ancho y los colores que quieras. Con el botón que sale en la barra o con `Alt+R`. Al imprimir y al guardar como PDF sale así (#101).
- **Leer en voz alta** un artículo o lo que selecciones, con el botón derecho o desde el menú. Con las voces de tu equipo: nada sale de él (#148).
- **Lista de lectura**: guarda una página con un clic y léela después. Los artículos, también sin conexión. En incógnito y Tor no se guarda nada (#149).
- **Escribir, subrayar, dibujar y firmar en los PDF**: con el lápiz y la «T» del visor, o desde el menú. Se guarda una copia y el original no se toca. La firma es un dibujo, no una firma digital (#152).
- **Captura de la página**: lo que se ve, un trozo o entera, de arriba abajo. En el menú o con `Ctrl+Mayús+S`, para copiarla o guardarla (#103).
- Código QR de cualquier página o enlace, para abrirlo en el móvil: con el botón derecho en la página, en un enlace o en la barra de direcciones. Se hace en el equipo, sin pasar por ninguna web (#150).
- **Buscar con una imagen** en Google Lens, Bing, TinEye o Yandex, con el botón derecho (#154).
- **Marcadores**: sin nombre, en la barra se ve solo su icono; y cada uno puede abrirse de incógnito o con Tor. Con el inicio tradicional, la estrella guarda directamente en *Marcadores* (#125).

### Vídeo y aparatos

- **Vídeo flotante**: saca un vídeo a una ventana pequeña, siempre encima. Con su botón de la barra o con el botón derecho sobre el vídeo, aunque la web lo tape o lo prohíba (#100).
- **Enviar un vídeo a la tele** (Chromecast y teles con Google Cast), desde el menú o con el botón derecho. La red se mira solo al pedirlo; con VPN avisa antes, y con Tor no se puede. Probado con una tele de mentira, falta una de verdad (#155).
- **Aparatos USB, HID y puertos serie**: al pedirlos una web sale la lista para elegir uno, y solo puede usar ese. Se quitan en *Ajustes* > *Privacidad* (#107).

### VPN

- **Si una web no admite la VPN**, Ruster lo dice y ofrece probar otra salida del mismo país. También avisa si la página puede verse a medias o si YouTube no va a enseñar los comentarios (#134, #128).
- La VPN recuerda, solo en tu equipo, qué webs la rechazan y con qué país entraron, y te lo ofrece la próxima vez (#145).
- Con la VPN gratuita, una dirección escrita sin `https://` ya no se abre sola sin cifrar: antes te lo pregunta (#135).
- **Con la VPN encendida**, al abrir Ruster salían por la conexión normal la comprobación de Widevine y los diccionarios del corrector, las dos a Google. Ahora esperan a la VPN y van por ella (#132).
- La VPN gratuita a veces se quedaba en el 4 % y no conectaba nunca. Ahora prueba por otro camino a los 20 segundos (#141).

### Arreglado

- JSFiddle ya no tapa la página pidiendo que quites el bloqueador (#137).
- Algunas webs que usan WebAssembly cerraban la pestaña, como eBay al comprobar que no eres un robot (#136).

## 0.8.3

### Nuevo

- **VPN para todo Ruster**, también en las ventanas normales: un país por la red Tor o una VPN tuya, de WireGuard o SOCKS5. Se recuerda al volver a abrir, y el botón *VPN* de la barra dice si está encendida (#111).

### Passkeys

- En Linux y Mac, las webs que piden una passkey se quedaban esperando sin decir nada. Ahora Ruster dice qué hacer, deja cancelar y pregunta la cuenta si la llave tiene varias. Con el móvil y un código QR aún no se puede (#108, #120).

### Extensiones

- **Las de quitar anuncios ya no se instalan**: Ruster lo hace con su escudo, y lo dice. Las que ya estuvieran puestas se quedan (#116).
- **Panel lateral, capturas, descargas, atajos de teclado** y entrar con la cuenta de una web (#115).
- Una extensión podía cerrar Ruster entero (#112).
- Muchas no arrancaban, como 1Password, NordPass o Video Download Helper (#113).
- No se enteraban de los errores y mezclaban sus ajustes. Los que ya tuvieran se conservan (#114).
- La ficha de una VPN dice que no protege: antes prometía cambiar la conexión (#114).

## 0.8.2

- En Mac, Ruster bajaba la versión nueva, pero no podía instalarla: «No se ha podido preparar la versión nueva». El fallo estaba en el `.dmg`, así que la 0.8.0 y la 0.8.1 ya pueden instalar esta.
- En Linux, se caía al abrir un enlace desde Discord (#89).

## 0.8.1

### Nuevo

- **Aprende cómo presentarse.** Si una web rechaza a Ruster, prueba con otro nombre una sola vez y recuerda lo que funciona (#57).
- **Navegar desde otro país**, gratis y sin cuenta, por la red Tor. *Ajustes* > *Seguridad* trae una lista que se comprueba, se ordena y quita los países que no responden (#80).
- **Cómo se abre Ruster**: normal, de incógnito o con Tor. En *Ajustes* > *General*; si no se toca, normal (#81).
- **Ventanas con Tor**: nueva identidad, nuevo circuito, páginas siempre cifradas y un título que no dice qué web se ve (#84).

### Que no lo tomen por un robot

- Turnstile, el captcha de Cloudflare, daba el error 600010 y no dejaba enviar formularios. Se le decía Electron (#59).
- The Times, Bloomberg, el Museo del Prado y otras no dejaban entrar. Faltaban las cabeceras `Sec-CH-UA`, y la versión de Chrome iba entera (#65).
- Los detectores veían que Ruster había cambiado funciones del navegador, sobre todo por el aviso de privacidad (#73).
- La cabecera decía unos idiomas y la página otros, con alguno repetido (#74).
- Cámara, micrófono, ubicación y avisos salían como denegados sin haber preguntado (#75).
- El aprendizaje podía recargar un formulario a medio escribir y borrarlo (#76).

### Escudo

- Páginas que no dejaban bajar, por la cabecera fija (#61), por una franja promocional o al abrirlas en una pestaña de fondo (#69).
- El reproductor de vídeo de algunas webs daba errores y arrancaba tarde (#63).
- No se veían los tuits ni lo de Facebook dentro de las noticias. Ahora X y Facebook saben que se ha abierto ese artículo (#67).
- Una ventana de publicidad vacía dejaba la página a oscuras (#71).

### Aplicación

- El icono elegido se conserva al cerrar Ruster, también en el Dock de Mac (#4).

### Se sabe que falla

- Fast Company e Inc. no dejan entrar. A un Chromium normal, desde la misma conexión, tampoco.
