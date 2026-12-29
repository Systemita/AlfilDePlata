import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Aula } from './aula.ts';
import type { AccionPartida, Aviso, Color, PartidaVisible, Peticion, VersusVisible } from './protocolo.ts';
import { emparejar, Historial, Partida } from './versus.ts';

const j = (t: string) => ({ desde: t.slice(0, 2), hasta: t.slice(2, 4), ...(t[4] && { corona: t[4] as 'q' }) });
const jugador = (nombre: string) => ({ nombre, avatar: 'peon-heroe' as const });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('emparejar', () => {
  it('no repite rival ni descanso mientras se pueda', () => {
    const cinco = ['A', 'B', 'C', 'D', 'E'].map(jugador);
    const historial = new Historial();
    const vistas = new Set<string>();
    const libres = new Set<string>();
    for (let ronda = 0; ronda < 4; ronda++) {
      const parejas = emparejar(cinco, historial);
      expect(parejas).toHaveLength(2);
      historial.anotar(parejas, cinco);
      for (const p of parejas) vistas.add(p.map((x) => x.nombre).sort().join());
      libres.add(cinco.find((x) => !parejas.flat().includes(x))!.nombre);
    }
    expect(libres.size).toBe(4);
    expect(vistas.size).toBeGreaterThanOrEqual(7);
  });
});

describe('partida', () => {
  const crear = (inicialMs = 60_000, sumaMs = 0) => {
    const p = new Partida(jugador('Ana'), jugador('Luis'), { inicialMs, sumaMs }, () => {});
    let n = 0;
    const jugar = (t: string) => {
      const r = p.jugar(n % 2 ? 'b' : 'w', { tipo: 'jugar', jugada: j(t), numero: n });
      if (!r && !p.conIlegal) n++;
      return r;
    };
    return { p, jugar, ver: () => p.visible(() => true), dirigir: (a: AccionPartida) => p.dirigir(a) };
  };

  it('lleva los relojes y suma por jugada', () => {
    const { jugar, ver, p } = crear(60_000, 2000);
    vi.advanceTimersByTime(5000);
    expect(p.jugar('b', { tipo: 'jugar', jugada: j('e7e5'), numero: 0 })).toBe('No es tu turno.');
    jugar('e2e4');
    vi.advanceTimersByTime(3000);
    expect(ver()).toMatchObject({ corre: 'b', jugadores: { w: { restanteMs: 57_000 }, b: { restanteMs: 57_000 } } });
  });

  it('pierde quien se queda sin tiempo', () => {
    const { ver, jugar } = crear();
    jugar('e2e4');
    vi.advanceTimersByTime(60_001);
    expect(ver().resultado).toMatchObject({ puntos: '1-0' });
    expect(jugar('e7e5')).toBe('La partida ya terminó.');
  });

  it('son tablas si se acaba el tiempo y al rival solo le queda el rey', () => {
    // Las negras lo capturan todo mientras las blancas pierden sus piezas: se prueba con el tablero directamente.
    const { p, ver } = crear();
    const juego = (p as unknown as { tablero: { juego: { load(fen: string): void } } }).tablero.juego;
    juego.load('4k3/8/8/8/8/8/PP6/4K3 w - - 0 1');
    vi.advanceTimersByTime(60_001);
    expect(ver().resultado).toMatchObject({ puntos: '½-½', motivo: expect.stringContaining('solo le queda el rey') });
  });

  it('termina con jaque mate', () => {
    const { jugar, ver } = crear();
    for (const t of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) expect(jugar(t)).toBeNull();
    expect(ver()).toMatchObject({ corre: null, resultado: { puntos: '0-1', motivo: 'Jaque mate' } });
  });

  it('una ilegal para el reloj; tiempo extra cuenta, perdonar no, y se finaliza desde la segunda', () => {
    const { jugar, ver, dirigir } = crear();
    jugar('e2e5');
    expect(ver()).toMatchObject({ corre: null, tablero: { ilegal: { desde: 'e2' }, jugadas: [] } });
    vi.advanceTimersByTime(90_000);
    expect(ver().resultado).toBeNull();
    expect(jugar('e2e4')).toContain('ilegal');
    expect(dirigir({ tipo: 'ilegal', decision: 'finalizar', segundos: 0 })).toContain('segunda');
    dirigir({ tipo: 'ilegal', decision: 'perdonar', segundos: 0 });
    expect(ver()).toMatchObject({ corre: 'w', tablero: { ilegal: null }, jugadores: { w: { ilegales: 0 } } });
    jugar('e2e5');
    dirigir({ tipo: 'ilegal', decision: 'tiempo', segundos: 120 });
    expect(ver()).toMatchObject({ jugadores: { w: { ilegales: 1, restanteMs: 60_000 }, b: { restanteMs: 180_000 } } });
    jugar('e2e5');
    expect(dirigir({ tipo: 'ilegal', decision: 'finalizar', segundos: 0 })).toBeNull();
    expect(ver()).toMatchObject({ resultado: { puntos: '0-1' }, tablero: { ilegal: null } });
  });

  it('rendirse y tablas', () => {
    const { p, jugar, ver } = crear();
    expect(p.jugar('b', { tipo: 'tablas', que: 'aceptar' })).toContain('ya no pide');
    p.jugar('w', { tipo: 'tablas', que: 'pedir' });
    expect(p.jugar('w', { tipo: 'tablas', que: 'aceptar' })).toContain('ya no pide');
    p.jugar('b', { tipo: 'tablas', que: 'rechazar' });
    expect(p.jugar('w', { tipo: 'tablas', que: 'pedir' })).toContain('otra jugada');
    jugar('e2e4');
    p.jugar('w', { tipo: 'tablas', que: 'pedir' });
    p.jugar('b', { tipo: 'tablas', que: 'aceptar' });
    expect(ver().resultado).toMatchObject({ puntos: '½-½' });
    const otra = crear();
    otra.p.jugar('w', { tipo: 'rendirse' });
    expect(otra.ver().resultado).toMatchObject({ puntos: '0-1' });
  });

  it('el profesor pausa, dibuja solo en pausa, corrige el reloj, deshace y termina', () => {
    const { jugar, ver, dirigir } = crear();
    const marcas = { flechas: [{ desde: 'e2', hasta: 'e4' }], casillas: [] };
    expect(dirigir({ tipo: 'marcar', marcas })).toContain('pausa');
    dirigir({ tipo: 'pausar', pausada: true });
    vi.advanceTimersByTime(90_000);
    expect(jugar('e2e4')).toContain('pausa');
    expect(dirigir({ tipo: 'marcar', marcas })).toBeNull();
    expect(ver().tablero.marcas).toEqual(marcas);
    dirigir({ tipo: 'pausar', pausada: false });
    expect(ver().tablero.marcas.flechas).toEqual([]);
    dirigir({ tipo: 'reloj', color: 'w', segundos: -600 });
    expect(ver().jugadores.w.restanteMs).toBe(1000);
    jugar('e2e4');
    dirigir({ tipo: 'deshacer' });
    expect(ver()).toMatchObject({ corre: 'w', tablero: { jugadas: [] } });
    dirigir({ tipo: 'terminar', puntos: '½-½' });
    expect(ver().resultado).toMatchObject({ motivo: 'Decisión del profesor' });
  });
});

