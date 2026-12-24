import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Aula, type Claves } from './aula.ts';
import type { Aviso, Peticion, Sesion } from './protocolo.ts';

const crear = () => {
  const valores = { clase: 'alfil', admin: 'secreto-admin' };
  const claves: Claves = {
    comprobar: async (cual, clave) => valores[cual] === clave,
    cambiar: async (cual, nueva) => void (valores[cual] = nueva),
  };
  const aula = new Aula(claves);
  return () => {
    const avisos: Aviso[] = [];
    const puerta = aula.abrir((a) => avisos.push(a));
    const pedir = (p: Peticion) => puerta.pedir(p);
    const lista = () => {
      const ultimo = avisos.filter((a) => a.tipo === 'estudiantes').at(-1);
      return ultimo?.tipo === 'estudiantes' ? ultimo.lista : [];
    };
    const entrar = (nombre: string, clave = 'alfil') => pedir({ tipo: 'entrar', nombre, clave });
    const profesor = (clave = 'secreto-admin') => pedir({ tipo: 'entrarProfesor', clave });
    return { avisos, puerta, pedir, lista, entrar, profesor };
  };
};
const pase = (r: { ok: boolean; sesion?: Sesion }) => r.sesion!.pase;

describe('aula', () => {
  let abrir: ReturnType<typeof crear>;
  beforeEach(() => {
    vi.useFakeTimers();
    abrir = crear();
  });
  afterEach(() => vi.useRealTimers());

  it('pide la contraseña correcta', async () => {
    expect(await abrir().entrar('Ana', 'otra')).toMatchObject({ ok: false });
    expect(await abrir().entrar('  ')).toMatchObject({ ok: false });
    expect(await abrir().entrar('Ana')).toMatchObject({ ok: true, sesion: { papel: 'estudiante', nombre: 'Ana' } });
    expect(await abrir().profesor('alfil')).toMatchObject({ ok: false });
    expect(await abrir().profesor()).toMatchObject({ ok: true, sesion: { papel: 'profesor' } });
  });

  it('avisa si el nombre está repetido, sin importar tildes ni mayúsculas', async () => {
    await abrir().entrar('José');
    const otro = abrir();
    expect(await otro.entrar(' jose ')).toMatchObject({ ok: false, error: expect.stringContaining('inicial de tu apellido') });
    expect(await otro.entrar('José P.')).toMatchObject({ ok: true });
  });

  it('no deja entrar dos veces el mismo nombre a la vez', async () => {
    const r = await Promise.all([abrir().entrar('Ana'), abrir().entrar('Ana')]);
    expect(r.filter((x) => x.ok)).toHaveLength(1);
  });

  it('muestra al profesor quién está y no a los estudiantes', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    await ana.entrar('Ana');
    expect(profe.lista()).toMatchObject([{ nombre: 'Ana', conectado: true }]);
    expect(ana.avisos).toEqual([]);
    await ana.pedir({ tipo: 'salir' });
    expect(profe.lista()).toEqual([]);
  });

  it('al cambiar la contraseña de la clase, los de dentro siguen y los nuevos usan la nueva', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    const entrada = await ana.entrar('Ana');
    expect(await profe.pedir({ tipo: 'cambiarClave', cual: 'clase', nueva: 'torre' })).toEqual({ ok: true });
    expect(profe.lista()).toHaveLength(1);
    expect(await abrir().entrar('Luis')).toMatchObject({ ok: false });
    expect(await abrir().entrar('Luis', 'torre')).toMatchObject({ ok: true });
    ana.puerta.cerrar();
    expect(await abrir().pedir({ tipo: 'reanudar', pase: pase(entrada as never) })).toMatchObject({ ok: true });
  });

  it('saca a un estudiante, que ya no puede reanudar', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    const entrada = await ana.entrar('Ana');
    await profe.pedir({ tipo: 'sacar', id: profe.lista()[0]!.id });
    expect(profe.lista()).toEqual([]);
    expect(ana.avisos.at(-1)).toMatchObject({ tipo: 'fuera' });
    expect(await ana.pedir({ tipo: 'reanudar', pase: pase(entrada as never) })).toMatchObject({ ok: false });
  });

  it('un estudiante no puede usar las herramientas del profesor', async () => {
    const ana = abrir();
    await ana.entrar('Ana');
    expect(await ana.pedir({ tipo: 'sacar', id: 'x' })).toMatchObject({ ok: false });
    expect(await ana.pedir({ tipo: 'cambiarClave', cual: 'clase', nueva: 'torre' })).toMatchObject({ ok: false });
    expect(await ana.pedir({ tipo: 'cambiarClave', cual: 'admin', actual: 'secreto-admin', nueva: 'nueva-clave' })).toMatchObject({ ok: false });
  });

  it('cambia la contraseña de admin solo con la actual y cierra las otras sesiones de profesor', async () => {
    const [profe, otro] = [abrir(), abrir()];
    await profe.profesor();
    await otro.profesor();
    const cambiar = (actual: string, nueva: string) => profe.pedir({ tipo: 'cambiarClave', cual: 'admin', actual, nueva });
    expect(await cambiar('mal', 'nueva-clave')).toMatchObject({ ok: false });
    expect(await cambiar('secreto-admin', 'corta')).toMatchObject({ ok: false });
    expect(await cambiar('secreto-admin', 'nueva-clave')).toEqual({ ok: true });
    expect(otro.avisos.at(-1)).toMatchObject({ tipo: 'fuera' });
    expect(await abrir().profesor()).toMatchObject({ ok: false });
    expect(await abrir().profesor('nueva-clave')).toMatchObject({ ok: true });
    expect(await profe.pedir({ tipo: 'cambiarClave', cual: 'clase', nueva: 'nueva-clave' })).toMatchObject({ ok: false });
  });

  it('guarda el lugar al perder la conexión y lo libera después', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    await ana.entrar('Ana');
    ana.puerta.cerrar();
    expect(profe.lista()).toMatchObject([{ nombre: 'Ana', conectado: false }]);
    vi.advanceTimersByTime(2 * 60_000);
    expect(profe.lista()).toEqual([]);
  });

  it('deja volver con el mismo nombre desde otra pantalla si se perdió la conexión', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    await ana.entrar('Ana');
    ana.puerta.cerrar();
    expect(await abrir().entrar('Ana')).toMatchObject({ ok: true });
    vi.advanceTimersByTime(5 * 60_000);
    expect(profe.lista()).toMatchObject([{ nombre: 'Ana', conectado: true }]);
  });
});
