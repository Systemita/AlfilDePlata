import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Aula } from './aula.ts';
import { leerFen, leerProblema, otrosMates } from './problemas.ts';
import type { Aviso, Jugada, ModoProblema, Peticion, Problema, RondaVisible } from './protocolo.ts';

const FEN = '8/p3k3/1p5p/1P4r1/2KP2R1/6p1/6P1/8 w - - 0 1';
const j = (texto: string): Jugada => ({ desde: texto.slice(0, 2), hasta: texto.slice(2, 4) });
/** Cambio de torres, respuesta del rival y avance del peón. */
const SOLUCION = ['g4g5', 'h6g5', 'd4d5'].map(j);

describe('leer posiciones', () => {
  it('acepta el FEN completo y el que solo trae las piezas', () => {
    expect(leerFen(FEN)).toEqual({ fen: FEN });
    expect(leerFen(' 8/p3k3/1p5p/1P4r1/2KP2R1/6p1/6P1/8 ')).toEqual({ fen: FEN });
    expect(leerFen('8/p3k3/1p5p/1P4r1/2KP2R1/6p1/6P1/8 b')).toMatchObject({ fen: expect.stringContaining(' b - - 0 1') });
  });

  it('explica qué falla', () => {
    expect(leerFen('hola')).toMatchObject({ error: expect.stringContaining('no es una posición') });
    expect(leerFen('8/8/8/8/8/8/8/K7 w - - 0 1')).toMatchObject({ error: expect.stringContaining('rey') });
    expect(leerFen('k7/8/8/8/8/8/8/K w - - 0 1')).toMatchObject({ error: expect.stringContaining('no es válida') });
    expect(leerFen('k6R/8/8/8/8/8/8/K7 w - - 0 1')).toMatchObject({ error: expect.stringContaining('en jaque') });
    expect(leerFen('k7/2Q5/8/8/8/8/8/K7 b - - 0 1')).toMatchObject({ error: expect.stringContaining('ninguna jugada') });
  });

  it('rechaza soluciones vacías o ilegales', () => {
    expect(leerProblema({ tema: '', fen: FEN, jugadas: [] })).toContain('al menos un movimiento');
    expect(leerProblema({ tema: '', fen: FEN, jugadas: [j('g4a8')] })).toContain('no es legal');
    expect(leerProblema({ tema: ' ', fen: FEN, jugadas: SOLUCION })).toMatchObject({ tema: 'Problema' });
  });

  it('avisa de otros mates', () => {
    const fen = '6k1/5ppp/8/8/8/8/8/K2RR3 w - - 0 1';
    expect(otrosMates(fen, [j('d1d8')])).toEqual(['Re8#']);
    expect(otrosMates(FEN, SOLUCION)).toEqual([]);
  });
});

