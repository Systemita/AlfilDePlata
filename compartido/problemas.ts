// Problemas: leer la posición, comprobar la solución y llevar la cuenta de quién lo resuelve.
import { Chess } from 'chess.js';
import type { IdAvatar } from './avatares.ts';
import { aplicar, reproducir } from './partida.ts';
import type { FilaTabla, Jugada, ModoProblema, Problema, RondaVisible } from './protocolo.ts';
import { leerJugada } from './tableroClase.ts';
import { Turno } from './turno.ts';

export const TEMAS = ['Mate en 1', 'Mate en 2', 'Clavada', 'Ataque doble', 'Descubierta', 'Final'];
export const LARGO_MAXIMO_TEMA = 40;
const MAXIMO_JUGADAS = 60;

/** Devuelve la posición completa, o qué le falla. Los datos finales del FEN se pueden omitir. */
export function leerFen(texto: string): { fen: string } | { error: string } {
  const partes = texto.trim().split(/\s+/);
  const fen = [...partes, ...['w', '-', '-', '0', '1'].slice(partes.length - 1)].join(' ');
  const piezas = partes[0] ?? '';
  if (texto.length > 100 || !/^[pnbrqkPNBRQK1-8/]+$/.test(piezas)) return { error: 'Ese texto no es una posición FEN.' };
  if (piezas.split('k').length !== 2 || piezas.split('K').length !== 2) {
    return { error: 'Tiene que haber un rey blanco y un rey negro.' };
  }
  try {
    const juego = new Chess(fen);
    const espera = juego.turn() === 'w' ? 'b' : 'w';
    const rey = juego.findPiece({ type: 'k', color: espera })[0];
    if (rey && juego.isAttacked(rey, juego.turn())) {
      return { error: 'El rey que no mueve está en jaque. Revisa a quién le toca (w: blancas, b: negras).' };
    }
    if (juego.moves().length === 0) return { error: 'En esa posición no hay ninguna jugada posible.' };
    return { fen };
  } catch {
    return { error: 'Esa posición FEN no es válida. Revisa que esté completa.' };
  }
}

/** Comprueba los datos que envía el profesor; devuelve un texto si algo falla. */
export function leerProblema(datos: { tema: unknown; fen: unknown; jugadas: unknown }): string | Omit<Problema, 'id' | 'usado'> {
  if (typeof datos.tema !== 'string' || typeof datos.fen !== 'string' || !Array.isArray(datos.jugadas)) {
    return 'Datos no válidos.';
  }
  const tema = datos.tema.trim() || 'Problema';
  if (tema.length > LARGO_MAXIMO_TEMA) return `El tema puede tener hasta ${LARGO_MAXIMO_TEMA} letras.`;
  const leido = leerFen(datos.fen);
  if ('error' in leido) return leido.error;
  if (datos.jugadas.length === 0) return 'Agrega al menos un movimiento correcto.';
  if (datos.jugadas.length > MAXIMO_JUGADAS) return 'La solución es demasiado larga.';
  const jugadas = datos.jugadas.map(leerJugada).filter((j) => j !== null);
  if (jugadas.length !== datos.jugadas.length) return 'Datos no válidos.';
  try {
    reproducir(jugadas, leido.fen);
  } catch {
    return 'Hay una jugada que no es legal en la solución.';
  }
  return { tema, fen: leido.fen, jugadas };
}

/** Mates que el estudiante podría encontrar y que la solución no acepta. */
export function otrosMates(fen: string, jugadas: readonly Jugada[]): string[] {
  const juego = new Chess(fen);
  const otros: string[] = [];
  jugadas.forEach((jugada, i) => {
    if (i % 2 === 0) {
      for (const m of juego.moves({ verbose: true })) {
        const esLaCorrecta = m.from === jugada.desde && m.to === jugada.hasta && m.promotion === jugada.corona;
        if (m.san.endsWith('#') && !esLaCorrecta) otros.push(m.san);
      }
    }
    aplicar(juego, jugada);
  });
  return otros;
}

interface Participante {
  nombre: string;
  avatar: IdAvatar;
}

interface Avance {
  quien: Participante;
  /** Jugadas de la solución que ya están en su tablero. */
  hechas: number;
  errores: number;
  fallo: RondaVisible['fallo'];
  tiempoMs: number | null;
}

/** Un problema habilitado: qué lleva hecho cada uno, o la clase entera si se resuelve entre todos. */
export class Ronda {
  readonly modo: ModoProblema;
  terminado = false;
  private readonly numero: number;
  private readonly problema: Problema;
  private readonly reloj: Turno | null;
  private readonly inicio = Date.now();
  private conSolucion = false;
  private readonly clase: Avance;
  /** Por nombre, para que quien sale y vuelve a entrar siga donde estaba. */
  private readonly avances = new Map<string, Avance>();

