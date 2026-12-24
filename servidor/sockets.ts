import type { Server as ServidorHttp } from 'node:http';
import { Server } from 'socket.io';
import { Aula, type Claves } from '../compartido/aula.ts';
import type { Peticion, Respuesta } from '../compartido/protocolo.ts';
import { Intentos } from './intentos.ts';

export function conectarSockets(http: ServidorHttp, claves: Claves, version?: string) {
  const io = new Server(http, { maxHttpBufferSize: 10_000, destroyUpgrade: false });
  const aula = new Aula(claves);
  const intentos = new Intentos();

  io.on('connection', (socket) => {
    // Las pantallas abiertas con una versión anterior se recargan solas.
    if (version) socket.emit('version', version);
    const puerta = aula.abrir((aviso) => socket.emit('aviso', aviso));
    // Detrás de un alojamiento, todos llegan con la dirección de su proxy; la real viene en un encabezado.
    const encabezado = process.env.ENCABEZADO_IP;
    const real = encabezado ? socket.handshake.headers[encabezado.toLowerCase()] : undefined;
    const direccion = typeof real === 'string' ? real : socket.handshake.address;

    async function atender(peticion: Peticion): Promise<Respuesta> {
      const tipo = peticion?.tipo;
      if (tipo !== 'entrar' && tipo !== 'entrarProfesor') return puerta.pedir(peticion);
      if (intentos.bloqueado(tipo, direccion)) {
        return { ok: false, error: 'Demasiados intentos. Espera un minuto y vuelve a probar.' };
      }
      intentos.anotar(tipo, direccion, 1);
      const respuesta = await puerta.pedir(peticion);
      if (respuesta.ok) intentos.anotar(tipo, direccion, -1);
      return respuesta;
    }

    socket.on('pedir', async (peticion: Peticion, responder: unknown) => {
      let respuesta: Respuesta;
      try {
        respuesta = await atender(peticion);
      } catch (e) {
        console.error('Error al atender una petición:', e);
        respuesta = { ok: false, error: 'Algo falló en el servidor. Vuelve a intentarlo.' };
      }
      if (typeof responder === 'function') responder(respuesta);
    });
    socket.on('disconnect', () => puerta.cerrar());
  });
  return io;
}
