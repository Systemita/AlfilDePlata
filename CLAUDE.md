# AlfilDePlata

Proyecto nuevo. La descripción, la tecnología y los comandos se añadirán aquí cuando estén definidos.

## Forma de trabajar

- Responder en español.
- Si hay dudas, preguntar siempre antes de continuar.
- Antes de empezar a construir una función nueva, confirmar que ya se han dado todos los requisitos.

## Trabajo en varios sitios

El proyecto se trabaja desde dos computadoras Windows y desde la nube. GitHub es el punto común.

- Al empezar: `git pull` para traer los últimos cambios.
- Al terminar: hacer commit y `git push`. Lo que no se sube no aparece en los otros sitios.
- Los comandos y scripts deben funcionar en Windows y en Linux (la nube usa Linux).
- Usar rutas relativas, nunca rutas propias de una computadora.
- Respetar mayúsculas y minúsculas en los nombres de archivo: Linux las distingue y Windows no.

## Claves y contraseñas

- Nunca subir contraseñas, claves ni archivos `.env`.
- Si hace falta una variable, documentar su nombre sin el valor en `.env.example`.

## Commits

- Los commits no llevan el nombre de Claude: ni como autor, ni en el mensaje (sin líneas `Co-Authored-By` ni enlaces a la sesión).
- Antes del primer commit en cada sitio, comprobar que `git config user.name` y `git config user.email` son los del dueño del proyecto.
