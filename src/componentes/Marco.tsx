import type { ReactNode } from 'react';
import escudo from '../assets/escudo.webp';
import { Avatar, type QueAvatar } from './Avatar.tsx';

interface Props {
  quien: string;
  avatar: QueAvatar;
  alSalir: () => void;
  /** Deja sitio debajo del tablero para la X y los aciertos. */
  conVeredicto?: boolean;
  children: ReactNode;
}

/** Banner y distribución que comparten la página del estudiante y la del profesor. */
export function Marco({ quien, avatar, alSalir, conVeredicto = false, children }: Props) {
  return (
    <div className="clase">
      <header>
        <img className="logo" src={escudo} width={720} height={812} alt="" />
        <strong>Alfil de Plata</strong>
        <span className="alumno">{quien}</span>
        <Avatar cual={avatar} />
        <button onClick={alSalir}>Salir</button>
      </header>
      <main className={conVeredicto ? 'con-veredicto' : undefined}>{children}</main>
    </div>
  );
}
