import type { Chess } from 'chess.js';
import { estadoDe } from '../../compartido/partida.ts';
import type { Jugada } from '../../compartido/protocolo.ts';

export function Estado({ juego, ilegal }: { juego: Chess; ilegal: Jugada | null }) {
  return (
    <p className={ilegal ? 'estado ilegal' : 'estado'} role="status">
      {ilegal ? `Jugada ilegal: de ${ilegal.desde} a ${ilegal.hasta}.` : estadoDe(juego)}
    </p>
  );
}
