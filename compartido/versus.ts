// Partidas entre estudiantes: emparejar, llevar los relojes y resolver las jugadas ilegales.
import { ILEGALES_PARA_PERDER } from './ajustes.ts';
import type { IdAvatar } from './avatares.ts';
import { estadoDe } from './partida.ts';
import type {
  AccionPartida,
  Color,
  Jugada,
  JugadorVisible,
  PartidaVisible,
  PeticionJugador,
  Puntos,
  VersusVisible,
} from './protocolo.ts';
import { TableroClase } from './tableroClase.ts';

export interface Jugador {
  nombre: string;
  avatar: IdAvatar;
}

/** "José", "jose" y "JOSE" cuentan como el mismo nombre. */
export const comparable = (nombre: string) => nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const otro = (color: Color): Color => (color === 'w' ? 'b' : 'w');
const gana = (color: Color): Puntos => (color === 'w' ? '1-0' : '0-1');
const NOMBRE_COLOR = { w: 'blancas', b: 'negras' } as const;

/** Quién jugó ya con quién y quién se quedó sin jugar, para no repetir en la ronda siguiente. */
export class Historial {
  private readonly veces = new Map<string, number>();

  contar(a: Jugador, b?: Jugador) {
    return this.veces.get(this.llave(a, b)) ?? 0;
  }

  anotar(parejas: [Jugador, Jugador][], presentes: Jugador[]) {
    const juegan = new Set(parejas.flat());
    for (const [a, b] of parejas) this.sumar(this.llave(a, b));
    for (const p of presentes) if (!juegan.has(p)) this.sumar(this.llave(p));
  }

  private sumar(llave: string) {
    this.veces.set(llave, (this.veces.get(llave) ?? 0) + 1);
  }

  private llave(a: Jugador, b?: Jugador) {
    return [a, b].map((j) => (j ? comparable(j.nombre) : '')).sort().join('\n');
  }
}

function barajar<T>(lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[k]] = [copia[k]!, copia[i]!];
  }
  return copia;
}

/** Sortea las parejas. De varios sorteos elige el que menos repite rival y descanso. */
export function emparejar<J extends Jugador>(jugadores: J[], historial: Historial): [J, J][] {
  let mejor: [J, J][] = [];
  let menos = Infinity;
  for (let intento = 0; intento < 300 && menos > 0; intento++) {
    const orden = barajar(jugadores);
    const parejas: [J, J][] = [];
    for (let i = 0; i + 1 < orden.length; i += 2) parejas.push([orden[i]!, orden[i + 1]!]);
    const libre = orden.length % 2 ? orden.at(-1) : undefined;
    const repetidos =
      parejas.reduce((suma, [a, b]) => suma + historial.contar(a, b), 0) + (libre ? historial.contar(libre) * 10 : 0);
    if (repetidos < menos) {
      menos = repetidos;
      mejor = parejas;
    }
  }
  return mejor;
}

export interface Ritmo {
  inicialMs: number;
  sumaMs: number;
}

export class Partida {
  readonly id = crypto.randomUUID();
  resultado: PartidaVisible['resultado'] = null;
  pausada = false;
  private readonly tablero = new TableroClase();
  private readonly jugadores: Record<Color, Jugador>;
  private readonly restante: Record<Color, number>;
  private readonly ilegales: Record<Color, number> = { w: 0, b: 0 };
  private readonly sumaMs: number;
  private readonly alCambiar: () => void;
  private pideTablas: Color | null = null;
  /** Cuántas jugadas propias había hecho cada uno al pedir tablas: para repetir hay que mover. */
  private readonly pidioEn: Record<Color, number> = { w: -1, b: -1 };
  private corre: { color: Color; desde: number } | null = null;
  private espera?: ReturnType<typeof setTimeout>;

  constructor(blancas: Jugador, negras: Jugador, ritmo: Ritmo, alCambiar: () => void) {
    this.jugadores = { w: blancas, b: negras };
    this.restante = { w: ritmo.inicialMs, b: ritmo.inicialMs };
    this.sumaMs = ritmo.sumaMs;
    this.alCambiar = alCambiar;
    this.arrancar();
  }

  get conIlegal() {
    return this.tablero.detenido && !this.resultado;
  }

  colorDe(nombre: string): Color | null {
    if (comparable(this.jugadores.w.nombre) === comparable(nombre)) return 'w';
    return comparable(this.jugadores.b.nombre) === comparable(nombre) ? 'b' : null;
  }

  jugar(color: Color, peticion: PeticionJugador): string | null {
    if (this.resultado) return 'La partida ya terminó.';
    switch (peticion.tipo) {
      case 'jugar':
        if (this.pausada) return 'La partida está en pausa.';
        if (this.turno !== color) return 'No es tu turno.';
        return this.mover(peticion.jugada, peticion.numero, true);
      case 'rendirse':
        return this.cambiar(() => this.terminar(gana(otro(color)), `Se rindieron las ${NOMBRE_COLOR[color]}`));
      case 'tablas':
        return this.tablas(color, peticion.que);
      default:
        return 'Petición desconocida.';
    }
  }

