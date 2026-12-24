import type { IdAvatar } from '../../compartido/avatares.ts';
import profesor from '../assets/avatar-profesor.webp';

const dibujos = import.meta.glob<string>('../assets/avatares/*.svg', { eager: true, query: '?url', import: 'default' });

export type QueAvatar = IdAvatar | 'profesor';

/** Siempre va junto al nombre, así que el dibujo no necesita descripción. */
export function Avatar({ cual }: { cual: QueAvatar }) {
  const src = cual === 'profesor' ? profesor : dibujos[`../assets/avatares/${cual}.svg`];
  return <img className="avatar" src={src} width={200} height={200} alt="" draggable={false} />;
}
