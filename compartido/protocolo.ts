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

export type Peticion =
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
  /** La sesión terminó por decisión del servidor. */
  | { tipo: 'fuera'; motivo: string };
