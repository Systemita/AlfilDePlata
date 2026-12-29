import { useMemo, useState } from 'react';
import { reproducir } from '../../compartido/partida.ts';
import {
  SIN_MARCAS,
  TABLERO_INICIAL,
  type EstadoTablero,
  type Estudiante,
  type Jugada,
  type Marcas,
  type Problema,
} from '../../compartido/protocolo.ts';
import type { CambiarTablero, Pedir, ProblemaLocal, TurnoLocal, VersusLocal } from '../conexion/useSesion.ts';
import { AvisoTurno } from './AvisoTurno.tsx';
import { CambiarClaves } from './CambiarClaves.tsx';
import { Estado } from './Estado.tsx';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { ListaJugadas } from './ListaJugadas.tsx';
import { ArmarPartidas, RONDA_NUEVA } from './ArmarPartidas.tsx';
import { alternarDibujo } from './dibujo.ts';
import { Marco } from './Marco.tsx';
import { BORRADOR_VACIO, PrepararProblema } from './PrepararProblema.tsx';
import { RondaProfesor } from './RondaProfesor.tsx';
import { Tablero } from './Tablero.tsx';
import { VersusProfesor } from './VersusProfesor.tsx';

interface Props {
  tablero: EstadoTablero;
  versus: VersusLocal | null;
  problema: ProblemaLocal;
  problemas: Problema[];
  turno: TurnoLocal | null;
  cambiarTablero: CambiarTablero;
  conectado: boolean;
  estudiantes: Estudiante[];
  pedir: Pedir;
  alSalir: () => void;
}

