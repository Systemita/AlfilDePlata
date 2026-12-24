import { AVATARES, type IdAvatar } from '../../compartido/avatares.ts';
import { Avatar } from './Avatar.tsx';

interface Props {
  elegido: IdAvatar | undefined;
  alElegir: (id: IdAvatar) => void;
}

export function ElegirAvatar({ elegido, alElegir }: Props) {
  return (
    <fieldset className="elegir-avatar">
      <legend>Elige tu personaje</legend>
      <div>
        {AVATARES.map(({ id, nombre }) => (
          <label key={id} title={nombre}>
            <input
              type="radio"
              name="avatar"
              aria-label={nombre}
              checked={elegido === id}
              onChange={() => alElegir(id)}
            />
            <Avatar cual={id} />
          </label>
        ))}
      </div>
      <p>{AVATARES.find(({ id }) => id === elegido)?.nombre ?? 'Si no eliges, te tocará uno al azar.'}</p>
    </fieldset>
  );
}
