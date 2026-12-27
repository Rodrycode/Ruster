# Historial

Los errores resueltos y lo nuevo de cada versión, con su incidencia. Las versiones anteriores están en [Releases](https://github.com/Rodrycode/Ruster/releases).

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

- El icono elegido se conserva al cerrar Ruster en Linux y Windows. En Mac, el Dock sigue enseñando el de siempre (#4).

### Se sabe que falla

- Fast Company e Inc. no dejan entrar. A un Chromium normal, desde la misma conexión, tampoco.
