# AlfilDePlata

Aplicación web para dar clases de ajedrez en línea. Los requisitos y el avance están en `docs/PLAN.md`: leerlo antes de empezar y actualizar el estado de cada punto.

## Tecnología y comandos

React, TypeScript y Vite; `chess.js` para las reglas y `react-chessboard` para el tablero. El servidor (Node.js con Socket.IO) llega en los puntos 2 y 3.

- `npm install`: instala las dependencias.
- `npm run dev`: abre la app en modo desarrollo.
- `npm test`: ejecuta las pruebas.
- `npm run build`: comprueba los tipos y genera la app en `dist/`.
- `npm run build:vista`: genera un solo HTML en `dist-vista/` para compartir una vista previa.

El fondo es blanco y los colores del club (variables en `src/estilos.css`) se usan solo en el banner y los botones; la excepción es el tablero, verde con veta de madera. El escudo original está en `recursos/`.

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
