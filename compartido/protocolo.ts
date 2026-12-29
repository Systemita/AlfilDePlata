// Mensajes entre el navegador y el servidor.

import type { IdAvatar } from './avatares.ts';

export const LARGO_MAXIMO_NOMBRE = 20;
export const LARGO_MAXIMO_CLAVE = 100;
export const LARGO_MINIMO_CLAVE = { clase: 4, admin: 8 } as const;

export type CualClave = 'clase' | 'admin';

/** Lo que cada estudiante ve de sus compañeros: sin el id, que solo usa el profesor. */
export type Companero = Omit<Estudiante, 'id'>;

export interface Estudiante {
  id: string;
  nombre: string;
  avatar: IdAvatar;
  conectado: boolean;
  mano: boolean;
  /** Tiene permiso para mover. */
  mueve: boolean;
}

/** Quién tiene permiso para mover, como lo ve cada pantalla. */
export interface TurnoVisible {
  nombre: string;
  avatar: IdAvatar;
  esTuyo: boolean;
  restanteMs: number;
  pausado: boolean;
}

export type PiezaCoronacion = 'q' | 'r' | 'b' | 'n';

export interface Jugada {
  desde: string;
  hasta: string;
  corona?: PiezaCoronacion;
}

export interface Flecha {
  desde: string;
  hasta: string;
}

/** Dibujos del profesor sobre el tablero. */
export interface Marcas {
  flechas: Flecha[];
  casillas: string[];
}

export interface EstadoTablero {
  jugadas: Jugada[];
  marcas: Marcas;
  /** Jugada ilegal a la vista, hasta que el profesor la deshaga. */
  ilegal: Jugada | null;
}

export const SIN_MARCAS: Marcas = { flechas: [], casillas: [] };
export const TABLERO_INICIAL: EstadoTablero = { jugadas: [], marcas: SIN_MARCAS, ilegal: null };
export const MAXIMO_FLECHAS = 40;

/** Solo lo ve el profesor: las jugadas son la solución, alternando la correcta y la respuesta del rival. */
export interface Problema {
  id: string;
  tema: string;
  fen: string;
  jugadas: Jugada[];
  usado: boolean;
}

export type ModoProblema = 'todos' | 'contrarreloj';

export interface FilaTabla {
  nombre: string;
  avatar: IdAvatar;
  /** Jugadas correctas hechas. */
  aciertos: number;
  errores: number;
  /** Lo que tardó en resolverlo; null si no lo ha resuelto. */
  tiempoMs: number | null;
}

/** Un problema en marcha, como lo ve cada pantalla. */
export interface RondaVisible {
  /** Cambia con cada problema habilitado. */
  numero: number;
  modo: ModoProblema;
  tema: string;
  fen: string;
  /** Jugadas ya hechas en el tablero de esta pantalla. */
  jugadas: Jugada[];
  errores: number;
  /** El último intento, si fue incorrecto. */
  fallo: { quien: string; jugada: string } | null;
  resuelto: boolean;
  terminado: boolean;
  conSolucion: boolean;
  /** Solo en contrarreloj. */
  restanteMs: number | null;
  /** En contrarreloj: el profesor la ve siempre; los estudiantes, al terminar. */
  tabla: FilaTabla[] | null;
  /** Cuántas jugadas correctas hay que hacer. */
  porHacer: number;
}

export type EstadoProblema = 'preparando' | RondaVisible | null;

export type PeticionProblema =
  | { tipo: 'prepararProblema'; preparando: boolean }
  /** Con `id` reemplaza uno ya guardado. */
  | { tipo: 'guardarProblema'; id?: string; tema: string; fen: string; jugadas: Jugada[] }
  | { tipo: 'borrarProblema'; id: string }
  | { tipo: 'habilitarProblema'; id: string; modo: ModoProblema; minutos: number }
  | { tipo: 'terminarProblema' }
  | { tipo: 'mostrarSolucion' }
  | { tipo: 'cerrarProblema' };

export type Color = 'w' | 'b';
export type Puntos = '1-0' | '0-1' | '½-½';

export interface JugadorVisible {
  nombre: string;
  avatar: IdAvatar;
  conectado: boolean;
  /** Tiempo que le quedaba al enviar el aviso. */
  restanteMs: number;
  /** Jugadas ilegales que cuentan: las perdonadas no. */
  ilegales: number;
}

