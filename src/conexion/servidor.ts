import { io } from 'socket.io-client';
import type { Aviso, Respuesta } from '../../compartido/protocolo.ts';
import type { Conexion } from './tipos.ts';

const ESPERA_RESPUESTA_MS = 8000;

export function conexionServidor(): Conexion {
  const socket = io();
  // Si el servidor se actualizó mientras la página estaba abierta, se recarga para usar la versión nueva.
  let version: string | null = null;
  socket.on('version', (actual: string) => {
    if (version && version !== actual) location.reload();
    version = actual;
  });
  return {
    async pedir(peticion) {
      try {
        return (await socket.timeout(ESPERA_RESPUESTA_MS).emitWithAck('pedir', peticion)) as Respuesta;
      } catch {
        return { ok: false, error: 'No hay conexión con la clase. Revisa tu internet y vuelve a intentarlo.' };
      }
    },
    escuchar({ aviso, conectado }) {
      const alAviso = (a: Aviso) => aviso(a);
      const alConectar = () => conectado(true);
      const alPerder = () => conectado(false);
      socket.on('aviso', alAviso);
      socket.on('connect', alConectar);
      socket.on('disconnect', alPerder);
      if (socket.connected) alConectar();
      return () => {
        socket.off('aviso', alAviso);
        socket.off('connect', alConectar);
        socket.off('disconnect', alPerder);
      };
    },
  };
}
