import type { Estudiante } from '../../compartido/protocolo.ts';
import type { Pedir } from '../conexion/useSesion.ts';
import { estadoDe } from '../partida/partida.ts';
import { usePartida } from '../partida/usePartida.ts';
import { CambiarClaves } from './CambiarClaves.tsx';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Marco } from './Marco.tsx';
import { Tablero } from './Tablero.tsx';

interface Props {
  estudiantes: Estudiante[];
  pedir: Pedir;
  alSalir: () => void;
}

export function PaginaProfesor({ estudiantes, pedir, alSalir }: Props) {
  const { juego, ultima, girado, vacia, mover, deshacer, reiniciar, girar } = usePartida();
  return (
    <Marco quien="Profesor" alSalir={alSalir}>
      <h1 className="oculto">Página del profesor</h1>
      <Tablero juego={juego} ultima={ultima} girado={girado} alMover={mover} />
      <aside>
        <p className="estado" role="status">
          {estadoDe(juego)}
        </p>
        <div className="controles">
          <button disabled={vacia} onClick={deshacer}>
            Deshacer
          </button>
          <button onClick={girar}>Girar tablero</button>
          <button disabled={vacia} onClick={reiniciar}>
            Reiniciar
          </button>
        </div>
        <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} />
        <ListaJugadas juego={juego} />
        <CambiarClaves pedir={pedir} />
      </aside>
    </Marco>
  );
}
