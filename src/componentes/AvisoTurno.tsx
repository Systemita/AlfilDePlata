import { useEffect, useState } from 'react';
import type { TurnoLocal } from '../conexion/useSesion.ts';
import { Avatar } from './Avatar.tsx';

const segundos = (turno: TurnoLocal) =>
  Math.max(0, Math.ceil((turno.pausado ? turno.restanteMs : turno.hasta - performance.now()) / 1000));

/** Quién tiene permiso para mover y cuánto tiempo le queda. */
export function AvisoTurno({ turno }: { turno: TurnoLocal | null }) {
  const [, refrescar] = useState(0);
  const corre = turno !== null && !turno.pausado;

  useEffect(() => {
    if (!corre) return;
    const reloj = setInterval(() => refrescar((n) => n + 1), 200);
    return () => clearInterval(reloj);
  }, [corre]);

  if (!turno) return null;
  return (
    <div className={turno.esTuyo ? 'turno tuyo' : 'turno'}>
      <Avatar cual={turno.avatar} />
      <span role="status">
        {turno.esTuyo ? '¡Te toca mover!' : `Mueve ${turno.nombre}`}
        {turno.pausado && ' (tiempo detenido)'}
      </span>
      <b role="timer">{segundos(turno)} s</b>
    </div>
  );
}
