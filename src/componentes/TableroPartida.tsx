import { useMemo, useState } from 'react';
import { estadoDe, reproducir } from '../../compartido/partida.ts';
import type { Color, Jugada } from '../../compartido/protocolo.ts';
import type { PartidaLocal } from '../conexion/useSesion.ts';
import { Avatar } from './Avatar.tsx';
import { Tablero } from './Tablero.tsx';
import { useRefresco } from './useRefresco.ts';

const POCO_TIEMPO_MS = 20_000;

function escribirTiempo(ms: number) {
  const segundos = Math.ceil(ms / 1000);
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const dos = (n: number) => String(n).padStart(2, '0');
  return horas ? `${horas}:${dos(minutos)}:${dos(segundos % 60)}` : `${minutos}:${dos(segundos % 60)}`;
}

function Jugador({ partida, color }: { partida: PartidaLocal; color: Color }) {
  const corre = partida.corre === color;
  useRefresco(corre);
  const { nombre, avatar, conectado, ilegales, restanteMs } = partida.jugadores[color];
  const queda = Math.max(0, restanteMs - (corre ? performance.now() - partida.recibida : 0));
  return (
    <div className="jugador">
      <Avatar cual={avatar} />
      <span>
        {nombre}
        {ilegales > 0 && <small>Ilegales: {ilegales}</small>}
        {!conectado && <small>Sin conexión</small>}
      </span>
      <b className={corre ? (queda < POCO_TIEMPO_MS ? 'corre poco' : 'corre') : undefined} aria-label={`Tiempo de ${nombre}`}>
        {escribirTiempo(queda)}
      </b>
    </div>
  );
}

interface Props {
  partida: PartidaLocal;
  /** La que atiende el profesor, si alguna: las demás con una ilegal esperan. */
  atendiendo: string | null;
  girado?: boolean;
  /** Sin esto, solo se mira. */
  alMover?: (jugada: Jugada, numero: number) => Promise<unknown>;
  /** El jugador puede equivocarse; el profesor ve las casillas posibles. */
  admiteIlegales?: boolean;
  alDibujar?: (desde: string, hasta: string) => void;
  dibujando?: boolean;
}

/** Una partida con los dos jugadores y sus relojes. */
export function TableroPartida({ partida, atendiendo, girado = false, alMover, admiteIlegales, alDibujar, dibujando }: Props) {
  const { id, tablero, jugadores, pausada, resultado } = partida;
  const { jugadas, marcas, ilegal } = tablero;
  const [intento, setIntento] = useState<{ jugada: Jugada; legal: boolean; numero: number } | null>(null);
  // Mientras el servidor responde, la pieza se queda donde la soltó.
  const pendiente = intento?.numero === jugadas.length && !ilegal ? intento : null;
  const enTablero = useMemo(() => (pendiente?.legal ? [...jugadas, pendiente.jugada] : jugadas), [jugadas, pendiente]);
  const juego = useMemo(() => reproducir(enTablero), [enTablero]);
  const abajo: Color = girado ? 'b' : 'w';

  async function mover(jugada: Jugada, legal: boolean) {
    setIntento({ jugada, legal, numero: jugadas.length });
    await alMover?.(jugada, jugadas.length);
    setIntento(null);
  }

  const culpable = jugadores[juego.turn()].nombre;
  const espera = ilegal !== null && atendiendo !== id;
  const estado = resultado
    ? `${resultado.puntos} · ${resultado.motivo}`
    : ilegal
      ? `Jugada ilegal de ${culpable}`
      : pausada
        ? 'Partida en pausa'
        : estadoDe(juego);
  return (
    <div className="partida">
      <Jugador partida={partida} color={abajo === 'w' ? 'b' : 'w'} />
      <div className={espera ? 'zona-partida gris' : 'zona-partida'}>
        <Tablero
          id={id}
          juego={juego}
          ultima={enTablero.at(-1)}
          marcas={marcas}
          ilegal={ilegal ?? (pendiente && !pendiente.legal ? pendiente.jugada : null)}
          girado={girado}
          alMover={alMover && !intento && !resultado ? mover : undefined}
          admiteIlegales={admiteIlegales}
          alDibujar={alDibujar}
          dibujando={dibujando}
        />
        {espera && (
          <div className="cartel" role="status">
            <strong>Jugada ilegal de {culpable}</strong>
            El profesor se encuentra en otro tablero. En breve atenderá este.
          </div>
        )}
      </div>
      <Jugador partida={partida} color={abajo} />
      <p className={ilegal ? 'partida-estado ilegal' : 'partida-estado'} role="status">
        {estado}
      </p>
    </div>
  );
}
