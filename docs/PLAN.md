# Plan de trabajo

Aplicación web para dar clases de ajedrez en línea del club Alfil de Plata (Soná, 2025). Profesor y estudiantes entran desde el navegador, en teléfono, tableta o computadora. La voz va por otra plataforma.

Se trabaja punto por punto: el dueño prueba cada avance, pide cambios y solo se sigue cuando lo aprueba.

| # | Punto | Estado |
|---|---|---|
| 1 | Base y diseño: entrada, colores y tablero | Hecho |
| 2 | Acceso con nombre y contraseña, entrada del profesor | Hecho |
| 3 | Tablero compartido en vivo y publicación en internet | Hecho |
| 4 | Levantar la mano y permiso para mover | Hecho |
| 5 | Avatares graciosos de piezas | Hecho |
| 6 | Modo problemas: entre todos y contrarreloj | Hecho |
| 7 | Modo VS con reglas completas y reloj | Por aprobar |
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
- El profesor pega el FEN y pulsa «Agregar movimiento»: hace en el tablero la jugada correcta y la respuesta del rival, tantas veces como quiera. Cada problema lleva un tema.
- Puede dejar varios listos y habilitarlos después. No se guardan: los prepara en cada clase y duran mientras el servidor siga encendido.
- Con «Avisar a la clase», los estudiantes ven el tablero en su posición inicial, oscurecido, con «Preparando problema» en grande en el centro.
- Solo vale la jugada indicada. Con cualquier otra, aunque sea legal o dé mate, sale una X debajo del tablero y la pieza regresa. Al preparar, se avisa al profesor si hay otro mate.
- La solución nunca se envía a los estudiantes hasta que el profesor la muestra.
- *Entre todos*: mismo tablero, levantando la mano; todos ven la X. Se puede reintentar mientras dure el permiso.
- *Contrarreloj*: un tablero para cada uno y el tiempo que ponga el profesor. Quien llega tarde juega con lo que quede. Termina al acabarse el tiempo, al resolverlo todos o cuando lo decide el profesor. La tabla ordena por tiempo; los estudiantes la ven al final.
- Más adelante: "rey de los problemas", con este mismo sistema. Faltan sus reglas.

**VS**
- Juega toda la clase a la vez, con el mismo reloj para todos: minutos por jugador y segundos por jugada.
- Emparejamiento al azar, a mano o híbrido (unas parejas a mano y el resto sorteado). Las blancas siempre se sortean. El sorteo evita repetir rival y descanso.
- *Lobby*: están quien queda sin pareja, quien llega con la ronda empezada (espera a la siguiente) y quienes van terminando. Solo miran: partidas de dos en dos, con adelante y atrás.
- El profesor ve las partidas igual y abre una con un clic: pausar, deshacer, dibujar (solo en pausa, para no ayudar a nadie), corregir relojes y terminar. Puede pausar todas.
- *Jugada ilegal*: se para el reloj y la pantalla del profesor salta sola a esa partida. Elige sumar tiempo al rival (2 minutos, se puede cambiar), perdonar (no cuenta) o finalizar (desde la segunda). Si hay otra mientras tanto, ese tablero se pone gris con un aviso y se atiende con «Siguiente tablero».
- Los jugadores pueden rendirse y pedir tablas.
- Si se acaba el tiempo pierde ese jugador, salvo que al rival solo le quede el rey: tablas.
- Si un jugador pierde la conexión, su reloj sigue y el profesor lo ve.
- Al terminar todas, la clase ve los resultados y el profesor elige «Nueva ronda» o «Volver a la clase».

## Alojamiento

Render, configurado en `render.yaml`. Plan gratis durante las pruebas: se duerme sin uso y no conserva archivos, así que las contraseñas cambiadas vuelven a las iniciales al reiniciar. Para las clases reales hace falta un plan de pago con disco y la variable `CARPETA_DATOS` apuntando a ese disco.

Cada subida a `main` vuelve a publicar la app y corta la clase un momento: no subir cambios durante una clase.

## Supuestos por confirmar al llegar a cada punto

Ninguno por ahora.