  constructor(numero: number, problema: Problema, limiteMs: number | null, alAcabarse: () => void) {
    this.numero = numero;
    this.problema = problema;
    this.modo = limiteMs === null ? 'todos' : 'contrarreloj';
    this.clase = this.nuevoAvance({ nombre: '', avatar: 'peon-heroe' });
    this.reloj = limiteMs === null ? null : new Turno(limiteMs, alAcabarse);
    this.reloj?.correr();
  }

  inscribir(quien: Participante & { papel: string }) {
    if (quien.papel !== 'estudiante' || this.terminado) return;
    const anterior = this.avances.get(quien.nombre);
    if (anterior) anterior.quien = quien;
    else this.avances.set(quien.nombre, this.nuevoAvance(quien));
  }

  resuelto(quien: Participante) {
    return this.avanceDe(quien).hechas >= this.problema.jugadas.length;
  }

  /** Anota el intento. Solo devuelve un texto si no se puede jugar; fallar no es un error. */
  intentar(quien: Participante, jugada: Jugada, numero: unknown): string | null {
    const avance = this.avanceDe(quien);
    const correcta = this.problema.jugadas[avance.hechas];
    if (this.terminado || !correcta) return 'Este problema ya terminó.';
    if (numero !== avance.hechas) return 'La posición cambió. Vuelve a mover.';
    if (jugada.desde !== correcta.desde || jugada.hasta !== correcta.hasta || jugada.corona !== correcta.corona) {
      avance.errores += 1;
      avance.fallo = { quien: quien.nombre, jugada: this.escribir(jugada, avance.hechas) };
      return null;
    }
    avance.fallo = null;
    // El rival responde solo.
    avance.hechas = Math.min(avance.hechas + 2, this.problema.jugadas.length);
    if (this.resuelto(quien)) avance.tiempoMs = Math.round((Date.now() - this.inicio) / 100) * 100;
    return null;
  }

  terminar() {
    this.terminado = true;
    this.reloj?.pausar();
  }

  mostrarSolucion() {
    this.terminar();
    this.conSolucion = true;
  }

  /** Lo que ve un estudiante, o el profesor si es null. Nunca incluye las jugadas que faltan. */
  visible(estudiante: Participante | null): RondaVisible {
    const { tema, fen, jugadas } = this.problema;
    const avance = estudiante ? this.avanceDe(estudiante) : this.clase;
    return {
      numero: this.numero,
      modo: this.modo,
      tema,
      fen,
      jugadas: this.conSolucion ? jugadas : jugadas.slice(0, avance.hechas),
      errores: avance.errores,
      fallo: avance.fallo,
      resuelto: avance.hechas >= jugadas.length,
      terminado: this.terminado,
      conSolucion: this.conSolucion,
      restanteMs: this.reloj?.restante ?? null,
      tabla: this.modo === 'contrarreloj' && (this.terminado || !estudiante) ? this.tabla() : null,
      porHacer: Math.ceil(jugadas.length / 2),
    };
  }

  /** Primero los que lo resolvieron, del más rápido al más lento; después, los que más avanzaron. */
  private tabla(): FilaTabla[] {
    return [...this.avances.values()]
      .map(({ quien, hechas, errores, tiempoMs }) => ({
        nombre: quien.nombre,
        avatar: quien.avatar,
        aciertos: Math.ceil(hechas / 2),
        errores,
        tiempoMs,
      }))
      .sort(
        (a, b) =>
          (a.tiempoMs ?? Number.MAX_SAFE_INTEGER) - (b.tiempoMs ?? Number.MAX_SAFE_INTEGER) ||
          b.aciertos - a.aciertos ||
          a.errores - b.errores,
      );
  }

  private avanceDe(quien: Participante): Avance {
    if (this.modo === 'todos') return this.clase;
    return this.avances.get(quien.nombre) ?? this.nuevoAvance(quien);
  }

  private nuevoAvance(quien: Participante): Avance {
    return { quien, hechas: 0, errores: 0, fallo: null, tiempoMs: null };
  }

  private escribir(jugada: Jugada, hechas: number): string {
    const juego = reproducir(this.problema.jugadas.slice(0, hechas), this.problema.fen);
    try {
      aplicar(juego, jugada);
      return juego.history().at(-1) ?? '';
    } catch {
      return `${jugada.desde}-${jugada.hasta}`;
    }
  }
}
