// Vista previa: las mismas reglas de la clase, pero dentro del navegador y con datos de ejemplo.
import { Aula } from '../../compartido/aula.ts';
import type { Aviso, CualClave } from '../../compartido/protocolo.ts';
import type { Conexion } from './tipos.ts';

export const CLAVES_EJEMPLO: Record<CualClave, string> = { clase: 'alfil', admin: 'profesor' };
const ESTUDIANTES_EJEMPLO = [
  { nombre: 'Ana', avatar: 'dama-baila' },
  { nombre: 'Carlos', avatar: 'caballo-patineta' },
  { nombre: 'María José', avatar: 'torre-dormida' },
  { nombre: 'Luis P.', avatar: 'peon-heroe' },
] as const;

export function conexionVista(): Conexion {
  const valores = { ...CLAVES_EJEMPLO };
  const aula = new Aula({
    comprobar: async (cual, clave) => valores[cual] === clave,
    cambiar: async (cual, nueva) => {
      valores[cual] = nueva;
    },
  });
  const oyentes = new Set<(aviso: Aviso) => void>();
  const puerta = aula.abrir((aviso) => oyentes.forEach((oir) => oir(aviso)));
  const lista = (async () => {
    for (const { nombre, avatar } of ESTUDIANTES_EJEMPLO) {
      const estudiante = aula.abrir(() => {});
      await estudiante.pedir({ tipo: 'entrar', nombre, clave: CLAVES_EJEMPLO.clase, avatar });
      if (nombre === 'Carlos') await estudiante.pedir({ tipo: 'mano', levantada: true });
    }
  })();
  return {
    pedir: async (peticion) => {
      await lista;
      return puerta.pedir(peticion);
    },
    escuchar({ aviso, conectado }) {
      oyentes.add(aviso);
      conectado(true);
      return () => oyentes.delete(aviso);
    },
  };
}
