import { useMemo, useState } from 'react';
import { estadoDe, reproducir } from '../../compartido/partida.ts';
import type { EstadoTablero } from '../../compartido/protocolo.ts';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Marco } from './Marco.tsx';
import { Tablero } from './Tablero.tsx';

interface Props {
  nombre: string;
  tablero: EstadoTablero;
  alSalir: () => void;
}

export function PaginaEstudiante({ nombre, tablero, alSalir }: Props) {
  const [girado, setGirado] = useState(false);
  const juego = useMemo(() => reproducir(tablero.jugadas), [tablero.jugadas]);
  return (
    <Marco quien={nombre} alSalir={alSalir}>
      <h1 className="oculto">Tablero de la clase</h1>
      <Tablero juego={juego} ultima={tablero.jugadas.at(-1)} marcas={tablero.marcas} girado={girado} />
      <aside>
        <p className="estado" role="status">
          {estadoDe(juego)}
        </p>
        <div className="controles">
          <button onClick={() => setGirado((g) => !g)}>Girar tablero</button>
        </div>
        <ListaJugadas juego={juego} ayuda="El profesor mueve las piezas y aquí verás cada jugada." />
      </aside>
    </Marco>
  );
}
