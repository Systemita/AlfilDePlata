import { useMemo, useState } from 'react';
import { estadoDe, reproducir } from '../../compartido/partida.ts';
import {
  MAXIMO_FLECHAS,
  SIN_MARCAS,
  type EstadoTablero,
  type Estudiante,
  type Jugada,
  type Marcas,
} from '../../compartido/protocolo.ts';
import type { CambiarTablero, Pedir } from '../conexion/useSesion.ts';
import { CambiarClaves } from './CambiarClaves.tsx';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Marco } from './Marco.tsx';
import { Tablero } from './Tablero.tsx';

interface Props {
  tablero: EstadoTablero;
  cambiarTablero: CambiarTablero;
  conectado: boolean;
  estudiantes: Estudiante[];
  pedir: Pedir;
  alSalir: () => void;
}

export function PaginaProfesor({ tablero, cambiarTablero, conectado, estudiantes, pedir, alSalir }: Props) {
  const { jugadas, marcas } = tablero;
  const [girado, setGirado] = useState(false);
  const [dibujando, setDibujando] = useState(false);
  const juego = useMemo(() => reproducir(jugadas), [jugadas]);

  function mover(jugada: Jugada) {
    cambiarTablero(
      { tipo: 'mover', jugada, numero: jugadas.length },
      { jugadas: [...jugadas, jugada], marcas: SIN_MARCAS },
    );
  }
  function marcar(nuevas: Marcas) {
    cambiarTablero({ tipo: 'marcar', marcas: nuevas }, { jugadas, marcas: nuevas });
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

  const sinJugadas = jugadas.length === 0 || !conectado;
  return (
    <Marco quien="Profesor" alSalir={alSalir}>
      <h1 className="oculto">Página del profesor</h1>
      <Tablero
        juego={juego}
        ultima={jugadas.at(-1)}
        marcas={marcas}
        girado={girado}
        dibujando={dibujando}
        alMover={conectado ? mover : undefined}
        alDibujar={conectado ? dibujar : undefined}
      />
      <aside>
        <p className="estado" role="status">
          {estadoDe(juego)}
        </p>
        <div className="controles">
          <button
            disabled={sinJugadas}
            onClick={() => cambiarTablero({ tipo: 'deshacer' }, { jugadas: jugadas.slice(0, -1), marcas: SIN_MARCAS })}
          >
            Deshacer
          </button>
          <button onClick={() => setGirado((g) => !g)}>Girar tablero</button>
          <button
            disabled={sinJugadas}
            onClick={() => cambiarTablero({ tipo: 'reiniciar' }, { jugadas: [], marcas: SIN_MARCAS })}
          >
            Reiniciar
          </button>
        </div>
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
        <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} />
        <ListaJugadas juego={juego} ayuda="Arrastra una pieza, o tócala y luego toca la casilla de destino." />
        <CambiarClaves pedir={pedir} />
      </aside>
    </Marco>
  );
}
