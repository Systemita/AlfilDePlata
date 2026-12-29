import { useEffect, useState } from 'react';
import type { IdAvatar } from '../../compartido/avatares.ts';
import { reproducir } from '../../compartido/partida.ts';
import type { Color, Puntos } from '../../compartido/protocolo.ts';
import type { PartidaLocal, Pedir, VersusLocal } from '../conexion/useSesion.ts';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Lobby, TablaPartidas } from './Lobby.tsx';
import { Marco } from './Marco.tsx';
import { TableroPartida } from './TableroPartida.tsx';
import { useConfirmar } from './useConfirmar.ts';

/** Lo que el jugador se queda viendo su resultado antes de pasar al Lobby. */
const ESPERA_FINAL_MS = 6000;

function comoTermino(puntos: Puntos, color: Color) {
  if (puntos === '½-½') return 'Tablas';
  return (puntos === '1-0') === (color === 'w') ? '¡Ganaste!' : 'Perdiste';
}

interface Props {
  nombre: string;
  avatar: IdAvatar;
  versus: VersusLocal;
  conectado: boolean;
  pedir: Pedir;
  alSalir: () => void;
}

export function VersusEstudiante({ nombre, avatar, versus, conectado, pedir, alSalir }: Props) {
  const { ronda, partidas } = versus;
  const [enLobbyTras, setEnLobbyTras] = useState<string | null>(null);
  const mia = ronda.mia && partidas.find((p) => p.id === ronda.mia!.id);

  if (mia && ronda.mia && enLobbyTras !== mia.id) {
    return (
      <Marco quien={nombre} avatar={avatar} alSalir={alSalir} distribucion="con-relojes">
        <PartidaJugador
          key={mia.id}
          partida={mia}
          color={ronda.mia.color}
          atendiendo={ronda.atendiendo}
          conectado={conectado}
          pedir={pedir}
          alLobby={() => setEnLobbyTras(mia.id)}
        />
      </Marco>
    );
  }
  return (
    <Marco quien={nombre} avatar={avatar} alSalir={alSalir} distribucion="lobby">
      <h1>{ronda.terminada ? 'Terminaron las partidas' : 'Lobby'}</h1>
      {ronda.terminada ? (
        <p>El profesor decide si hay otra ronda o si vuelven a la clase.</p>
      ) : (
        <>
          <p>{mia ? 'Tu partida terminó.' : 'En esta ronda no juegas.'} Mira las partidas mientras empieza la próxima.</p>
          <Lobby versus={versus} />
        </>
      )}
      <TablaPartidas partidas={partidas} yo={nombre} />
    </Marco>
  );
}

interface PropsPartida {
  partida: PartidaLocal;
  color: Color;
  atendiendo: string | null;
  conectado: boolean;
  pedir: Pedir;
  alLobby: () => void;
}

function PartidaJugador({ partida, color, atendiendo, conectado, pedir, alLobby }: PropsPartida) {
  const { tablero, pausada, resultado, pideTablas } = partida;
  const [aviso, setAviso] = useState('');
  const rendirse = useConfirmar(() => void pedir({ tipo: 'rendirse' }));
  const terminada = resultado !== null;
  const rival = partida.jugadores[color === 'w' ? 'b' : 'w'].nombre;
  const juego = reproducir(tablero.jugadas);
  const meToca = juego.turn() === color;

  useEffect(() => {
    if (!terminada) return;
    const espera = setTimeout(alLobby, ESPERA_FINAL_MS);
    return () => clearTimeout(espera);
    // Solo cuenta desde que termina: `alLobby` cambia en cada dibujo.
  }, [terminada]);

  async function tablas(que: 'pedir' | 'aceptar' | 'rechazar') {
    const respuesta = await pedir({ tipo: 'tablas', que });
    setAviso(respuesta.ok ? '' : respuesta.error);
  }

  return (
    <>
      <h1 className="oculto">Tu partida</h1>
      <TableroPartida
        partida={partida}
        atendiendo={atendiendo}
        girado={color === 'b'}
        alMover={
          meToca && conectado && !pausada && !tablero.ilegal
            ? (jugada, numero) => {
                setAviso('');
                return pedir({ tipo: 'jugar', jugada, numero });
              }
            : undefined
        }
        admiteIlegales
      />
      <aside>
        {resultado ? (
          <>
            <p className="resultado" role="status">
              {comoTermino(resultado.puntos, color)}
            </p>
            <p>{resultado.motivo}.</p>
            <button onClick={alLobby}>Ir al Lobby</button>
          </>
        ) : (
          <>
            <p className="estado">Llevas las {color === 'w' ? 'blancas' : 'negras'}</p>
            <p role="status">
              {tablero.ilegal
                ? 'Hubo una jugada ilegal. El profesor decidirá cómo sigue.'
                : pausada
                  ? 'El profesor puso la partida en pausa.'
                  : meToca
                    ? 'Te toca mover.'
                    : `Mueve ${rival}.`}
            </p>
            {pideTablas !== null && pideTablas !== color && (
              <div className="alerta" role="alert">
                <p>{rival} te pide tablas.</p>
                <div className="controles">
                  <button onClick={() => void tablas('aceptar')}>Aceptar tablas</button>
                  <button className="secundario" onClick={() => void tablas('rechazar')}>
                    Seguir jugando
                  </button>
                </div>
              </div>
            )}
            <div className="controles">
              <button
                className="secundario"
                disabled={!conectado || pideTablas !== null}
                onClick={() => void tablas('pedir')}
              >
                {pideTablas === color ? 'Tablas pedidas…' : 'Pedir tablas'}
              </button>
              <button
                className={rendirse.confirmando ? 'peligro' : 'secundario'}
                disabled={!conectado}
                onClick={rendirse.pulsar}
              >
                {rendirse.confirmando ? 'Confirmar: me rindo' : 'Rendirse'}
              </button>
            </div>
            {aviso && (
              <p className="aviso" role="alert">
                {aviso}
              </p>
            )}
          </>
        )}
        <ListaJugadas juego={juego} ayuda="Aquí aparecerán las jugadas de tu partida." />
      </aside>
    </>
  );
}
