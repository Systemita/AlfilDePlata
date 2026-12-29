import { useState } from 'react';
import { Chess } from 'chess.js';
import type { IdAvatar } from '../../compartido/avatares.ts';
import type { Companero } from '../../compartido/protocolo.ts';
import type { Pedir, ProblemaLocal, RondaLocal, TurnoLocal } from '../conexion/useSesion.ts';
import { AvisoTurno } from './AvisoTurno.tsx';
import { Companeros } from './Companeros.tsx';
import { Marco } from './Marco.tsx';
import { RelojRonda } from './RelojRonda.tsx';
import { TablaRonda } from './TablaRonda.tsx';
import { Tablero } from './Tablero.tsx';
import { TableroProblema } from './TableroProblema.tsx';

export const TABLERO_VACIO = new Chess('8/8/8/8/8/8/8/8 w - - 0 1', { skipValidation: true });

interface Props {
  nombre: string;
  avatar: IdAvatar;
  companeros: Companero[];
  problema: Exclude<ProblemaLocal, null>;
  turno: TurnoLocal | null;
  mano: boolean;
  conectado: boolean;
  pedir: Pedir;
  alSalir: () => void;
}

function mensaje({ modo, terminado, resuelto, fen }: RondaLocal) {
  if (resuelto) return modo === 'contrarreloj' && !terminado ? '¡Lo lograste! Espera a los demás.' : '¡Problema resuelto!';
  if (terminado) return modo === 'contrarreloj' ? 'Se terminó el contrarreloj.' : 'Problema terminado.';
  return `Juegan las ${fen.includes(' b ') ? 'negras' : 'blancas'}. Encuentra la mejor jugada.`;
}

export function ProblemaEstudiante(props: Props) {
  const { nombre, avatar, companeros, problema, turno, mano, conectado, pedir, alSalir } = props;
  const [girado, setGirado] = useState(false);

  if (problema === 'preparando') {
    return (
      <Marco quien={nombre} avatar={avatar} alSalir={alSalir} conVeredicto>
        <div>
          <Tablero juego={TABLERO_VACIO} girado={false} />
          <h1 className="veredicto" role="status">
            Preparando problema…
          </h1>
        </div>
      </Marco>
    );
  }

  const entreTodos = problema.modo === 'todos';
  const meToca = !entreTodos || turno?.esTuyo === true;
  return (
    <Marco quien={nombre} avatar={avatar} alSalir={alSalir} conVeredicto>
      <h1 className="oculto">Problema</h1>
      <TableroProblema
        key={problema.numero}
        ronda={problema}
        girado={girado}
        yo={nombre}
        alResolver={meToca && conectado ? (jugada, numero) => pedir({ tipo: 'resolver', jugada, numero }) : undefined}
      />
      <aside>
        <p className="estado">{problema.tema}</p>
        <p role="status">{mensaje(problema)}</p>
        <RelojRonda ronda={problema} />
        {!entreTodos && !problema.terminado && <p>Errores: {problema.errores}</p>}
        <AvisoTurno turno={turno} />
        <div className="controles">
          {!meToca && !problema.terminado && (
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
        {problema.tabla ? (
          <TablaRonda filas={problema.tabla} porHacer={problema.porHacer} yo={nombre} />
        ) : (
          <Companeros lista={companeros} yo={nombre} />
        )}
      </aside>
    </Marco>
  );
}
