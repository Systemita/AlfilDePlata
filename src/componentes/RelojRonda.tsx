import type { RondaLocal } from '../conexion/useSesion.ts';
import { useRefresco } from './useRefresco.ts';

/** Tiempo que queda en el contrarreloj. */
export function RelojRonda({ ronda }: { ronda: RondaLocal }) {
  useRefresco(!ronda.terminado);
  if (ronda.restanteMs === null || ronda.terminado) return null;
  const segundos = Math.max(0, Math.ceil((ronda.hasta - performance.now()) / 1000));
  return (
    <div className="turno">
      <span>Tiempo</span>
      <b role="timer">
        {Math.floor(segundos / 60)}:{String(segundos % 60).padStart(2, '0')}
      </b>
    </div>
  );
}
