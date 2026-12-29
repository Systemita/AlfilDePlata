import { useState, type CSSProperties } from 'react';
import type { Chess } from 'chess.js';
import { Chessboard, defaultArrowOptions, defaultPieces } from 'react-chessboard';
import fondoTablero from '../assets/tablero-verde.webp';
import { destinosLegales, esIlegalMostrable } from '../../compartido/partida.ts';
import { SIN_MARCAS, type Jugada, type Marcas, type PiezaCoronacion } from '../../compartido/protocolo.ts';

const COLOR_MARCA = '#f07800';

const CORONACIONES: { pieza: PiezaCoronacion; nombre: string }[] = [
  { pieza: 'q', nombre: 'Dama' },
  { pieza: 'r', nombre: 'Torre' },
  { pieza: 'b', nombre: 'Alfil' },
  { pieza: 'n', nombre: 'Caballo' },
];

interface Props {
  /** Distinto en cada tablero si hay varios a la vista. */
  id?: string;
  juego: Chess;
  ultima?: Jugada;
  girado: boolean;
  /** Sin esto, el tablero es solo para mirar. */
  alMover?: (jugada: Jugada, legal: boolean) => void;
  /** Deja hacer jugadas ilegales y no muestra las casillas posibles, para que el estudiante piense. */
  admiteIlegales?: boolean;
  /** Jugada ilegal a la vista. */
  ilegal?: Jugada | null;
  marcas?: Marcas;
  /** Recibe la casilla inicial y la final; si son la misma, se marca la casilla. */
  alDibujar?: (desde: string, hasta: string) => void;
  /** Con el modo dibujo activo, tocar casillas dibuja en vez de mover. */
  dibujando?: boolean;
}

/** Las piezas como quedan tras una jugada que las reglas no permiten. */
function posicionConIlegal(juego: Chess, { desde, hasta }: Jugada) {
  const piezas: Record<string, { pieceType: string }> = {};
  for (const casilla of juego.board().flat()) {
    if (casilla) piezas[casilla.square] = { pieceType: `${casilla.color}${casilla.type.toUpperCase()}` };
  }
  const movida = piezas[desde];
  delete piezas[desde];
  if (movida) piezas[hasta] = movida;
  return piezas;
}

export function Tablero({
  id = 'clase',
  juego,
  ultima,
  girado,
  alMover,
  admiteIlegales = false,
  ilegal = null,
  marcas = SIN_MARCAS,
  alDibujar,
  dibujando = false,
}: Props) {
  const [clavePosicion, setClavePosicion] = useState('');
  const [elegida, setElegida] = useState<string | null>(null);
  const [coronando, setCoronando] = useState<Jugada | null>(null);
  const [inicioDibujo, setInicioDibujo] = useState<string | null>(null);
  const [eraDibujando, setEraDibujando] = useState(dibujando);
  if (eraDibujando !== dibujando) {
    setEraDibujando(dibujando);
    setElegida(null);
    setInicioDibujo(null);
  }
  const bloqueado = !alMover || ilegal !== null || juego.isGameOver();
  // Si cambia la posición o el permiso, se olvida lo que estaba a medio hacer.
  const clave = `${juego.fen()} ${bloqueado}`;
  if (clave !== clavePosicion) {
    setClavePosicion(clave);
    setElegida(null);
    setCoronando(null);
  }
  const destinos = elegida && !bloqueado && !admiteIlegales ? destinosLegales(juego, elegida) : [];

  function intentar(desde: string, hasta: string): boolean {
    const opciones = bloqueado ? [] : destinosLegales(juego, desde).filter((m) => m.to === hasta);
    if (opciones.length === 0) {
      if (bloqueado || !admiteIlegales || !esIlegalMostrable(juego, { desde, hasta })) return false;
      setElegida(null);
      alMover?.({ desde, hasta }, false);
      return true;
    }
    setElegida(null);
    if (opciones.some((m) => m.promotion)) {
      setCoronando({ desde, hasta });
      return false;
    }
    alMover?.({ desde, hasta }, true);
    return true;
  }

  function tocar(casilla: string, pieza: { pieceType: string } | null) {
    if (coronando) return;
    if (dibujando) {
      if (inicioDibujo) alDibujar?.(inicioDibujo, casilla);
      setInicioDibujo(inicioDibujo ? null : casilla);
      return;
    }
    if (bloqueado) return;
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

  if (ilegal) {
    for (const casilla of [ilegal.desde, ilegal.hasta]) estilos[casilla] = { background: 'rgb(214 0 28 / 75%)' };
  }
  for (const casilla of marcas.casillas) {
    estilos[casilla] = { ...estilos[casilla], boxShadow: `inset 0 0 0 5px ${COLOR_MARCA}` };
  }
  if (inicioDibujo) estilos[inicioDibujo] = { ...estilos[inicioDibujo], boxShadow: `inset 0 0 0 3px ${COLOR_MARCA}` };

  return (
    <div className="tablero">
      <Chessboard
        options={{
          // La biblioteca lo usa como selector CSS: tiene que empezar por una letra.
          id: `tablero-${id}`,
          position: ilegal ? posicionConIlegal(juego, ilegal) : juego.fen(),
          boardOrientation: girado ? 'black' : 'white',
          squareStyles: estilos,
          // La imagen trae las 64 casillas dibujadas; sirve igual con el tablero girado.
          boardStyle: { background: `url("${fondoTablero}") 0 0 / 100% 100%` },
          lightSquareStyle: { backgroundColor: 'transparent' },
          darkSquareStyle: { backgroundColor: 'transparent' },
          lightSquareNotationStyle: { color: '#5a3014', fontWeight: 700 },
          darkSquareNotationStyle: { color: '#fff3dc', fontWeight: 700 },
          dropSquareStyle: { boxShadow: 'inset 0 0 0 4px #ffd21a' },
          arrows: marcas.flechas.map(({ desde, hasta }) => ({ startSquare: desde, endSquare: hasta, color: COLOR_MARCA })),
          arrowOptions: { ...defaultArrowOptions, opacity: 0.85 },
          // Las flechas las llevamos nosotros, para compartirlas con la clase.
          allowDrawingArrows: false,
          onSquareMouseDown: ({ square }, e) => {
            if (e.button === 2 && alDibujar) setInicioDibujo(square);
          },
          onSquareMouseUp: ({ square }, e) => {
            if (e.button !== 2 || !alDibujar) return;
            if (inicioDibujo) alDibujar(inicioDibujo, square);
            setInicioDibujo(null);
          },
          dragActivationDistance: 4,
          canDragPiece: ({ piece }) => !bloqueado && !dibujando && !coronando && piece.pieceType[0] === juego.turn(),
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
                    alMover?.({ ...coronando, corona: pieza }, true);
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
