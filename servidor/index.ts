import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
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
  let version: string | undefined;
  if (desarrollo) {
    const { createServer: crearVite } = await import('vite');
    const vite = await crearVite({ server: { middlewareMode: true, hmr: { server: http } } });
    http.on('request', (pedido, respuesta) => {
      if (!pedido.url?.startsWith('/socket.io/')) vite.middlewares(pedido, respuesta);
    });
  } else {
    version = createHash('sha256').update(await readFile('dist/index.html')).digest('hex').slice(0, 12);
    const archivos = sirv('dist', {
      single: true,
      // Los archivos de assets/ cambian de nombre en cada versión; la página debe pedirse siempre de nuevo.
      setHeaders: (respuesta, ruta) =>
        respuesta.setHeader(
          'Cache-Control',
          ruta.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        ),
    });
    http.on('request', (pedido, respuesta) => {
      if (!pedido.url?.startsWith('/socket.io/')) archivos(pedido, respuesta);
    });
  }
  conectarSockets(http, claves, version);
  http.listen(puerto, () => console.log(`Alfil de Plata en http://localhost:${puerto}`));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
