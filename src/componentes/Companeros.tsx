import type { Companero } from '../../compartido/protocolo.ts';
import { Avatar } from './Avatar.tsx';

export function Companeros({ lista, yo }: { lista: Companero[]; yo: string }) {
  return (
    <section>
      <h2>En la clase ({lista.length})</h2>
      <ul className="companeros">
        {lista.map(({ nombre, avatar, conectado, mano, mueve }) => (
          <li key={nombre} className={!conectado ? 'ausente' : mano ? 'con-mano' : undefined}>
            <Avatar cual={avatar} />
            <b>{nombre === yo ? `${nombre} (tú)` : nombre}</b>
            {mano && <small>✋ Mano levantada</small>}
            {mueve && <small>Mueve</small>}
            {!conectado && <small>Sin conexión</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}
