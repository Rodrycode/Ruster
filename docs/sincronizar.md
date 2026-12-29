# Sincronizar entre equipos

Cómo se guarda y se junta lo de *Ajustes* > *Sincronizar*. Lo programa `app/sync/`:

| Archivo | Qué hace |
|---|---|
| `crypto.js` | La frase, la clave, y cerrar y abrir un archivo |
| `merge.js` | El estado y cómo se junta. Solo calcula: ni lee ni escribe |
| `content.js` | Qué se sincroniza, y cómo pasa de los datos al estado y al revés |
| `folder.js` | Leer y escribir en la carpeta común, sin fiarse de lo que haya y con un tiempo |
| `sync.js` | Las rondas, la carpeta, activarlo, unirse, dejarlo y las copias |
| `handlers.js` | Lo que pide Ajustes |

**Pendiente de que la revise otra persona.** La lista de lo que conviene mirar está al final.

## La carpeta

No hay servidor. El usuario elige una carpeta que se vea desde todos sus equipos (de la nube, de la red o de un disco) y dentro se crea `Ruster sincronizado`. Cada equipo escribe **solo su archivo**, `<16 cifras hexadecimales>.rus`, y lee los de los demás. Los que se llamen de otra forma, como las copias en conflicto que deja la nube, no se miran.

- Se escribe en un temporal de nombre al azar, creado nuevo, y se renombra: nadie lee medio archivo, y un enlace puesto en su sitio no hace escribir en otro.
- Solo se leen archivos normales, sin seguir enlaces y hasta 32 MB. Una tubería, un aparato o una carpeta con nombre de equipo no se abren.
- Nada de esto pasa en el hilo principal. Cada operación tiene 10 o 30 segundos; si no acaba, se avisa y no se empieza otra hasta que aquella termine.
- Si la carpeta de dentro no está, no se crea: sería escribir en un disco sin montar. Se avisa y se espera.
- Cada archivo lleva todo el estado que ese equipo conoce, también lo que le llegó de otros. Si un equipo desaparece, lo suyo sigue.
- En cada ronda se leen primero los equipos conocidos y luego hasta 20 desconocidos, al azar. Los que no se abren no se vuelven a intentar hasta que cambien.

## La frase

128 bits al azar y 16 de comprobación (los dos primeros bytes de `SHA-256("ruster frase" + secreto)`), escritos en ocho palabras de tres sílabas. Cada sílaba son 6 bits: una consonante de `bcdfgjklmnprstvz` y una vocal de `aeio`. Mayúsculas, tildes, espacios y guiones dan igual.

La genera Ruster; no se puede poner una propia. En cada equipo se guarda cifrada con el llavero, y sin llavero no se puede activar. **Si se pierde y no queda ningún equipo con ella, no se puede recuperar.**

## Un archivo, byte a byte

| Bytes | Qué |
|---|---|
| 8 | `RUSTSYNC` |
| 1 | Versión: 1 |
| 16 | Sal, al azar. Cambia con cada equipo y con cada frase |
| 12 | Nonce, al azar en cada escritura |
| N | Cifrado, con N múltiplo de 65 536 |
| 16 | Sello de GCM |

- **Clave**: `scrypt(secreto, sal, N=2^17, r=8, p=1)`, de 32 bytes. El coste es fijo en cada versión: no se lee del archivo.
- **Cifrado**: AES-256-GCM. Van autenticados los 37 primeros bytes y el nombre del archivo sin `.rus`. Un archivo tocado, cortado o con el nombre de otro equipo no se abre.
- **Nonce**: al azar y no una cuenta, porque una copia de seguridad devuelta repetiría la cuenta. Con 96 bits, una escritura cada 5 segundos durante diez años son unas 2^26: la probabilidad de repetir es de 2^-45.
- **Dentro**: 4 bytes con el largo, el JSON comprimido con gzip y ceros hasta completar.

El JSON lleva `nombre` del equipo, `n` (cuántas veces ha escrito), `t`, `testigo` (al azar; cada equipo recuerda sus 200 últimos, para notar que otro usa el mismo identificador), `grupo` y `estado`.

`grupo` es un secreto de 32 bytes que se crea al activar y no cambia con la frase. Con él se nombra cada cosa del estado: `HMAC-SHA256(grupo, [tipo, …])`. Así, de algo borrado queda solo un nombre que no dice qué era.

### Lo que se ve desde fuera

Quien pueda ver la carpeta sin la frase sabe que es de Ruster, cuántos equipos hay, a qué horas cambia cada uno y cuánto ocupa, de 64 en 64 KB. Puede borrar los archivos o devolver uno viejo, pero no leerlos ni cambiarlos. Si vuelve uno más viejo que el que ya se vio, se avisa. También puede estorbar: borrar siempre, o poner tantos archivos falsos que unir un equipo nuevo no encuentre el bueno.

Quien tenga la frase puede leer y escribir como un equipo más.

## El estado

Una lista de cosas, y cada una con campos:

```
[nombre, borrada, { campo: [valor, ms, vuelta, equipo] }]
```

| Tipo | Qué es | Campos |
|---|---|---|
| `c` | Columna | `tipo nombre icono color orden sitio` |
| `k` | Carpeta de marcadores | `nombre sitio` |
| `r` | Una página en una columna | `titulo propio t fija c solo m sitio` |
| `a` | Ajuste | `v` |
| `h` | Página del historial, solo si se activa | `titulo t n` |

