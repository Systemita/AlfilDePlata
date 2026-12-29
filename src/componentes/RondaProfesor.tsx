import { useState } from 'react';
import type { Estudiante } from '../../compartido/protocolo.ts';
import type { Pedir, RondaLocal, TurnoLocal } from '../conexion/useSesion.ts';
import { AvisoTurno } from './AvisoTurno.tsx';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { RelojRonda } from './RelojRonda.tsx';
import { TablaRonda } from './TablaRonda.tsx';
import { TableroProblema } from './TableroProblema.tsx';

interface Props {
  ronda: RondaLocal;
  turno: TurnoLocal | null;
  estudiantes: Estudiante[];
  pedir: Pedir;
  alCerrar: () => void;
}

/** Lo que ve el profesor mientras la clase resuelve un problema. */
export function RondaProfesor({ ronda, turno, estudiantes, pedir, alCerrar }: Props) {
  const [girado, setGirado] = useState(false);
  const entreTodos = ronda.modo === 'todos';
  const nombreModo = entreTodos ? 'Entre todos' : 'Contrarreloj';

  return (
    <>
      <h1 className="oculto">Problema en marcha</h1>
      <TableroProblema ronda={ronda} girado={girado} />
      <aside>
        <p className="estado">{ronda.tema}</p>
        <p role="status">
          {nombreModo}. {ronda.terminado ? 'Terminado.' : `Juegan las ${ronda.fen.includes(' b ') ? 'negras' : 'blancas'}.`}
          {entreTodos && ` Errores: ${ronda.errores}.`}
        </p>
        <RelojRonda ronda={ronda} />
        <AvisoTurno turno={turno} />
        <div className="controles">
          {!entreTodos && !ronda.terminado && (
            <button onClick={() => void pedir({ tipo: 'terminarProblema' })}>Terminar ya</button>
          )}
          {(entreTodos || ronda.terminado) && (
            <button
              disabled={ronda.conSolucion || (entreTodos && ronda.resuelto)}
              onClick={() => void pedir({ tipo: 'mostrarSolucion' })}
            >
              Mostrar solución
            </button>
          )}
          <button onClick={() => setGirado((g) => !g)}>Girar tablero</button>
          <button
            className="secundario"
            onClick={() => {
              alCerrar();
              void pedir({ tipo: 'cerrarProblema' });
            }}
          >
            Cerrar problema
          </button>
        </div>
        {ronda.tabla && <TablaRonda filas={ronda.tabla} porHacer={ronda.porHacer} />}
        <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} conPermisos={entreTodos && !ronda.terminado} />
      </aside>
    </>
  );
}