export interface PartidaVisible {
  id: string;
  jugadores: Record<Color, JugadorVisible>;
  tablero: EstadoTablero;
  /** De quién corre el reloj; null si está parado. */
  corre: Color | null;
  pausada: boolean;
  /** Quién pidió tablas y espera respuesta. */
  pideTablas: Color | null;
  resultado: { puntos: Puntos; motivo: string } | null;
}

export interface VersusVisible {
  /** Cambia con cada ronda. */
  numero: number;
  partidas: string[];
  /** La partida que juega o jugó quien mira. */
  mia: { id: string; color: Color } | null;
  /** Partidas con una jugada ilegal por resolver, en orden de llegada. */
  ilegales: string[];
  /** De esas, la que el profesor está atendiendo. */
  atendiendo: string | null;
  terminada: boolean;
}

export type AccionPartida =
  | { tipo: 'pausar'; pausada: boolean }
  | { tipo: 'reloj'; color: Color; segundos: number }
  | { tipo: 'ilegal'; decision: 'tiempo' | 'perdonar' | 'finalizar'; segundos: number }
  | { tipo: 'terminar'; puntos: Puntos }
  | { tipo: 'mover'; jugada: Jugada; numero: number }
  | { tipo: 'deshacer' }
  | { tipo: 'marcar'; marcas: Marcas };

/** Las del profesor. */
export type PeticionVersus =
  | {
      tipo: 'empezarVersus';
      /** Parejas hechas a mano, por id de estudiante. */
      parejas: [string, string][];
      /** Si los demás se emparejan al azar o esperan en el Lobby. */
      sortearResto: boolean;
      minutos: number;
      segundos: number;
    }
  | { tipo: 'cerrarVersus' }
  | { tipo: 'pausarTodas'; pausadas: boolean }
  | { tipo: 'atender'; id: string }
  | { tipo: 'dirigirPartida'; id: string; accion: AccionPartida };

/** Las de cada jugador, siempre sobre su propia partida. */
export type PeticionJugador =
  | { tipo: 'jugar'; jugada: Jugada; numero: number }
  | { tipo: 'rendirse' }
  | { tipo: 'tablas'; que: 'pedir' | 'aceptar' | 'rechazar' };

/** Peticiones que cambian el tablero de la clase. */
export type PeticionTablero =
  /** `numero` es cuántas jugadas había al mover: evita mover sobre una posición que ya cambió. */
  | { tipo: 'mover'; jugada: Jugada; numero: number }
  | { tipo: 'deshacer' }
  | { tipo: 'reiniciar' }
  | { tipo: 'marcar'; marcas: Marcas };

export type Peticion =
  | PeticionTablero
  | { tipo: 'entrar'; nombre: string; clave: string; avatar?: IdAvatar }
  | { tipo: 'entrarProfesor'; clave: string }
  | { tipo: 'reanudar'; pase: string }
  | { tipo: 'salir' }
  | PeticionProblema
  | PeticionVersus
  | PeticionJugador
  /** `numero` es cuántas jugadas había al mover. */
  | { tipo: 'resolver'; jugada: Jugada; numero: number }
  | { tipo: 'mano'; levantada: boolean }
  | { tipo: 'darPermiso'; id: string }
  | { tipo: 'quitarPermiso' }
  | { tipo: 'masTiempo' }
  | { tipo: 'sacar'; id: string }
  | { tipo: 'cambiarClave'; cual: CualClave; actual?: string; nueva: string };

export type Sesion = { papel: 'estudiante'; nombre: string; avatar: IdAvatar; pase: string } | { papel: 'profesor'; pase: string };

export type Respuesta = { ok: true; sesion?: Sesion; id?: string } | { ok: false; error: string };

export type Aviso =
  | { tipo: 'estudiantes'; lista: Estudiante[] }
  | { tipo: 'companeros'; lista: Companero[] }
  | { tipo: 'tablero'; tablero: EstadoTablero }
  | { tipo: 'problema'; problema: EstadoProblema }
  | { tipo: 'problemas'; lista: Problema[] }
  | { tipo: 'versus'; versus: VersusVisible | null }
  | { tipo: 'partida'; partida: PartidaVisible }
  | { tipo: 'turno'; turno: TurnoVisible | null }
  | { tipo: 'mano'; levantada: boolean }
  /** La sesión terminó por decisión del servidor. */
  | { tipo: 'fuera'; motivo: string };
