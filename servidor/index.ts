import { createServer } from 'node:http';
import sirv from 'sirv';
import { abrirClaves } from './claves.ts';
import { conectarSockets } from './sockets.ts';

const desarrollo = process.argv.includes('--desarrollo');
const puerto = Number(process.env.PORT) || 3000;

try {
  const claves = await abrirClaves(process.env.CARPETA_DATOS || 'datos', {
    clase: process.env.CLAVE_CLASE,
    admin: process.env.CLAVE_ADMIN,
  });
  const http = createServer();
  if (desarrollo) {
    const { createServer: crearVite } = await import('vite');
    const vite = await crearVite({ server: { middlewareMode: true, hmr: { server: http } } });
    http.on('request', (pedido, respuesta) => {
      if (!pedido.url?.startsWith('/socket.io/')) vite.middlewares(pedido, respuesta);
    });
  } else {
    const archivos = sirv('dist', { single: true });
    http.on('request', (pedido, respuesta) => {
      if (!pedido.url?.startsWith('/socket.io/')) archivos(pedido, respuesta);
    });
  }
  conectarSockets(http, claves);
  http.listen(puerto, () => console.log(`Alfil de Plata en http://localhost:${puerto}`));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
