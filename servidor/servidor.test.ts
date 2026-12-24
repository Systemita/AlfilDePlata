import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Peticion, Respuesta } from '../compartido/protocolo.ts';
import { abrirClaves } from './claves.ts';
import { FALLOS_POR_MINUTO } from './intentos.ts';
import { conectarSockets } from './sockets.ts';

let carpeta: string;
let http: Server;
let cliente: Socket;
const iniciales = { clase: 'alfil', admin: 'secreto-admin' };
const pedir = (p: Peticion): Promise<Respuesta> => cliente.timeout(3000).emitWithAck('pedir', p);

beforeEach(async () => {
  carpeta = await mkdtemp(join(tmpdir(), 'alfil-'));
  http = createServer();
  conectarSockets(http, await abrirClaves(carpeta, iniciales));
  await new Promise<void>((r) => http.listen(0, r));
  cliente = io(`http://localhost:${(http.address() as AddressInfo).port}`);
});
afterEach(async () => {
  cliente.disconnect();
  http.close();
  await rm(carpeta, { recursive: true });
});

it('guarda cifradas las contraseñas y recuerda los cambios al reiniciar', async () => {
  await pedir({ tipo: 'entrarProfesor', clave: 'secreto-admin' });
  expect(await pedir({ tipo: 'cambiarClave', cual: 'admin', actual: 'secreto-admin', nueva: 'otra-clave' })).toEqual({ ok: true });
  expect(await readFile(join(carpeta, 'claves.json'), 'utf8')).not.toMatch(/alfil|secreto|otra-clave/);
  const reabiertas = await abrirClaves(carpeta, iniciales);
  expect(await reabiertas.comprobar('admin', 'otra-clave')).toBe(true);
  expect(await reabiertas.comprobar('admin', 'secreto-admin')).toBe(false);
});

it('no arranca sin contraseñas iniciales', async () => {
  await expect(abrirClaves(join(carpeta, 'nueva'), {})).rejects.toThrow('CLAVE_ADMIN');
});

it('bloquea tras muchos fallos y aguanta mensajes mal formados', async () => {
  cliente.emit('pedir');
  expect(await pedir(null as never)).toMatchObject({ ok: false });
  expect(await pedir({ tipo: 'entrar', nombre: 5, clave: {} } as never)).toMatchObject({ ok: false });
  const fallos = await Promise.all(
    Array.from({ length: FALLOS_POR_MINUTO.entrarProfesor }, () => pedir({ tipo: 'entrarProfesor', clave: 'mala' })),
  );
  expect(fallos.every((r) => !r.ok)).toBe(true);
  expect(await pedir({ tipo: 'entrarProfesor', clave: 'secreto-admin' })).toMatchObject({ error: expect.stringContaining('Demasiados') });
  expect(await pedir({ tipo: 'entrar', nombre: 'Ana', clave: 'alfil' })).toMatchObject({ ok: true });
});
