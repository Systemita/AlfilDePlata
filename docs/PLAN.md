# Plan de trabajo

Aplicación web para dar clases de ajedrez en línea del club Alfil de Plata (Soná, 2025). Profesor y estudiantes entran desde el navegador, en teléfono, tableta o computadora. La voz va por otra plataforma.

Se trabaja punto por punto: el dueño prueba cada avance, pide cambios y solo se sigue cuando lo aprueba.

| # | Punto | Estado |
|---|---|---|
| 1 | Base y diseño: entrada, colores y tablero | Hecho |
| 2 | Acceso con nombre y contraseña, entrada del profesor | Hecho |
| 3 | Tablero compartido en vivo y publicación en internet | Hecho |
| 4 | Levantar la mano y permiso para mover | Hecho |
| 5 | Avatares graciosos de piezas | Por aprobar |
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

**Avatares**
- 12 dibujos propios en `src/assets/avatares/`, con su lista en `compartido/avatares.ts`. Se eligen en la entrada; si no, toca uno al azar. Se pueden repetir.
- El dispositivo recuerda el nombre y el avatar, nunca la contraseña.
- Se ven en la lista del profesor, en el aviso de turno, en el banner y entre compañeros. El profesor lleva el alfil del escudo.

**Tablero de la clase**
- Todos ven el mismo tablero al instante. Quien llega tarde ve la posición actual.
- Deshacer y reiniciar son solo del profesor. Cada quien gira su propio tablero.
- El profesor dibuja flechas y marca casillas que ven todos; se borran con la siguiente jugada.
- El estudiante levanta la mano y el profesor le da permiso con un clic. Dura 30 segundos (`SEGUNDOS_PERMISO` en `compartido/ajustes.ts`) y el profesor puede sumar tiempo o quitarlo.
- Con permiso hace todas las jugadas que quiera, con blancas y negras. Solo mueve un estudiante a la vez, y el profesor siempre puede mover.
- Las manos se ordenan por llegada. También se puede dar permiso a quien no la levantó.
- Una jugada ilegal del estudiante se marca en rojo, para su tiempo y bloquea el tablero hasta que el profesor la deshace. No se le muestran las casillas posibles, para que piense.

**Problemas**
- El profesor pone la posición en FEN y las jugadas correctas. Hay temas: mate en 1, clavada, ataque doble, etc.
- El profesor elige el modo: *entre todos* (mismo tablero, levantando la mano) o *contrarreloj* (un tablero para cada estudiante y tabla de los más rápidos).
- Más adelante: "rey de los problemas".

**VS**
- Hasta dos partidas a la vez, ambas visibles en la pantalla del profesor. Solo mueven los dos jugadores y el profesor.
- Reglas completas y reloj programado por el profesor.
- Se permite hacer una jugada ilegal: se para el reloj y se bloquea el tablero, menos para el profesor, que elige entre sumar tiempo, perdonar o finalizar. Finalizar solo está disponible desde la segunda ilegal.

## Alojamiento

Render, configurado en `render.yaml`. Plan gratis durante las pruebas: se duerme sin uso y no conserva archivos, así que las contraseñas cambiadas vuelven a las iniciales al reiniciar. Para las clases reales hace falta un plan de pago con disco y la variable `CARPETA_DATOS` apuntando a ese disco.

Cada subida a `main` vuelve a publicar la app y corta la clase un momento: no subir cambios durante una clase.

## Supuestos por confirmar al llegar a cada punto

- Contrarreloj: el profesor pone el límite, el reloj empieza a la vez para todos, se puede reintentar y la tabla muestra tiempo y errores.
- VS: el tiempo extra es para el rival (2 minutos, en una variable) y las ilegales se cuentan por jugador.
- VS: cada observador elige qué partida mirar.
