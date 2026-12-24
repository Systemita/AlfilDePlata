import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Claves } from '../compartido/aula.ts';
import type { CualClave } from '../compartido/protocolo.ts';

type Guardadas = Record<CualClave, string>;

const derivar = (clave: string, sal: Buffer) =>
  new Promise<Buffer>((bien, mal) => scrypt(clave, sal, 32, (e, r) => (e ? mal(e) : bien(r))));

async function cifrar(clave: string) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${(await derivar(clave, sal)).toString('hex')}`;
}

/**
 * Guarda las contraseñas cifradas (no se pueden leer) en `carpeta/claves.json`.
 * Las iniciales solo se usan la primera vez; después manda lo guardado.
 */
export async function abrirClaves(carpeta: string, iniciales: Partial<Guardadas>): Promise<Claves> {
  const archivo = join(carpeta, 'claves.json');

  async function guardar(claves: Guardadas) {
    await mkdir(carpeta, { recursive: true });
    await writeFile(`${archivo}.tmp`, JSON.stringify(claves), { mode: 0o600 });
    await rename(`${archivo}.tmp`, archivo);
  }

  let actuales: Guardadas;
  try {
    actuales = JSON.parse(await readFile(archivo, 'utf8')) as Guardadas;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    const { clase, admin } = iniciales;
    if (!clase || !admin) {
      throw new Error('Faltan CLAVE_CLASE y CLAVE_ADMIN. Copia .env.example como .env y ponles un valor.');
    }
    if (clase === admin) throw new Error('CLAVE_CLASE y CLAVE_ADMIN deben ser distintas.');
    actuales = { clase: await cifrar(clase), admin: await cifrar(admin) };
    await guardar(actuales);
  }

  let cola: Promise<void> = Promise.resolve();
  return {
    async comprobar(cual, clave) {
      const [sal = '', esperado = ''] = actuales[cual].split(':');
      return timingSafeEqual(await derivar(clave, Buffer.from(sal, 'hex')), Buffer.from(esperado, 'hex'));
    },
    cambiar(cual, nueva) {
      const cambio = cola.then(async () => {
        const siguientes = { ...actuales, [cual]: await cifrar(nueva) };
        await guardar(siguientes);
        actuales = siguientes;
      });
      cola = cambio.catch(() => {});
      return cambio;
    },
  };
}
