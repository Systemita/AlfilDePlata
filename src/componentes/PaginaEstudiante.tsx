import { useMemo, useState } from 'react';
import { reproducir } from '../../compartido/partida.ts';
import type { IdAvatar } from '../../compartido/avatares.ts';
import { SIN_MARCAS, type Companero, type EstadoTablero, type Jugada } from '../../compartido/protocolo.ts';
import type { CambiarTablero, Pedir, TurnoLocal } from '../conexion/useSesion.ts';
import { AvisoTurno } from './AvisoTurno.tsx';
import { Companeros } from './Companeros.tsx';
import { Estado } from './Estado.tsx';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Marco } from './Marco.tsx';
import { Tablero } from './Tablero.tsx';

interface Props {
  nombre: string;
  avatar: IdAvatar;
  companeros: Companero[];
  tablero: EstadoTablero;
  turno: TurnoLocal | null;
  mano: boolean;
  conectado: boolean;
  cambiarTablero: CambiarTablero;
  pedir: Pedir;
  alSalir: () => void;
}

export function PaginaEstudiante({
  nombre,
  avatar,
  companeros,
  tablero,
  turno,
  mano,
  conectado,
  cambiarTablero,
  pedir,
  alSalir,
}: Props) {
  const { jugadas, marcas, ilegal } = tablero;
  const [girado, setGirado] = useState(false);
  const juego = useMemo(() => reproducir(jugadas), [jugadas]);
  const meToca = turno?.esTuyo === true;

  function mover(jugada: Jugada, legal: boolean) {
    cambiarTablero(
      { tipo: 'mover', jugada, numero: jugadas.length },
      legal
        ? { jugadas: [...jugadas, jugada], marcas: SIN_MARCAS, ilegal: null }
        : { jugadas, marcas: SIN_MARCAS, ilegal: jugada },
    );
  }

  return (
    <Marco quien={nombre} avatar={avatar} alSalir={alSalir}>
      <h1 className="oculto">Tablero de la clase</h1>
      <Tablero
        juego={juego}
        ultima={jugadas.at(-1)}
        marcas={marcas}
        ilegal={ilegal}
        girado={girado}
        alMover={meToca && conectado ? mover : undefined}
        admiteIlegales
      />
      <aside>
        <Estado juego={juego} ilegal={ilegal} />
        {ilegal && <p>El profesor la va a explicar y luego la deshará.</p>}
        <AvisoTurno turno={turno} />
        <div className="controles">
          {!meToca && (
            <button
              className="principal"
              aria-pressed={mano}
              disabled={!conectado}
              onClick={() => void pedir({ tipo: 'mano', levantada: !mano })}
            >
              {mano ? '✋ Bajar la mano' : 'Levantar la mano'}
            </button>
          )}
          <button className="secundario" onClick={() => setGirado((g) => !g)}>
            Girar tablero
          </button>
        </div>
        <ListaJugadas juego={juego} ayuda="Aquí aparecerán las jugadas. Para mover, levanta la mano." />
        <Companeros lista={companeros} yo={nombre} />
      </aside>
    </Marco>
  );
}