  dirigir(accion: AccionPartida): string | null {
    if (this.resultado) return 'La partida ya terminó.';
    switch (accion?.tipo) {
      case 'pausar':
        return this.cambiar(() => {
          this.pausada = accion.pausada === true;
          if (!this.pausada) this.borrarDibujos();
        });
      case 'reloj': {
        const { color, segundos } = accion;
        if ((color !== 'w' && color !== 'b') || !Number.isFinite(segundos)) return 'Datos no válidos.';
        return this.cambiar(() => this.sumar(color, segundos));
      }
      case 'ilegal':
        return this.resolverIlegal(accion.decision, accion.segundos);
      case 'terminar':
        if (!['1-0', '0-1', '½-½'].includes(accion.puntos)) return 'Datos no válidos.';
        return this.cambiar(() => this.terminar(accion.puntos, 'Decisión del profesor'));
      case 'mover':
        return this.mover(accion.jugada, accion.numero, false);
      case 'deshacer':
        if (this.tablero.detenido) return 'Primero resuelve la jugada ilegal.';
        return this.cambiar(() => {
          this.tablero.cambiar({ tipo: 'deshacer' });
          this.pideTablas = null;
        });
      case 'marcar':
        // Con el reloj en marcha, un dibujo ayudaría a uno de los dos.
        if (!this.pausada) return 'Para dibujar, primero pausa la partida.';
        return this.cambiar(() => this.tablero.cambiar(accion));
      default:
        return 'Petición desconocida.';
    }
  }

  cerrar() {
    this.parar();
  }

  visible(estaConectado: (nombre: string) => boolean): PartidaVisible {
    const corrido = this.corre ? Date.now() - this.corre.desde : 0;
    const jugador = (color: Color): JugadorVisible => ({
      nombre: this.jugadores[color].nombre,
      avatar: this.jugadores[color].avatar,
      conectado: estaConectado(this.jugadores[color].nombre),
      restanteMs: Math.max(0, this.restante[color] - (this.corre?.color === color ? corrido : 0)),
      ilegales: this.ilegales[color],
    });
    return {
      id: this.id,
      jugadores: { w: jugador('w'), b: jugador('b') },
      tablero: this.tablero.estado,
      corre: this.corre?.color ?? null,
      pausada: this.pausada,
      pideTablas: this.pideTablas,
      resultado: this.resultado,
    };
  }

  private get turno() {
    return this.tablero.posicion.turn();
  }

  /** Todo cambio pasa por aquí: para el reloj, cambia, lo arranca si toca y avisa. */
  private cambiar(hacer: () => string | null | void): string | null {
    this.parar();
    const problema = this.resultado ? null : (hacer() ?? null);
    this.arrancar();
    this.alCambiar();
    return problema;
  }

  private mover(jugada: Jugada, numero: number, muestraIlegales: boolean): string | null {
    return this.cambiar(() => {
      const color = this.turno;
      const problema = this.tablero.cambiar({ tipo: 'mover', jugada, numero }, muestraIlegales);
      if (problema || this.tablero.detenido) return problema;
      if (!this.pausada) this.restante[color] += this.sumaMs;
      // Mover es la forma de no aceptar las tablas que pidió el rival.
      if (this.pideTablas === otro(color)) this.pideTablas = null;
      const juego = this.tablero.posicion;
      if (juego.isCheckmate()) this.terminar(gana(color), 'Jaque mate');
      else if (juego.isGameOver()) this.terminar('½-½', estadoDe(juego).replace(/\.$/, ''));
      return null;
    });
  }

  private tablas(color: Color, que: string): string | null {
    if (que === 'pedir') {
      const todas = this.tablero.estado.jugadas.length;
      const propias = color === 'w' ? Math.ceil(todas / 2) : Math.floor(todas / 2);
      if (this.pideTablas) return 'Ya hay una petición de tablas.';
      if (propias <= this.pidioEn[color]) return 'Ya las pediste. Haz otra jugada antes de repetirlo.';
      return this.cambiar(() => {
        this.pideTablas = color;
        this.pidioEn[color] = propias;
      });
    }
    if (this.pideTablas !== otro(color)) return 'Tu rival ya no pide tablas.';
    return this.cambiar(() => {
      this.pideTablas = null;
      if (que === 'aceptar') this.terminar('½-½', 'Tablas de común acuerdo');
    });
  }

  private resolverIlegal(decision: string, segundos: number): string | null {
    if (!this.tablero.detenido) return 'Ya no hay ninguna jugada ilegal.';
    const color = this.turno;
    if (decision === 'finalizar' && this.ilegales[color] + 1 < ILEGALES_PARA_PERDER) {
      return 'Solo se puede finalizar desde la segunda jugada ilegal.';
    }
    if (decision === 'tiempo' && !(segundos > 0 && segundos <= 3600)) return 'El tiempo extra no es válido.';
    if (!['tiempo', 'perdonar', 'finalizar'].includes(decision)) return 'Datos no válidos.';
    return this.cambiar(() => {
      this.tablero.cambiar({ tipo: 'deshacer' });
      if (decision !== 'perdonar') this.ilegales[color] += 1;
      if (decision === 'tiempo') this.sumar(otro(color), segundos);
      if (decision === 'finalizar') this.terminar(gana(otro(color)), `Jugadas ilegales de las ${NOMBRE_COLOR[color]}`);
    });
  }