describe('versus en la clase', () => {
  const abrirAula = async (nombres: string[]) => {
    const aula = new Aula({ comprobar: async (cual, clave) => clave === cual, cambiar: async () => {} });
    const abrir = () => {
      const avisos: Aviso[] = [];
      const puerta = aula.abrir((a) => avisos.push(structuredClone(a)));
      const versus = () => avisos.filter((a) => a.tipo === 'versus').at(-1)!.versus as VersusVisible;
      const partida = (id = versus().mia!.id): PartidaVisible =>
        avisos.filter((a) => a.tipo === 'partida').filter((a) => a.partida.id === id).at(-1)!.partida;
      return {
        puerta,
        versus,
        partida,
        pedir: (p: Peticion) => puerta.pedir(p),
        lista: () => avisos.filter((a) => a.tipo === 'estudiantes').at(-1)!.lista,
        color: () => versus().mia!.color as Color,
      };
    };
    const profe = abrir();
    await profe.pedir({ tipo: 'entrarProfesor', clave: 'admin' });
    const entrar = async (nombre: string) => {
      const e = abrir();
      await e.pedir({ tipo: 'entrar', nombre, clave: 'clase' });
      return e;
    };
    const estudiantes = [];
    for (const n of nombres) estudiantes.push(await entrar(n));
    const empezar = (parejas: [string, string][] = [], sortearResto = true) => {
      const id = (n: string) => profe.lista().find((e) => e.nombre === n)!.id;
      return profe.pedir({
        tipo: 'empezarVersus',
        parejas: parejas.map(([a, b]) => [id(a), id(b)]),
        sortearResto,
        minutos: 5,
        segundos: 0,
      });
    };
    return { profe, entrar, estudiantes, empezar };
  };

  it('empareja a todos; el impar y quien llega tarde quedan en el Lobby', async () => {
    const { profe, entrar, estudiantes, empezar } = await abrirAula(['A', 'B', 'C', 'D', 'E']);
    expect(await estudiantes[0]!.pedir({ tipo: 'cerrarVersus' })).toMatchObject({ ok: false });
    expect(await empezar([['A', 'B']])).toMatchObject({ ok: true });
    expect(profe.versus().partidas).toHaveLength(2);
    expect(estudiantes.filter((e) => !e.versus().mia)).toHaveLength(1);
    expect(estudiantes[0]!.versus().mia!.id).toBe(estudiantes[1]!.versus().mia!.id);
    const tarde = await entrar('F');
    expect(tarde.versus()).toMatchObject({ mia: null, partidas: { length: 2 } });
    expect(await tarde.pedir({ tipo: 'jugar', jugada: j('e2e4'), numero: 0 })).toMatchObject({ ok: false });
    expect(await empezar()).toMatchObject({ ok: false });
  });

  it('a mano sin sorteo: los demás miran', async () => {
    const { profe, empezar } = await abrirAula(['A', 'B', 'C', 'D']);
    expect(await empezar([], false)).toMatchObject({ ok: false });
    expect(await empezar([['A', 'B'], ['A', 'C']], false)).toMatchObject({ ok: false });
    await empezar([['A', 'D']], false);
    expect(profe.versus().partidas).toHaveLength(1);
  });

  it('atiende las ilegales por orden y pasa a la siguiente cuando el profesor lo pide', async () => {
    const { profe, estudiantes, empezar } = await abrirAula(['A', 'B', 'C', 'D']);
    await empezar([['A', 'B'], ['C', 'D']], false);
    const blancas = estudiantes.filter((e) => e.color() === 'w');
    expect(blancas).toHaveLength(2);
    for (const e of blancas) await e.pedir({ tipo: 'jugar', jugada: j('e2e5'), numero: 0 });
    const [primera, segunda] = blancas.map((e) => e.versus().mia!.id);
    expect(profe.versus()).toMatchObject({ ilegales: [primera, segunda], atendiendo: primera });
    await profe.pedir({ tipo: 'dirigirPartida', id: primera!, accion: { tipo: 'ilegal', decision: 'perdonar', segundos: 0 } });
    expect(profe.versus()).toMatchObject({ ilegales: [segunda], atendiendo: null });
    await profe.pedir({ tipo: 'atender', id: segunda! });
    expect(estudiantes[0]!.versus()).toMatchObject({ atendiendo: segunda });
  });

  it('quien juega solo recibe su partida, y las demás al terminar', async () => {
    const { estudiantes, empezar } = await abrirAula(['A', 'B', 'C', 'D']);
    await empezar([['A', 'B'], ['C', 'D']], false);
    const [a, , c, d] = estudiantes;
    const otra = c!.versus().mia!.id;
    const mueve = c!.color() === 'w' ? c! : d!;
    await mueve.pedir({ tipo: 'jugar', jugada: j('e2e4'), numero: 0 });
    expect(a!.partida(otra).tablero.jugadas).toHaveLength(0);
    await a!.pedir({ tipo: 'rendirse' });
    expect(a!.partida(otra).tablero.jugadas).toHaveLength(1);
  });

  it('al terminar todas deja empezar otra ronda, y quien vuelve sigue en su partida', async () => {
    const { profe, estudiantes, empezar, entrar } = await abrirAula(['Ána', 'B']);
    await empezar();
    const [ana, b] = estudiantes;
    const id = b!.versus().mia!.id;
    ana!.puerta.cerrar();
    const color = b!.color() === 'w' ? 'b' : 'w';
    expect(b!.partida().jugadores[color]).toMatchObject({ nombre: 'Ána', conectado: false });
    const otra = await entrar('ana');
    expect(otra.versus().mia).toEqual({ id, color });
    expect(b!.partida().jugadores[color].conectado).toBe(true);
    await profe.pedir({ tipo: 'pausarTodas', pausadas: true });
    expect(b!.partida()).toMatchObject({ pausada: true, corre: null });
    await b!.pedir({ tipo: 'rendirse' });
    expect(profe.versus().terminada).toBe(true);
    const numero = profe.versus().numero;
    await empezar();
    expect(profe.versus()).toMatchObject({ terminada: false });
    expect(profe.versus().numero).toBeGreaterThan(numero);
    await profe.pedir({ tipo: 'cerrarVersus' });
    expect(b!.versus()).toBeNull();
  });
});
