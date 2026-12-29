import { useEffect, useMemo, useState } from 'react';
import { enEspanol, reproducir } from '../../compartido/partida.ts';
import type { Jugada } from '../../compartido/protocolo.ts';
import type { RondaLocal } from '../conexion/useSesion.ts';
import { Tablero } from './Tablero.tsx';

const PAUSA_ENTRE_JUGADAS_MS = 800;

/** Muestra las jugadas nuevas de una en una, para que se vea la respuesta del rival y la solución. */
function useDeUnaEnUna(jugadas: Jugada[]) {
  const [vistas, setVistas] = useState(jugadas.length);
  const [total, setTotal] = useState(jugadas.length);
  if (total !== jugadas.length) {
    setTotal(jugadas.length);
    setVistas(Math.min(total + 1, jugadas.length));
  }
  const faltan = vistas < jugadas.length;
  useEffect(() => {
    if (!faltan) return;
    const espera = setTimeout(() => setVistas((n) => n + 1), PAUSA_ENTRE_JUGADAS_MS);
    return () => clearTimeout(espera);
  }, [faltan, vistas]);
  return vistas;
}

interface Props {
  ronda: RondaLocal;
  girado: boolean;
  /** Nombre de quien mira, para no decirle su propio nombre al fallar. */
  yo?: string;
  /** Sin esto, solo se mira. */
  alResolver?: (jugada: Jugada, numero: number) => Promise<unknown>;
}

export function TableroProblema({ ronda, girado, yo, alResolver }: Props) {
  const { jugadas, fen, fallo } = ronda;
  const vistas = useDeUnaEnUna(jugadas);
  const [intento, setIntento] = useState<{ jugada: Jugada; legal: boolean; numero: number } | null>(null);
  // Mientras el servidor responde, la pieza se queda donde la soltó.
  const pendiente = intento?.numero === jugadas.length ? intento : null;
  const enTablero = useMemo(
    () => [...jugadas.slice(0, vistas), ...(pendiente?.legal ? [pendiente.jugada] : [])],
    [jugadas, vistas, pendiente],
  );
  const juego = useMemo(() => reproducir(enTablero, fen), [enTablero, fen]);
  const puede = alResolver && !intento && vistas === jugadas.length && !ronda.terminado && !ronda.resuelto;

  async function mover(jugada: Jugada, legal: boolean) {
    setIntento({ jugada, legal, numero: jugadas.length });
    await alResolver?.(jugada, jugadas.length);
    setIntento(null);
  }

  return (
    <div>
      <Tablero
        juego={juego}
        ultima={enTablero.at(-1)}
        ilegal={pendiente && !pendiente.legal ? pendiente.jugada : null}
        girado={girado !== fen.includes(' b ')}
        alMover={puede ? mover : undefined}
        admiteIlegales
      />
      <div className="veredicto" role="status">
        {ronda.conSolucion ? (
          'Esta es la solución'
        ) : fallo ? (
          <span key={ronda.errores} className="mal">
            <b aria-label="Incorrecto">✕</b>
          </span>
        ) : (
          jugadas.length > 0 && (
            <span className="bien">{ronda.resuelto ? '✓ ¡Problema resuelto!' : '✓ ¡Correcto! Sigue.'}</span>
          )
        )}
        {fallo && !ronda.conSolucion && (
          <span>{fallo.quien === yo ? 'No es esa jugada' : `${fallo.quien} probó ${enEspanol(fallo.jugada)}`}</span>
        )}
      </div>
    </div>
  );
}
