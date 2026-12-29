import { useEffect, useRef } from 'react';
import type { Chess } from 'chess.js';
import { enEspanol } from '../../compartido/partida.ts';

export function ListaJugadas({ juego, ayuda, titulo = 'Jugadas' }: { juego: Chess; ayuda: string; titulo?: string }) {
  const lista = useRef<HTMLOListElement>(null);
  const notacion = juego.history().map(enEspanol);
  const filas = Array.from({ length: Math.ceil(notacion.length / 2) }, (_, i) => notacion.slice(i * 2, i * 2 + 2));

  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight });
  }, [juego]);

  return (
    <section>
      <h2>{titulo}</h2>
      {filas.length === 0 ? (
        <p>{ayuda}</p>
      ) : (
        <ol ref={lista} className="jugadas" tabIndex={0} aria-label="Lista de jugadas">
          {filas.map(([blancas, negras], i) => (
            <li key={i}>
              <span>{i + 1}.</span>
              <b>{blancas}</b>
              <b>{negras}</b>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
