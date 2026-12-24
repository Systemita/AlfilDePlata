import type { Chess } from 'chess.js';
import { aplicar, reproducir } from './partida.ts';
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
function leerJugada(valor: Partial<Jugada> | undefined): Jugada | null {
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

  get estado(): EstadoTablero {
    return { jugadas: [...this.jugadas], marcas: this.marcas };
  }

  /** Aplica el cambio, o devuelve por qué no se puede. */
  cambiar(peticion: PeticionTablero): string | null {
    switch (peticion.tipo) {
      case 'mover': {
        const jugada = leerJugada(peticion.jugada);
        if (!jugada) return 'Jugada no válida.';
        if (peticion.numero !== this.jugadas.length) return 'La posición cambió. Vuelve a mover.';
        if (this.juego.isGameOver()) return 'La partida ya terminó.';
        try {
          aplicar(this.juego, jugada);
        } catch {
          return 'Esa jugada no es legal.';
        }
        this.jugadas.push(jugada);
        this.marcas = SIN_MARCAS;
        return null;
      }
      case 'deshacer':
        this.jugadas.pop();
        this.juego.undo();
        this.marcas = SIN_MARCAS;
        return null;
      case 'reiniciar':
        this.jugadas = [];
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
