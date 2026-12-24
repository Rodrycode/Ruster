# Subir Ruster a GitHub (para Rodry)

Esta carpeta ya es un repositorio Git con su historial. Tiene dos ramas:

- `main`: la versión que funciona, de la que salen los instaladores.
- `desarrollo`: donde se prueban los cambios antes de pasarlos a `main`.

No hay una rama por sistema: Linux, Windows 10/11, Windows 7 y Mac salen del mismo código. Android y iPhone están en `movil/`.

## Subirlo la primera vez

1. Crea en GitHub un repositorio **vacío** (sin README ni licencia).
2. Dentro de esta carpeta, cambiando `USUARIO` por el tuyo:

```sh
git config user.name "Tu nombre"
git config user.email "tu correo"
git remote add origin https://github.com/USUARIO/ruster.git
git push -u origin main desarrollo --tags
```

GitHub pedirá entrar: lo más cómodo es instalar `gh` y ejecutar antes `gh auth login`.

3. Sube los instaladores, que están en `instaladores/`. GitHub no admite archivos de más de 100 MB dentro del repositorio, así que Git ignora esa carpeta y se publican en *Releases*:

```sh
gh release create v1.3.4 instaladores/Ruster-1.3.4-* --title "Ruster 1.3.4" --notes-file instaladores/LEEME.txt
```

También se puede hacer en la web: *Releases* > *Draft a new release*, elegir la etiqueta `v1.3.4` y arrastrar los archivos.

Antes de hacerlo público: el correo de PayPal de los donativos está en `app/paginas/inicio.html` y en las aplicaciones de `movil/`, y lo verá cualquiera.

## El día a día

```sh
git switch desarrollo && git pull      # empezar con lo último
git switch -c mi-cambio                # una rama para cada cambio
# ... cambiar, abrir con ./arrancar.sh y probar con pruebas/todo.sh light
git add -A && git commit -m "Qué cambia"
git push -u origin mi-cambio           # y en GitHub, abrir el pull request hacia desarrollo
```

Cómo preparar el equipo, probar y crear los instaladores está en `README.md`.
