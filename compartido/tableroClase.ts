import type { Chess } from 'chess.js';
import { aplicar, esIlegalMostrable, reproducir } from './partida.ts';
import {
  MAXIMO_FLECHAS,
  SIN_MARCAS,
  type EstadoTablero,
  type Jugada,
  type Marcas,
  type PeticionTablero,
} from './protocolo.ts';

const esCasilla = (valor: unknown): valor is string => typeof valor === 'string' && /^[a-h][1-8]$/.test(valor);

/** Copia solo los datos esperados; devuelve null si algo no es válido. */
export function leerJugada(valor: Partial<Jugada> | undefined): Jugada | null {
  const { desde, hasta, corona } = valor ?? {};
  if (!esCasilla(desde) || !esCasilla(hasta)) return null;
  if (corona === undefined) return { desde, hasta };
  return ['q', 'r', 'b', 'n'].includes(corona) ? { desde, hasta, corona } : null;
}

function leerMarcas(valor: Partial<Marcas> | undefined): Marcas | null {
  const { flechas, casillas } = valor ?? {};
  if (!Array.isArray(flechas) || !Array.isArray(casillas)) return null;
  if (flechas.length > MAXIMO_FLECHAS || casillas.length > 64 || !casillas.every(esCasilla)) return null;
  if (!flechas.every((f) => esCasilla(f?.desde) && esCasilla(f?.hasta))) return null;
  return { flechas: flechas.map(({ desde, hasta }) => ({ desde, hasta })), casillas: [...casillas] };
}

/** El tablero que ve toda la clase. */
export class TableroClase {
  private juego: Chess = reproducir([]);
  private jugadas: Jugada[] = [];
  private marcas: Marcas = SIN_MARCAS;
  private ilegal: Jugada | null = null;

  get estado(): EstadoTablero {
    return { jugadas: [...this.jugadas], marcas: this.marcas, ilegal: this.ilegal };
  }

  /** Solo para consultar. */
  get posicion() {
    return this.juego;
  }

  get detenido() {
    return this.ilegal !== null;
  }

  /**
   * Aplica el cambio, o devuelve por qué no se puede.
   * Con `muestraIlegales`, una jugada ilegal queda a la vista y detiene el tablero hasta deshacerla.
   */
  cambiar(peticion: PeticionTablero, muestraIlegales = false): string | null {
    switch (peticion.tipo) {
      case 'mover': {
        const jugada = leerJugada(peticion.jugada);
        if (!jugada) return 'Jugada no válida.';
        if (peticion.numero !== this.jugadas.length) return 'La posición cambió. Vuelve a mover.';
        if (this.ilegal) return 'Hay una jugada ilegal en el tablero. Primero hay que deshacerla.';
        if (this.juego.isGameOver()) return 'La partida ya terminó.';
        try {
          aplicar(this.juego, jugada);
        } catch {
          if (!muestraIlegales || !esIlegalMostrable(this.juego, jugada)) return 'Esa jugada no es legal.';
          this.ilegal = jugada;
          this.marcas = SIN_MARCAS;
          return null;
        }
        this.jugadas.push(jugada);
        this.marcas = SIN_MARCAS;
        return null;
      }
      case 'deshacer':
        if (this.ilegal) this.ilegal = null;
        else {
          this.jugadas.pop();
          this.juego.undo();
        }
        this.marcas = SIN_MARCAS;
        return null;
      case 'reiniciar':
        this.jugadas = [];
        this.ilegal = null;
        this.juego = reproducir([]);
        this.marcas = SIN_MARCAS;
        return null;
      case 'marcar': {
        const marcas = leerMarcas(peticion.marcas);
        if (!marcas) return 'Dibujo no válido.';
        this.marcas = marcas;
        return null;
      }
    }
  }
}
