import { useMemo, useState } from 'react';
import { reproducir } from '../../compartido/partida.ts';
import {
  MAXIMO_FLECHAS,
  SIN_MARCAS,
  TABLERO_INICIAL,
  type EstadoTablero,
  type Estudiante,
  type Jugada,
  type Marcas,
} from '../../compartido/protocolo.ts';
import type { CambiarTablero, Pedir, TurnoLocal } from '../conexion/useSesion.ts';
import { AvisoTurno } from './AvisoTurno.tsx';
import { CambiarClaves } from './CambiarClaves.tsx';
import { Estado } from './Estado.tsx';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Marco } from './Marco.tsx';
import { Tablero } from './Tablero.tsx';

interface Props {
  tablero: EstadoTablero;
  turno: TurnoLocal | null;
  cambiarTablero: CambiarTablero;
  conectado: boolean;
  estudiantes: Estudiante[];
  pedir: Pedir;
  alSalir: () => void;
}

export function PaginaProfesor({ tablero, turno, cambiarTablero, conectado, estudiantes, pedir, alSalir }: Props) {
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
  /** Repetir la misma flecha o casilla la borra. */
  function dibujar(desde: string, hasta: string) {
    const { flechas, casillas } = marcas;
    if (desde === hasta) {
      const quedan = casillas.filter((c) => c !== desde);
      marcar({ flechas, casillas: quedan.length < casillas.length ? quedan : [...casillas, desde] });
      return;
    }
    const quedan = flechas.filter((f) => f.desde !== desde || f.hasta !== hasta);
    marcar({
      casillas,
      flechas: quedan.length < flechas.length ? quedan : [...flechas, { desde, hasta }].slice(-MAXIMO_FLECHAS),
    });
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
        <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} />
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
