import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Aula, type Claves } from './aula.ts';
import { AVATARES } from './avatares.ts';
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
    const tablero = () => {
      const ultimo = avisos.filter((a) => a.tipo === 'tablero').at(-1);
      return ultimo?.tipo === 'tablero' ? ultimo.tablero : null;
    };
    const mover = (desde: string, hasta: string, numero: number) =>
      pedir({ tipo: 'mover', jugada: { desde, hasta }, numero });
    const turno = () => {
      const ultimo = avisos.filter((a) => a.tipo === 'turno').at(-1);
      return ultimo?.tipo === 'turno' ? ultimo.turno : null;
    };
    const mano = (levantada = true) => pedir({ tipo: 'mano', levantada });
    return { turno, mano, tablero, mover, avisos, puerta, pedir, lista, entrar, profesor };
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
    expect(ana.avisos.some((a) => a.tipo === 'estudiantes')).toBe(false);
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

  it('todos ven las jugadas del profesor, también quien llega tarde', async () => {
    const [profe, ana, luis] = [abrir(), abrir(), abrir()];
    await profe.profesor();
    await ana.entrar('Ana');
    expect(ana.tablero()?.jugadas).toEqual([]);
    expect(await profe.mover('e2', 'e4', 0)).toEqual({ ok: true });
    expect(await profe.mover('e7', 'e5', 1)).toEqual({ ok: true });
    await luis.entrar('Luis');
    for (const quien of [profe, ana, luis]) {
      expect(quien.tablero()?.jugadas).toEqual([{ desde: 'e2', hasta: 'e4' }, { desde: 'e7', hasta: 'e5' }]);
    }
    await profe.pedir({ tipo: 'deshacer' });
    expect(ana.tablero()?.jugadas).toHaveLength(1);
    await profe.pedir({ tipo: 'reiniciar' });
    expect(luis.tablero()?.jugadas).toEqual([]);
  });

  it('un estudiante no puede cambiar el tablero', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    await ana.entrar('Ana');
    expect(await ana.mover('e2', 'e4', 0)).toMatchObject({ ok: false });
    expect(await ana.pedir({ tipo: 'marcar', marcas: { flechas: [], casillas: ['e4'] } })).toMatchObject({ ok: false });
    expect(await abrir().mover('e2', 'e4', 0)).toMatchObject({ ok: false });
    expect(profe.tablero()).toEqual({ jugadas: [], marcas: { flechas: [], casillas: [] }, ilegal: null });
  });

  it('rechaza jugadas ilegales, atrasadas o mal formadas y devuelve la posición verdadera', async () => {
    const profe = abrir();
    await profe.profesor();
    await profe.mover('e2', 'e4', 0);
    expect(await profe.mover('e7', 'e4', 1)).toMatchObject({ ok: false });
    expect(await profe.mover('d2', 'd4', 0)).toMatchObject({ ok: false });
    expect(await profe.pedir({ tipo: 'mover', numero: 1 } as never)).toMatchObject({ ok: false });
    expect(profe.tablero()?.jugadas).toHaveLength(1);
  });

  it('comparte flechas y casillas, y las borra con la siguiente jugada', async () => {
    const [profe, ana] = [abrir(), abrir()];
    await profe.profesor();
    await ana.entrar('Ana');
    const marcas = { flechas: [{ desde: 'g1', hasta: 'f3' }], casillas: ['e5'] };
    expect(await profe.pedir({ tipo: 'marcar', marcas })).toEqual({ ok: true });
    expect(ana.tablero()?.marcas).toEqual(marcas);
    expect(await profe.pedir({ tipo: 'marcar', marcas: { flechas: [], casillas: ['z9'] } })).toMatchObject({ ok: false });
    await profe.mover('g1', 'f3', 0);
    expect(ana.tablero()?.marcas).toEqual({ flechas: [], casillas: [] });
  });

  it('si la sesión se abre en otra pestaña, avisa a la anterior', async () => {
    const [vieja, nueva] = [abrir(), abrir()];
    const entrada = await vieja.profesor();
    expect(await nueva.pedir({ tipo: 'reanudar', pase: pase(entrada as never) })).toMatchObject({ ok: true });
    expect(vieja.avisos.at(-1)).toMatchObject({ tipo: 'fuera', motivo: expect.stringContaining('otra pestaña') });
    await abrir().entrar('Ana');
    expect(nueva.lista()).toHaveLength(1);
  });

  it('muestra los avatares al profesor y a los compañeros, sin el id para estos', async () => {
    const [profe, ana, luis] = [abrir(), abrir(), abrir()];
    await profe.profesor();
    expect(await ana.pedir({ tipo: 'entrar', nombre: 'Ana', clave: 'alfil', avatar: 'torre-dormida' })).toMatchObject({
      sesion: { avatar: 'torre-dormida' },
    });
    const alAzar = await luis.pedir({ tipo: 'entrar', nombre: 'Luis', clave: 'alfil', avatar: '../otro' as never });
    expect(AVATARES.map((a) => a.id)).toContain((alAzar as { sesion: { avatar: string } }).sesion.avatar);
    expect(profe.lista()[0]).toMatchObject({ nombre: 'Ana', avatar: 'torre-dormida' });
    const vistos = ana.avisos.filter((a) => a.tipo === 'companeros').at(-1);
    expect(vistos).toMatchObject({ lista: [{ nombre: 'Ana', avatar: 'torre-dormida' }, { nombre: 'Luis' }] });
    expect(JSON.stringify(vistos)).not.toContain(profe.lista()[0]!.id);
  });

  describe('levantar la mano y permiso', () => {
    let profe: ReturnType<typeof abrir>, ana: ReturnType<typeof abrir>, luis: ReturnType<typeof abrir>;
    const permitir = (nombre: string) =>
      profe.pedir({ tipo: 'darPermiso', id: profe.lista().find((e) => e.nombre === nombre)!.id });
    beforeEach(async () => {
      [profe, ana, luis] = [abrir(), abrir(), abrir()];
      await profe.profesor();
      await ana.entrar('Ana');
      await luis.entrar('Luis');
    });

    it('ordena las manos por llegada y permite bajarlas', async () => {
      await luis.mano();
      await ana.mano();
      await luis.mano();
      expect(profe.lista().map((e) => [e.nombre, e.mano])).toEqual([['Luis', true], ['Ana', true]]);
      await luis.mano(false);
      expect(profe.lista().map((e) => [e.nombre, e.mano])).toEqual([['Ana', true], ['Luis', false]]);
      expect(luis.avisos.filter((a) => a.tipo === 'mano').at(-1)).toEqual({ tipo: 'mano', levantada: false });
    });

    it('con permiso puede mover varias veces hasta que se acaba el tiempo', async () => {
      await ana.mano();
      expect(await permitir('Ana')).toEqual({ ok: true });
      expect(ana.turno()).toMatchObject({ nombre: 'Ana', esTuyo: true, restanteMs: 30_000, pausado: false });
      expect(luis.turno()).toMatchObject({ nombre: 'Ana', esTuyo: false });
      expect(profe.lista()[0]).toMatchObject({ nombre: 'Ana', mano: false, mueve: true });
      expect(await ana.mover('e2', 'e4', 0)).toEqual({ ok: true });
      expect(await luis.mover('e7', 'e5', 1)).toMatchObject({ ok: false });
      expect(await profe.mover('e7', 'e5', 1)).toEqual({ ok: true });
      expect(await ana.pedir({ tipo: 'deshacer' })).toMatchObject({ ok: false });
      vi.advanceTimersByTime(29_000);
      expect(await ana.mover('g1', 'f3', 2)).toEqual({ ok: true });
      vi.advanceTimersByTime(1_000);
      expect(luis.turno()).toBeNull();
      expect(await ana.mover('b8', 'c6', 3)).toMatchObject({ ok: false });
      expect(luis.tablero()?.jugadas).toHaveLength(3);
    });

    it('solo mueve uno a la vez, y el profesor puede sumar tiempo o quitar el permiso', async () => {
      await permitir('Ana');
      vi.advanceTimersByTime(20_000);
      await permitir('Luis');
      expect(await ana.mover('e2', 'e4', 0)).toMatchObject({ ok: false });
      vi.advanceTimersByTime(25_000);
      await profe.pedir({ tipo: 'masTiempo' });
      expect(luis.turno()).toMatchObject({ esTuyo: true, restanteMs: 35_000 });
      vi.advanceTimersByTime(34_000);
      expect(luis.turno()).not.toBeNull();
      await profe.pedir({ tipo: 'quitarPermiso' });
      expect(luis.turno()).toBeNull();
      expect(await luis.mover('e2', 'e4', 0)).toMatchObject({ ok: false });
    });

    it('una jugada ilegal queda a la vista y para el tiempo hasta que el profesor la deshace', async () => {
      await permitir('Ana');
      vi.advanceTimersByTime(10_000);
      expect(await ana.mover('e2', 'e5', 0)).toEqual({ ok: true });
      expect(luis.tablero()).toMatchObject({ jugadas: [], ilegal: { desde: 'e2', hasta: 'e5' } });
      expect(ana.turno()).toMatchObject({ pausado: true, restanteMs: 20_000 });
      vi.advanceTimersByTime(60_000);
      expect(await ana.mover('e2', 'e4', 0)).toMatchObject({ ok: false });
      expect(await profe.mover('e2', 'e4', 0)).toMatchObject({ ok: false });
      await profe.pedir({ tipo: 'deshacer' });
      expect(luis.tablero()?.ilegal).toBeNull();
      expect(ana.turno()).toMatchObject({ pausado: false, restanteMs: 20_000 });
      expect(await ana.mover('e2', 'e4', 0)).toEqual({ ok: true });
      vi.advanceTimersByTime(20_000);
      expect(ana.turno()).toBeNull();
    });

    it('no toma por ilegal un toque sobre una pieza propia o del rival, ni las del profesor', async () => {
      await permitir('Ana');
      for (const [desde, hasta] of [['e2', 'd2'], ['e7', 'e5'], ['e4', 'e5'], ['e2', 'e2']] as const) {
        expect(await ana.mover(desde, hasta, 0)).toMatchObject({ ok: false });
      }
      expect(await profe.mover('e2', 'e5', 0)).toMatchObject({ ok: false });
      expect(ana.tablero()?.ilegal).toBeNull();
    });

    it('el turno sobrevive a un corte y termina si el estudiante sale', async () => {
      await permitir('Ana');
      const entrada = await ana.pedir({ tipo: 'mano', levantada: true });
      expect(entrada.ok).toBe(true);
      expect(profe.lista().find((e) => e.nombre === 'Ana')).toMatchObject({ mano: false, mueve: true });
      ana.puerta.cerrar();
      expect(luis.turno()).toMatchObject({ nombre: 'Ana' });
      await luis.pedir({ tipo: 'salir' });
      await profe.pedir({ tipo: 'sacar', id: profe.lista()[0]!.id });
      expect(profe.turno()).toBeNull();
    });

    it('un estudiante no puede dar permisos', async () => {
      const id = profe.lista()[0]!.id;
      expect(await ana.pedir({ tipo: 'darPermiso', id })).toMatchObject({ ok: false });
      expect(await ana.pedir({ tipo: 'masTiempo' })).toMatchObject({ ok: false });
      expect(await ana.pedir({ tipo: 'quitarPermiso' })).toMatchObject({ ok: false });
      expect(ana.turno()).toBeNull();
    });
  });
});
