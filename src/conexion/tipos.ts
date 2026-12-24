import type { Aviso, Peticion, Respuesta } from '../../compartido/protocolo.ts';

export interface Conexion {
  pedir(peticion: Peticion): Promise<Respuesta>;
  /** Devuelve la función para dejar de escuchar. */
  escuchar(oyente: { aviso(aviso: Aviso): void; conectado(si: boolean): void }): () => void;
}
