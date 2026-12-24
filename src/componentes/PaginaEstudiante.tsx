import { estadoDe } from '../partida/partida.ts';
import { usePartida } from '../partida/usePartida.ts';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Marco } from './Marco.tsx';
import { Tablero } from './Tablero.tsx';

export function PaginaEstudiante({ nombre, alSalir }: { nombre: string; alSalir: () => void }) {
  // Punto 3 del plan: este tablero pasará a ser el mismo para toda la clase.
  const { juego, ultima, girado, mover, girar } = usePartida();
  return (
    <Marco quien={nombre} alSalir={alSalir}>
      <h1 className="oculto">Tablero de la clase</h1>
      <Tablero juego={juego} ultima={ultima} girado={girado} alMover={mover} />
      <aside>
        <p className="estado" role="status">
          {estadoDe(juego)}
        </p>
        <div className="controles">
          <button onClick={girar}>Girar tablero</button>
        </div>
        <ListaJugadas juego={juego} />
      </aside>
    </Marco>
  );
}
