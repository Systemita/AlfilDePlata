// Mensajes entre el navegador y el servidor.

export const LARGO_MAXIMO_NOMBRE = 20;
export const LARGO_MAXIMO_CLAVE = 100;
export const LARGO_MINIMO_CLAVE = { clase: 4, admin: 8 } as const;

export type CualClave = 'clase' | 'admin';

export interface Estudiante {
  id: string;
  nombre: string;
  conectado: boolean;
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
}

export const SIN_MARCAS: Marcas = { flechas: [], casillas: [] };
export const TABLERO_INICIAL: EstadoTablero = { jugadas: [], marcas: SIN_MARCAS };
export const MAXIMO_FLECHAS = 40;

/** Peticiones que cambian el tablero de la clase. */
export type PeticionTablero =
  /** `numero` es cuántas jugadas había al mover: evita mover sobre una posición que ya cambió. */
  | { tipo: 'mover'; jugada: Jugada; numero: number }
  | { tipo: 'deshacer' }
  | { tipo: 'reiniciar' }
  | { tipo: 'marcar'; marcas: Marcas };

export type Peticion =
  | PeticionTablero
  | { tipo: 'entrar'; nombre: string; clave: string }
  | { tipo: 'entrarProfesor'; clave: string }
  | { tipo: 'reanudar'; pase: string }
  | { tipo: 'salir' }
  | { tipo: 'sacar'; id: string }
  | { tipo: 'cambiarClave'; cual: CualClave; actual?: string; nueva: string };

export type Sesion = { papel: 'estudiante'; nombre: string; pase: string } | { papel: 'profesor'; pase: string };

export type Respuesta = { ok: true; sesion?: Sesion } | { ok: false; error: string };

export type Aviso =
  | { tipo: 'estudiantes'; lista: Estudiante[] }
  | { tipo: 'tablero'; tablero: EstadoTablero }
  /** La sesión terminó por decisión del servidor. */
  | { tipo: 'fuera'; motivo: string };
