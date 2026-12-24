# Plan de trabajo

Aplicación web para dar clases de ajedrez en línea del club Alfil de Plata (Soná, 2025). Profesor y estudiantes entran desde el navegador, en teléfono, tableta o computadora. La voz va por otra plataforma.

Se trabaja punto por punto: el dueño prueba cada avance, pide cambios y solo se sigue cuando lo aprueba.

| # | Punto | Estado |
|---|---|---|
| 1 | Base y diseño: entrada, colores y tablero | Hecho |
| 2 | Acceso con nombre y contraseña, entrada del profesor | Por aprobar |
| 3 | Tablero compartido en vivo y publicación en internet | Pendiente |
| 4 | Levantar la mano y permiso para mover | Pendiente |
| 5 | Avatares graciosos de piezas | Pendiente |
| 6 | Modo problemas: entre todos y contrarreloj | Pendiente |
| 7 | Modo VS con reglas completas y reloj | Pendiente |
| 8 | Revisión final y clase de prueba | Pendiente |

## Requisitos acordados

**Acceso**
- El estudiante escribe un nombre cualquiera y la contraseña de la clase, que el profesor puede cambiar. No hay salas.
- El profesor da tres clics seguidos en el escudo y llega a una página que pide la contraseña de admin. El servidor comprueba las contraseñas.
- Si el nombre ya está en uso, se avisa para que agregue la inicial del apellido.
- Al cambiar la contraseña de la clase, los que están dentro siguen; los nuevos usan la nueva.
- El profesor puede sacar a un estudiante y cambiar la contraseña de admin.
- La página del profesor es distinta a la del estudiante y tiene los botones de las herramientas.

**Tablero de la clase**
- Todos ven el mismo tablero al instante.
- El estudiante levanta la mano y el profesor le da permiso con un clic. Dura 30 segundos, en una variable fácil de cambiar.

**Problemas**
- El profesor pone la posición en FEN y las jugadas correctas. Hay temas: mate en 1, clavada, ataque doble, etc.
- El profesor elige el modo: *entre todos* (mismo tablero, levantando la mano) o *contrarreloj* (un tablero para cada estudiante y tabla de los más rápidos).
- Más adelante: "rey de los problemas".

**VS**
- Hasta dos partidas a la vez, ambas visibles en la pantalla del profesor. Solo mueven los dos jugadores y el profesor.
- Reglas completas y reloj programado por el profesor.
- Se permite hacer una jugada ilegal: se para el reloj y se bloquea el tablero, menos para el profesor, que elige entre sumar tiempo, perdonar o finalizar. Finalizar solo está disponible desde la segunda ilegal.

## Para tener en cuenta en el punto 3

- El alojamiento debe conservar la carpeta `datos/` entre reinicios; si no, se pierden los cambios de contraseña.
- Detrás de un proxy, el límite de intentos (`servidor/intentos.ts`) debe usar la dirección real del visitante.

## Supuestos por confirmar al llegar a cada punto

- Tablero de la clase: las jugadas ilegales se marcan en rojo y el profesor puede deshacerlas.
- Contrarreloj: el profesor pone el límite, el reloj empieza a la vez para todos, se puede reintentar y la tabla muestra tiempo y errores.
- VS: el tiempo extra es para el rival (2 minutos, en una variable) y las ilegales se cuentan por jugador.
- VS: cada observador elige qué partida mirar.
