import { esAvatar, type IdAvatar } from '../../compartido/avatares.ts';
import { LARGO_MAXIMO_NOMBRE } from '../../compartido/protocolo.ts';

const LLAVE = 'alfil-estudiante';

interface Recuerdo {
  nombre: string;
  avatar?: IdAvatar;
}

/** Nombre y avatar de la última vez en este dispositivo. La contraseña nunca se guarda. */
export function leerRecuerdo(): Recuerdo {
  try {
    const { nombre, avatar } = JSON.parse(localStorage.getItem(LLAVE) ?? '{}');
    return {
      nombre: typeof nombre === 'string' ? nombre.slice(0, LARGO_MAXIMO_NOMBRE) : '',
      avatar: esAvatar(avatar) ? avatar : undefined,
    };
  } catch {
    return { nombre: '' };
  }
}

export function guardarRecuerdo(recuerdo: Recuerdo) {
  try {
    localStorage.setItem(LLAVE, JSON.stringify(recuerdo));
  } catch {
    // Sin almacenamiento, solo hay que escribirlo otra vez.
  }
}
