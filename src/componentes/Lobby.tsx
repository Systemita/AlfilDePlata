import { useState } from 'react';
import type { PartidaLocal, VersusLocal } from '../conexion/useSesion.ts';
import { TableroPartida } from './TableroPartida.tsx';

const POR_PAGINA = 2;

/** Las partidas de dos en dos. Con `alAbrir`, se puede entrar en cada una. */
export function Lobby({ versus, alAbrir }: { versus: VersusLocal; alAbrir?: (id: string) => void }) {
  const { ronda, partidas } = versus;
  // Se empieza por la primera que siga en juego.
  const [pagina, setPagina] = useState(() =>
    Math.max(0, Math.floor(partidas.findIndex((p) => !p.resultado) / POR_PAGINA)),
  );
  const paginas = Math.ceil(partidas.length / POR_PAGINA);
  const actual = Math.min(pagina, Math.max(0, paginas - 1));
  const desde = actual * POR_PAGINA;
  const visibles = partidas.slice(desde, desde + POR_PAGINA);

  return (
    <>
      <div className="partidas">
        {visibles.map((p) => (
          <div key={p.id} className="partida">
            <TableroPartida partida={p} atendiendo={ronda.atendiendo} />
            {alAbrir && (
              <button
                className="abrir"
                aria-label={`Abrir la partida de ${p.jugadores.w.nombre} y ${p.jugadores.b.nombre}`}
                onClick={() => alAbrir(p.id)}
              />
            )}
          </div>
        ))}
      </div>
      {paginas > 1 && (
        <nav className="paso" aria-label="Partidas">
          <button aria-label="Partidas anteriores" disabled={actual === 0} onClick={() => setPagina(actual - 1)}>
            ◀
          </button>
          <span role="status">
            {visibles.length > 1 ? `Partidas ${desde + 1} y ${desde + 2}` : `Partida ${desde + 1}`} de {partidas.length}
          </span>
          <button aria-label="Partidas siguientes" disabled={actual === paginas - 1} onClick={() => setPagina(actual + 1)}>
            ▶
          </button>
        </nav>
      )}
    </>
  );
}

export function TablaPartidas({ partidas, yo }: { partidas: PartidaLocal[]; yo?: string }) {
  return (
    <section className="panel">
      <h2>Resultados</h2>
      <table className="tabla resultados">
        <thead>
          <tr>
            <th>Blancas</th>
            <th>Negras</th>
            <th>Resultado</th>
          </tr>
        </thead>
        <tbody>
          {partidas.map(({ id, jugadores: { w, b }, resultado }) => (
            <tr key={id} className={yo && (w.nombre === yo || b.nombre === yo) ? 'yo' : undefined}>
              <td>{w.nombre}</td>
              <td>{b.nombre}</td>
              <td>
                {resultado ? (
                  <>
                    <b>{resultado.puntos}</b> <small>{resultado.motivo}</small>
                  </>
                ) : (
                  'En juego'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
