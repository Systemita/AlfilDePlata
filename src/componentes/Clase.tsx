import { useEffect, useMemo, useRef, useState } from 'react';
import escudo from '../assets/escudo.webp';
import { enEspanol, estadoDe, reproducir, type Jugada } from '../partida/partida';
import { Tablero } from './Tablero';

export function Clase({ nombre, alSalir }: { nombre: string; alSalir: () => void }) {
  const [jugadas, setJugadas] = useState<Jugada[]>([]);
  const [girado, setGirado] = useState(false);
  const juego = useMemo(() => reproducir(jugadas), [jugadas]);
  const lista = useRef<HTMLOListElement>(null);

  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight });
  }, [jugadas]);

  const notacion = juego.history().map(enEspanol);
  const filas = Array.from({ length: Math.ceil(notacion.length / 2) }, (_, i) => notacion.slice(i * 2, i * 2 + 2));

  return (
    <div className="clase">
      <header>
        <img src={escudo} width={720} height={812} alt="" />
        <strong>Alfil de Plata</strong>
        <span className="alumno">{nombre}</span>
        <button onClick={alSalir}>Salir</button>
      </header>
      <main>
        <h1 className="oculto">Tablero de la clase</h1>
        <Tablero
          juego={juego}
          ultima={jugadas.at(-1)}
          girado={girado}
          alMover={(jugada) => setJugadas((previas) => [...previas, jugada])}
        />
        <aside>
          <p className="estado" role="status">
            {estadoDe(juego)}
          </p>
          <div className="controles">
            <button disabled={jugadas.length === 0} onClick={() => setJugadas((previas) => previas.slice(0, -1))}>
              Deshacer
            </button>
            <button onClick={() => setGirado((g) => !g)}>Girar tablero</button>
            <button disabled={jugadas.length === 0} onClick={() => setJugadas([])}>
              Reiniciar
            </button>
          </div>
          <h2>Jugadas</h2>
          {filas.length === 0 ? (
            <p className="vacio">Arrastra una pieza, o tócala y luego toca la casilla de destino.</p>
          ) : (
            <ol ref={lista} tabIndex={0} aria-label="Lista de jugadas">
              {filas.map(([blancas, negras], i) => (
                <li key={i}>
                  <span>{i + 1}.</span>
                  <b>{blancas}</b>
                  <b>{negras}</b>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </main>
    </div>
  );
}