describe('problemas en la clase', () => {
  const abrirAula = async () => {
    const aula = new Aula({ comprobar: async (cual, clave) => clave === cual, cambiar: async () => {} });
    const abrir = () => {
      const avisos: Aviso[] = [];
      const puerta = aula.abrir((a) => avisos.push(structuredClone(a)));
      const ultimo = <T extends Aviso['tipo']>(tipo: T) =>
        avisos.filter((a): a is Extract<Aviso, { tipo: T }> => a.tipo === tipo).at(-1);
      return {
        avisos,
        puerta,
        pedir: (p: Peticion) => puerta.pedir(p),
        ronda: () => ultimo('problema')?.problema as RondaVisible,
        problemas: (): Problema[] => ultimo('problemas')?.lista ?? [],
        turno: () => ultimo('turno')?.turno,
        id: (nombre: string) => ultimo('estudiantes')!.lista.find((e) => e.nombre === nombre)!.id,
        resolver: (jugada: string, numero: number) => puerta.pedir({ tipo: 'resolver', jugada: j(jugada), numero }),
      };
    };
    const profe = abrir();
    await profe.pedir({ tipo: 'entrarProfesor', clave: 'admin' });
    const estudiante = async (nombre: string) => {
      const e = abrir();
      await e.pedir({ tipo: 'entrar', nombre, clave: 'clase' });
      return e;
    };
    const habilitar = async (modo: ModoProblema, minutos = 1, jugadas = SOLUCION) => {
      const r = await profe.pedir({ tipo: 'guardarProblema', tema: 'Final', fen: FEN, jugadas });
      return profe.pedir({ tipo: 'habilitarProblema', id: (r as { id: string }).id, modo, minutos });
    };
    return { profe, estudiante, habilitar };
  };

  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('solo el profesor prepara, y los estudiantes nunca reciben la solución', async () => {
    const { profe, estudiante, habilitar } = await abrirAula();
    const ana = await estudiante('Ana');
    expect(await ana.pedir({ tipo: 'guardarProblema', tema: '', fen: FEN, jugadas: SOLUCION })).toMatchObject({ ok: false });
    await profe.pedir({ tipo: 'prepararProblema', preparando: true });
    expect(ana.ronda()).toBe('preparando');
    await habilitar('contrarreloj');
    expect(profe.problemas()).toMatchObject([{ tema: 'Final', jugadas: SOLUCION, usado: true }]);
    expect(ana.ronda()).toMatchObject({ jugadas: [], porHacer: 2, tabla: null });
    expect(ana.avisos.some((a) => a.tipo === 'problemas')).toBe(false);
    expect(JSON.stringify(ana.avisos)).not.toContain('d4');
    expect(await profe.pedir({ tipo: 'mostrarSolucion' })).toMatchObject({ ok: false });
    await profe.pedir({ tipo: 'cerrarProblema' });
    expect(ana.ronda()).toBeNull();
  });

  it('entre todos: solo quien tiene permiso, con X si falla y respuesta del rival si acierta', async () => {
    const { profe, estudiante, habilitar } = await abrirAula();
    const [ana, luis] = [await estudiante('Ana'), await estudiante('Luis')];
    await habilitar('todos');
    expect(await ana.resolver('g4g5', 0)).toMatchObject({ ok: false });
    await profe.pedir({ tipo: 'darPermiso', id: profe.id('Ana') });
    // Legal, pero no es la que indicó el profesor.
    expect(await ana.resolver('d4d5', 0)).toMatchObject({ ok: true });
    expect(luis.ronda()).toMatchObject({ jugadas: [], errores: 1, fallo: { quien: 'Ana', jugada: 'd5' } });
    // Con el permiso del problema no se toca el tablero de la clase.
    expect(await ana.pedir({ tipo: 'mover', jugada: j('e2e4'), numero: 0 })).toMatchObject({ ok: false });
    await ana.resolver('g4g5', 0);
    expect(luis.ronda()).toMatchObject({ jugadas: SOLUCION.slice(0, 2), fallo: null, resuelto: false });
    expect(await ana.resolver('g4g5', 0)).toMatchObject({ ok: false });
    await ana.resolver('d4d5', 2);
    expect(luis.ronda()).toMatchObject({ jugadas: SOLUCION, resuelto: true, terminado: true });
    expect(ana.turno()).toBeNull();
  });

  it('contrarreloj: cada uno en su tablero, y la tabla para los estudiantes solo al final', async () => {
    const { profe, estudiante, habilitar } = await abrirAula();
    const [ana, luis] = [await estudiante('Ana'), await estudiante('Luis')];
    await habilitar('contrarreloj', 1);
    expect(await profe.pedir({ tipo: 'darPermiso', id: profe.id('Ana') })).toMatchObject({ ok: false });
    await ana.resolver('g4g1', 0);
    expect(ana.ronda()).toMatchObject({ errores: 1, fallo: { quien: 'Ana' } });
    expect(luis.ronda()).toMatchObject({ errores: 0, fallo: null });
    vi.advanceTimersByTime(10_000);
    await luis.resolver('g4g5', 0);
    await luis.resolver('d4d5', 2);
    expect(luis.ronda()).toMatchObject({ resuelto: true, terminado: false, tabla: null });
    expect(profe.ronda().tabla).toMatchObject([{ nombre: 'Luis', tiempoMs: 10_000 }, { nombre: 'Ana', errores: 1 }]);
    const eva = await estudiante('Eva');
    expect(eva.ronda()).toMatchObject({ jugadas: [], restanteMs: 50_000 });
    // Quien sale y vuelve a entrar conserva sus errores.
    await ana.pedir({ tipo: 'salir' });
    const otraVez = await estudiante('Ana');
    expect(otraVez.ronda().errores).toBe(1);
    vi.advanceTimersByTime(50_000);
    expect(eva.ronda()).toMatchObject({ terminado: true, tabla: [{ nombre: 'Luis' }, { nombre: 'Eva' }, { nombre: 'Ana' }] });
    expect(await eva.resolver('g4g5', 0)).toMatchObject({ ok: false });
    await profe.pedir({ tipo: 'mostrarSolucion' });
    expect(eva.ronda()).toMatchObject({ jugadas: SOLUCION, conSolucion: true, resuelto: false });
  });

  it('contrarreloj: termina antes si todos lo resuelven', async () => {
    const { estudiante, habilitar } = await abrirAula();
    const [ana, luis] = [await estudiante('Ana'), await estudiante('Luis')];
    await habilitar('contrarreloj', 1, SOLUCION.slice(0, 1));
    await ana.resolver('g4g5', 0);
    expect(ana.ronda().terminado).toBe(false);
    await luis.resolver('g4g5', 0);
    expect(ana.ronda()).toMatchObject({ terminado: true });
  });

  it('si el profesor se va, la clase vuelve al tablero y los problemas siguen guardados', async () => {
    const { profe, estudiante, habilitar } = await abrirAula();
    const ana = await estudiante('Ana');
    await habilitar('todos');
    await profe.pedir({ tipo: 'salir' });
    expect(ana.ronda()).toBeNull();
    await profe.pedir({ tipo: 'entrarProfesor', clave: 'admin' });
    expect(profe.problemas()).toHaveLength(1);
  });
});