export function PaginaProfesor({
  tablero,
  versus,
  problema,
  problemas,
  turno,
  cambiarTablero,
  conectado,
  estudiantes,
  pedir,
  alSalir,
}: Props) {
  const [herramienta, setHerramienta] = useState<'tablero' | 'problemas' | 'versus'>('tablero');
  const [ajustes, setAjustes] = useState(RONDA_NUEVA);
  /** Ronda tras la que se está preparando otra. */
  const [armandoTras, setArmandoTras] = useState<number | null>(null);
  const [borrador, setBorrador] = useState(BORRADOR_VACIO);
  const { jugadas, marcas, ilegal } = tablero;
  const [girado, setGirado] = useState(false);
  const [dibujando, setDibujando] = useState(false);
  const juego = useMemo(() => reproducir(jugadas), [jugadas]);

  function mover(jugada: Jugada) {
    cambiarTablero(
      { tipo: 'mover', jugada, numero: jugadas.length },
      { jugadas: [...jugadas, jugada], marcas: SIN_MARCAS, ilegal: null },
    );
  }
  function marcar(nuevas: Marcas) {
    cambiarTablero({ tipo: 'marcar', marcas: nuevas }, { jugadas, marcas: nuevas, ilegal });
  }
  function dibujar(desde: string, hasta: string) {
    marcar(alternarDibujo(marcas, desde, hasta));
  }

  const herramientas = (
    <>
      <nav className="herramientas" aria-label="Herramientas">
        <button aria-pressed={herramienta === 'tablero'} onClick={() => setHerramienta('tablero')}>
          Tablero
        </button>
        <button aria-pressed={herramienta === 'problemas'} onClick={() => setHerramienta('problemas')}>
          Problemas
        </button>
        <button aria-pressed={herramienta === 'versus'} onClick={() => setHerramienta('versus')}>
          VS
        </button>
      </nav>
      {problema === 'preparando' && (
        <div className="turno">
          <span role="status">La clase ve «Preparando problema»</span>
          <button onClick={() => void pedir({ tipo: 'prepararProblema', preparando: false })}>Quitar</button>
        </div>
      )}
    </>
  );

  if (versus && armandoTras !== versus.ronda.numero) {
    return (
      <VersusProfesor
        versus={versus}
        estudiantes={estudiantes}
        conectado={conectado}
        pedir={pedir}
        alPrepararOtra={() => setArmandoTras(versus.ronda.numero)}
        alVolver={() => setHerramienta('tablero')}
        alSalir={alSalir}
      />
    );
  }
  if (problema && problema !== 'preparando') {
    return (
      <Marco quien="Profesor" avatar="profesor" alSalir={alSalir} distribucion="con-veredicto">
        <RondaProfesor
          key={problema.numero}
          ronda={problema}
          turno={turno}
          estudiantes={estudiantes}
          pedir={pedir}
          alCerrar={() => setHerramienta('problemas')}
        />
      </Marco>
    );
  }
  if (versus || herramienta === 'versus') {
    return (
      <Marco quien="Profesor" avatar="profesor" alSalir={alSalir} distribucion="lobby">
        <ArmarPartidas
          ajustes={ajustes}
          setAjustes={setAjustes}
          estudiantes={estudiantes}
          conectado={conectado}
          pedir={pedir}
          alCancelar={versus ? () => setArmandoTras(null) : undefined}
        >
          {!versus && herramientas}
        </ArmarPartidas>
      </Marco>
    );
  }
  if (herramienta === 'problemas') {
    return (
      <Marco quien="Profesor" avatar="profesor" alSalir={alSalir}>
        <PrepararProblema
          borrador={borrador}
          setBorrador={setBorrador}
          problemas={problemas}
          preparando={problema === 'preparando'}
          conectado={conectado}
          pedir={pedir}
          herramientas={herramientas}
        >
          <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} conPermisos={false} />
        </PrepararProblema>
      </Marco>
    );
  }

  const sinCambios = (jugadas.length === 0 && !ilegal) || !conectado;
  return (
    <Marco quien="Profesor" avatar="profesor" alSalir={alSalir}>
      <h1 className="oculto">Página del profesor</h1>
      <Tablero
        juego={juego}
        ultima={jugadas.at(-1)}
        marcas={marcas}
        ilegal={ilegal}
        girado={girado}
        dibujando={dibujando}
        alMover={conectado ? mover : undefined}
        alDibujar={conectado ? dibujar : undefined}
      />
      <aside>
        {herramientas}
        <Estado juego={juego} ilegal={ilegal} />
        <AvisoTurno turno={turno} />
        <div className="controles">
          <button
            disabled={sinCambios}
            onClick={() =>
              cambiarTablero(
                { tipo: 'deshacer' },
                { jugadas: ilegal ? jugadas : jugadas.slice(0, -1), marcas: SIN_MARCAS, ilegal: null },
              )
            }
          >
            {ilegal ? 'Deshacer la ilegal' : 'Deshacer'}
          </button>
          <button onClick={() => setGirado((g) => !g)}>Girar tablero</button>
          <button
            disabled={sinCambios}
            onClick={() => cambiarTablero({ tipo: 'reiniciar' }, TABLERO_INICIAL)}
          >
            Reiniciar
          </button>
        </div>
        <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} conPermisos={problema === null} />
        <section>
          <h2>Flechas</h2>
          <div className="controles">
            <button aria-pressed={dibujando} onClick={() => setDibujando((d) => !d)}>
              {dibujando ? 'Dejar de dibujar' : 'Dibujar'}
            </button>
            <button
              disabled={(marcas.flechas.length === 0 && marcas.casillas.length === 0) || !conectado}
              onClick={() => marcar(SIN_MARCAS)}
            >
              Borrar dibujos
            </button>
          </div>
          <p className="nota">
            {dibujando
              ? 'Toca la casilla de inicio y luego la final. Toca dos veces la misma para marcarla.'
              : 'En computadora también puedes arrastrar con el botón derecho del ratón.'}
          </p>
        </section>
        <ListaJugadas juego={juego} ayuda="Arrastra una pieza, o tócala y luego toca la casilla de destino." />
        <CambiarClaves pedir={pedir} />
      </aside>
    </Marco>
  );
}