Todas llevan además `_`, que dice qué es: el identificador, o la columna y la dirección.

**Juntar** es quedarse, campo a campo, con el momento mayor; de `borrada`, también el mayor; y quitar los campos que no sean posteriores a `borrada`. Con el mismo momento y distinto valor gana el texto mayor. Es conmutativo, asociativo y repetirlo no cambia nada, así que el orden en que lleguen los archivos da igual y uno viejo no deshace nada.

**El momento** no es solo la hora: `[ms, vuelta, equipo]` es siempre posterior a todo lo que ese equipo haya visto. Con el reloj atrasado se sube la vuelta. Un cambio hecho después de ver otro siempre le gana, diga lo que diga el reloj; la hora solo decide entre dos que no se habían visto.

**El sitio** en una lista es un texto en base 62, y entre dos siempre cabe otro. Al mover una página cambia solo el suyo.

### Qué ha cambiado aquí

En cada ronda se compara lo que hay con lo que había al acabar la anterior (`visto`), y solo la diferencia pasa al estado. Lo que estaba y ya no está es un borrado.

Para que perder los datos no parezca haberlo borrado todo, `datos.json` y el estado guardan la misma marca al azar, primero los datos. Si no casan, o el estado se ha perdido, `visto` se da por vacío y cambia el orden: primero se junta lo de todos, también el archivo propio, y después se añade lo de aquí que nadie conozca. Donde digan cosas distintas manda el grupo, y lo que otro borró después de ponerse aquí se da por borrado. Si lo de los demás no se puede leer, se espera.

### Decisiones

- Al unirse no se pierde nada de nadie. Donde los dos digan algo distinto, manda lo que ya había en el grupo. Las carpetas con el mismo nombre son la misma.
- Si un equipo borra una columna y otro añade a la vez una página en ella, la página pasa a Marcadores.
- Si uno borra algo y otro lo cambia sin haberlo visto, queda borrado.
- El historial con fecha de más de un día por delante de la de aquí no se pone hasta que llegue ese día: puede ser este reloj el que va mal.
- Mover la misma página a dos columnas a la vez la deja en las dos.

## Qué se sincroniza

- **Sí**: las columnas (nombre, icono, color, orden y páginas), los marcadores con sus carpetas y cómo se abre cada uno, el aspecto de la página de inicio, y estos ajustes: `buscador inicio restaurar formaAbrir barra tema tipoInicio ladoPestanas sinCookies patrocinados sinAnunciosMedios bloqueaTerceros`. De otro equipo solo se admiten los valores que Ruster conoce.
- **Si se pide**: el historial de los últimos 90 días, hasta 3000 páginas. Nunca lo privado ni las webs que abres siempre de incógnito o con Tor, y no mientras se borre al cerrar.
- **No**: los marcadores de las webs que abres siempre de incógnito o con Tor (se quedan donde están y los demás no los ven; si una ya se había sincronizado antes de entrar en la lista, los demás la conservan), contraseñas, passkeys, lo de *Tus datos*, la lista de lectura, cookies y sesiones, extensiones, permisos, webs sin escudo, carpetas y gestor de descargas, VPN, proxy, la lista de *Ajustes por web*, lo que puede hacer Claude, el tamaño de la ventana, el ancho de las columnas y lo fijado u oculto en Historial y Más visitado.

Para añadir un ajuste: una línea en `AJUSTES`, en `content.js`, con los valores que valen. Si cambia el formato o los campos, hay que subir `VERSION` en `crypto.js`: los Ruster anteriores avisan de que hay que actualizar y no tocan nada.

## Copias

- `sincronizar-antes.json`: columnas, marcadores y ajustes de antes de activarlo. *Volver a como estaba* los devuelve y apaga la sincronización en ese equipo.
- `sincronizar-borrado.json`: las páginas que han quitado otros equipos en el último día. Si pasan de 20 y del 30 % de lo que había, de golpe o poco a poco, se ofrece *Recuperar*: vuelven a su columna o carpeta en todos los equipos, sin quitar ni cambiar nada de lo que haya.

## Quitar un equipo y cambiar la frase

Quitar un equipo borra su archivo, no lo que ese equipo ya copió. Si sigue encendido y conoce la frase, vuelve a aparecer. Para que no pueda leer nada más hay que cambiar la frase: este equipo pasa a cifrar con la nueva, y los demás no lo leen, ni él a ellos, hasta que se escriba en cada uno. Lo que ya estuviera en la carpeta con la frase vieja, o en las versiones que guarde la nube, se sigue pudiendo leer con ella.

## Qué conviene revisar

1. `crypto.js`: el uso de scrypt y GCM, qué va autenticado, el nonce y que nada se use antes de comprobar el sello.
2. `folder.js`: que nada de lo que haya en la carpeta haga leer o escribir fuera de ella, ni pare Ruster.
3. `merge.js`: que `uneCosa` sea de verdad conmutativa, asociativa e idempotente, y que `mete` no deje pasar nada raro.
4. `sync.js`: el orden en `guarda` y en `escribe` si se corta la luz en cualquier punto, y las condiciones en las que `visto` se da por vacío. Es donde un fallo podría borrar datos.
5. `cambiaFrase`, `ponFrase` y `quitaEquipo`, y si lo que se explica al usuario es verdad.
6. La lista de ajustes, y lo que se filtra por el tamaño y las horas. Se comprime antes de cifrar: el tamaño se redondea a 64 KB.
