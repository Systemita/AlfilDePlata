// Reglas del ajedrez y textos de la partida.
import { Chess, type Square } from 'chess.js';

import type { Jugada } from './protocolo.ts';

/** Reconstruye la partida desde el inicio, o desde la posición dada, para conservar el historial (tablas por repetición). */
export function reproducir(jugadas: readonly Jugada[], fen?: string): Chess {
  const juego = new Chess(fen);
  for (const jugada of jugadas) aplicar(juego, jugada);
  return juego;
}

/** Mueve en la partida dada. Lanza un error si la jugada es ilegal. */
export function aplicar(juego: Chess, { desde, hasta, corona }: Jugada) {
  juego.move({ from: desde, to: hasta, promotion: corona });
}

export function destinosLegales(juego: Chess, casilla: string) {
  return juego.moves({ square: casilla as Square, verbose: true });
}

/**
 * Una jugada ilegal que vale la pena mostrar: mueve una pieza de quien juega a otra casilla
 * que no ocupa una pieza propia. Lo demás se toma como un toque por accidente.
 */
export function esIlegalMostrable(juego: Chess, { desde, hasta }: Jugada): boolean {
  const turno = juego.turn();
  return (
    desde !== hasta && juego.get(desde as Square)?.color === turno && juego.get(hasta as Square)?.color !== turno
  );
}

export function estadoDe(juego: Chess): string {
  const turno = juego.turn() === 'w' ? 'blancas' : 'negras';
  if (juego.isCheckmate()) return `Jaque mate. Ganan las ${turno === 'blancas' ? 'negras' : 'blancas'}.`;
  if (juego.isStalemate()) return 'Tablas por ahogado.';
  if (juego.isThreefoldRepetition()) return 'Tablas por triple repetición.';
  if (juego.isInsufficientMaterial()) return 'Tablas por material insuficiente.';
  if (juego.isDrawByFiftyMoves()) return 'Tablas por la regla de los 50 movimientos.';
  return `${juego.isCheck() ? 'Jaque. ' : ''}Juegan las ${turno}.`;
}

/** Cambia las iniciales inglesas de las piezas por las españolas: K→R, Q→D, R→T, B→A, N→C. */
export function enEspanol(san: string): string {
  const letras: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };
  return san.replace(/[KQRBN]/g, (letra) => letras[letra] ?? letra);
}
