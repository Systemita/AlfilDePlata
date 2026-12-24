import { useState, type CSSProperties } from 'react';
import type { Chess } from 'chess.js';
import { Chessboard, defaultPieces } from 'react-chessboard';
import fondoTablero from '../assets/tablero-verde.webp';
import { destinosLegales, type Jugada, type PiezaCoronacion } from '../partida/partida.ts';

const CORONACIONES: { pieza: PiezaCoronacion; nombre: string }[] = [
  { pieza: 'q', nombre: 'Dama' },
  { pieza: 'r', nombre: 'Torre' },
  { pieza: 'b', nombre: 'Alfil' },
  { pieza: 'n', nombre: 'Caballo' },
];

interface Props {
  juego: Chess;
  ultima?: Jugada;
  girado: boolean;
  alMover: (jugada: Jugada) => void;
}

export function Tablero({ juego, ultima, girado, alMover }: Props) {
  const [elegida, setElegida] = useState<string | null>(null);
  const [coronando, setCoronando] = useState<Jugada | null>(null);
  const terminada = juego.isGameOver();
  const destinos = elegida && !terminada ? destinosLegales(juego, elegida) : [];

  function intentar(desde: string, hasta: string): boolean {
    const opciones = terminada ? [] : destinosLegales(juego, desde).filter((m) => m.to === hasta);
    if (opciones.length === 0) return false;
    setElegida(null);
    if (opciones.some((m) => m.promotion)) {
      setCoronando({ desde, hasta });
      return false;
    }
    alMover({ desde, hasta });
    return true;
  }

  function tocar(casilla: string, pieza: { pieceType: string } | null) {
    if (coronando) return;
    if (elegida && intentar(elegida, casilla)) return;
    const esPropia = pieza?.pieceType[0] === juego.turn();
    setElegida(esPropia && casilla !== elegida ? casilla : null);
  }

  const estilos: Record<string, CSSProperties> = {};
  if (ultima) {
    estilos[ultima.desde] = { background: 'rgb(255 214 40 / 50%)' };
    estilos[ultima.hasta] = { background: 'rgb(255 214 40 / 68%)' };
  }
  if (elegida) estilos[elegida] = { background: '#ffd21a' };
  for (const { to, captured } of destinos) {
    estilos[to] = {
      ...estilos[to],
      backgroundImage: captured
        ? 'radial-gradient(circle, transparent 58%, rgb(31 31 31 / 55%) 60%)'
        : 'radial-gradient(circle, rgb(31 31 31 / 50%) 17%, transparent 19%)',
    };
  }

  return (
    <div className="tablero">
      <Chessboard
        options={{
          id: 'clase',
          position: juego.fen(),
          boardOrientation: girado ? 'black' : 'white',
          squareStyles: estilos,
          // La imagen trae las 64 casillas dibujadas; sirve igual con el tablero girado.
          boardStyle: { background: `url("${fondoTablero}") 0 0 / 100% 100%` },
          lightSquareStyle: { backgroundColor: 'transparent' },
          darkSquareStyle: { backgroundColor: 'transparent' },
          lightSquareNotationStyle: { color: '#5a3014', fontWeight: 700 },
          darkSquareNotationStyle: { color: '#fff3dc', fontWeight: 700 },
          dropSquareStyle: { boxShadow: 'inset 0 0 0 4px #ffd21a' },
          dragActivationDistance: 4,
          canDragPiece: ({ piece }) => !terminada && !coronando && piece.pieceType[0] === juego.turn(),
          onPieceDrag: ({ square }) => setElegida(square),
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (targetSquare === sourceSquare) return false;
            setElegida(null);
            return targetSquare !== null && intentar(sourceSquare, targetSquare);
          },
          onSquareClick: ({ square, piece }) => tocar(square, piece),
        }}
      />
      {coronando && (
        <div className="coronacion" role="dialog" aria-label="Elige la pieza para coronar">
          <div>
            {CORONACIONES.map(({ pieza, nombre }) => {
              const Dibujo = defaultPieces[`${juego.turn()}${pieza.toUpperCase()}`]!;
              return (
                <button
                  key={pieza}
                  aria-label={nombre}
                  autoFocus={pieza === 'q'}
                  onClick={() => {
                    setCoronando(null);
                    alMover({ ...coronando, corona: pieza });
                  }}
                >
                  <Dibujo />
                </button>
              );
            })}
            <button className="cancelar" onClick={() => setCoronando(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
