/** Cada id es el nombre de un dibujo en src/assets/avatares. */
export const AVATARES = [
  { id: 'peon-heroe', nombre: 'Peón superhéroe' },
  { id: 'peon-asustado', nombre: 'Peón asustado' },
  { id: 'caballo-risa', nombre: 'Caballo muerto de risa' },
  { id: 'caballo-patineta', nombre: 'Caballo en patineta' },
  { id: 'alfil-equilibrio', nombre: 'Alfil equilibrista' },
  { id: 'alfil-vacaciones', nombre: 'Alfil de vacaciones' },
  { id: 'torre-pesas', nombre: 'Torre forzuda' },
  { id: 'torre-dormida', nombre: 'Torre dormida' },
  { id: 'dama-baila', nombre: 'Dama bailarina' },
  { id: 'dama-selfi', nombre: 'Dama selfi' },
  { id: 'rey-corona', nombre: 'Rey despeinado' },
  { id: 'rey-palomitas', nombre: 'Rey con palomitas' },
] as const;

export type IdAvatar = (typeof AVATARES)[number]['id'];

export const esAvatar = (valor: unknown): valor is IdAvatar => AVATARES.some(({ id }) => id === valor);

export const avatarAlAzar = (): IdAvatar => AVATARES[Math.floor(Math.random() * AVATARES.length)]!.id;
