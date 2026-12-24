import type { ReactNode } from 'react';
import escudo from '../assets/escudo.webp';

/** Banner y distribución que comparten la página del estudiante y la del profesor. */
export function Marco({ quien, alSalir, children }: { quien: string; alSalir: () => void; children: ReactNode }) {
  return (
    <div className="clase">
      <header>
        <img src={escudo} width={720} height={812} alt="" />
        <strong>Alfil de Plata</strong>
        <span className="alumno">{quien}</span>
        <button onClick={alSalir}>Salir</button>
      </header>
      <main>{children}</main>
    </div>
  );
}