  private sumar(color: Color, segundos: number) {
    this.restante[color] = Math.min(Math.max(this.restante[color] + segundos * 1000, 1000), 6 * 3600_000);
  }

  private borrarDibujos() {
    this.tablero.cambiar({ tipo: 'marcar', marcas: { flechas: [], casillas: [] } });
  }

  private terminar(puntos: Puntos, motivo: string) {
    // Que no quede a la vista una jugada ilegal sin resolver.
    if (this.tablero.detenido) this.tablero.cambiar({ tipo: 'deshacer' });
    this.resultado = { puntos, motivo };
    this.pideTablas = null;
  }

  private parar() {
    clearTimeout(this.espera);
    if (!this.corre) return;
    const { color, desde } = this.corre;
    this.corre = null;
    this.restante[color] = Math.max(0, this.restante[color] - (Date.now() - desde));
    if (this.restante[color] === 0 && !this.resultado) this.acabarTiempo(color);
  }

  private arrancar() {
    if (this.resultado || this.pausada || this.tablero.detenido) return;
    const color = this.turno;
    this.corre = { color, desde: Date.now() };
    // Al cumplirse, `cambiar` para el reloj y ve que ya no queda tiempo.
    this.espera = setTimeout(() => this.cambiar(() => {}), this.restante[color]);
  }

  private acabarTiempo(color: Color) {
    const rival = otro(color);
    const piezas = this.tablero.posicion.board().flat().filter((c) => c?.color === rival).length;
    if (piezas === 1) this.terminar('½-½', 'Se acabó el tiempo, pero al rival solo le queda el rey');
    else this.terminar(gana(rival), `Se acabó el tiempo de las ${NOMBRE_COLOR[color]}`);
  }
}

/** Una ronda de partidas simultáneas. */
export class Versus {
  readonly partidas: Partida[];
  private readonly numero: number;
  private readonly alCambiar: (id: string | null) => void;
  /** Partidas con una ilegal por resolver, en orden de llegada. */
  private cola: string[] = [];
  private atendiendo: string | null = null;

  constructor(numero: number, parejas: [Jugador, Jugador][], ritmo: Ritmo, alCambiar: (id: string | null) => void) {
    this.numero = numero;
    this.alCambiar = alCambiar;
    // Las blancas siempre se sortean, también en las parejas hechas a mano.
    this.partidas = parejas.map((pareja) => {
      const [blancas, negras] = barajar(pareja);
      const partida: Partida = new Partida(blancas!, negras!, ritmo, () => this.revisar(partida));
      return partida;
    });
  }

  get terminada() {
    return this.partidas.every((p) => p.resultado);
  }

  partida(id: unknown) {
    return this.partidas.find((p) => p.id === id);
  }

  jugar(nombre: string, peticion: PeticionJugador): string | null {
    const partida = this.partidas.find((p) => p.colorDe(nombre));
    return partida ? partida.jugar(partida.colorDe(nombre)!, peticion) : 'No tienes ninguna partida en juego.';
  }

  dirigir(id: unknown, accion: AccionPartida): string | null {
    const partida = this.partida(id);
    return partida ? partida.dirigir(accion) : 'Esa partida ya no existe.';
  }

  /** Está jugando una partida distinta: no puede ver esta. */
  juegaOtra(nombre: string, id: string) {
    return this.partidas.some((p) => p.id !== id && !p.resultado && p.colorDe(nombre));
  }

  pausarTodas(pausada: boolean) {
    for (const p of this.partidas) if (!p.resultado && p.pausada !== pausada) p.dirigir({ tipo: 'pausar', pausada });
  }

  atender(id: string) {
    if (!this.cola.includes(id)) return;
    this.atendiendo = id;
    this.alCambiar(null);
  }

  cerrar() {
    for (const p of this.partidas) p.cerrar();
  }

  visible(nombre: string): VersusVisible {
    const mia = this.partidas.find((p) => p.colorDe(nombre));
    return {
      numero: this.numero,
      partidas: this.partidas.map((p) => p.id),
      mia: mia ? { id: mia.id, color: mia.colorDe(nombre)! } : null,
      ilegales: [...this.cola],
      atendiendo: this.atendiendo,
      terminada: this.terminada,
    };
  }

  private revisar(partida: Partida) {
    const { id } = partida;
    const estaba = this.cola.includes(id);
    if (partida.conIlegal && !estaba) {
      // Si el profesor está libre, se le lleva a esta; si no, espera su turno.
      if (this.cola.length === 0) this.atendiendo = id;
      this.cola.push(id);
    } else if (!partida.conIlegal && estaba) {
      this.cola = this.cola.filter((otra) => otra !== id);
      if (this.atendiendo === id) this.atendiendo = null;
    }
    this.alCambiar(id);
  }
}
