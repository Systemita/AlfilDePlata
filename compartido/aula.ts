// Reglas de la clase: quién entra, quién está y qué puede hacer cada uno.
// No depende de Node ni del navegador: la usan el servidor y la vista previa.
import { TableroClase } from './tableroClase.ts';
import {
  LARGO_MAXIMO_CLAVE,
  LARGO_MAXIMO_NOMBRE,
  LARGO_MINIMO_CLAVE,
  type Aviso,
  type CualClave,
  type Peticion,
  type PeticionTablero,
  type Respuesta,
  type Sesion,
} from './protocolo.ts';

export interface Claves {
  comprobar(cual: CualClave, clave: string): Promise<boolean>;
  cambiar(cual: CualClave, nueva: string): Promise<void>;
}

/** Tiempo que se guarda el lugar de alguien que perdió la conexión. */
export const ESPERA_RECONEXION_MS = { estudiante: 2 * 60_000, profesor: 30 * 60_000 };

interface Persona {
  id: string;
  pase: string;
  papel: 'estudiante' | 'profesor';
  nombre: string;
  puerta: Puerta | null;
  retiro?: ReturnType<typeof setTimeout>;
}

const error = (texto: string): Respuesta => ({ ok: false, error: texto });
const limpiar = (nombre: string) => nombre.trim().replace(/\s+/g, ' ');
/** "José", "jose" y "JOSE" cuentan como el mismo nombre. */
const comparable = (nombre: string) => nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export class Aula {
  private readonly claves: Claves;
  private readonly espera: typeof ESPERA_RECONEXION_MS;
  private readonly personas = new Map<string, Persona>();
  private readonly tablero = new TableroClase();

  constructor(claves: Claves, espera = ESPERA_RECONEXION_MS) {
    this.claves = claves;
    this.espera = espera;
  }

  /** Abre una puerta por cada navegador conectado. */
  abrir(avisar: (aviso: Aviso) => void): Puerta {
    return new Puerta(this, avisar);
  }

  async atender(puerta: Puerta, peticion: Peticion): Promise<Respuesta> {
    switch (peticion?.tipo) {
      case 'entrar':
        return this.entrar(puerta, peticion.nombre, peticion.clave);
      case 'entrarProfesor':
        return this.entrarProfesor(puerta, peticion.clave);
      case 'reanudar':
        return this.reanudar(puerta, peticion.pase);
      case 'salir':
        if (puerta.persona) this.retirar(puerta.persona);
        return { ok: true };
      case 'sacar':
        return this.sacar(puerta, peticion.id);
      case 'cambiarClave':
        return this.cambiarClave(puerta, peticion.cual, peticion.actual, peticion.nueva);
      case 'mover':
      case 'deshacer':
      case 'reiniciar':
      case 'marcar':
        return this.cambiarTablero(puerta, peticion);
      default:
        return error('Petición desconocida.');
    }
  }

  /** Se perdió la conexión: se guarda el lugar un rato por si vuelve. */
  desconectar(puerta: Puerta) {
    puerta.cerrada = true;
    const persona = puerta.persona;
    if (!persona) return;
    puerta.persona = null;
    persona.puerta = null;
    persona.retiro = setTimeout(() => this.retirar(persona), this.espera[persona.papel]);
    this.avisarLista();
  }

  private async entrar(puerta: Puerta, nombreEscrito: unknown, clave: unknown): Promise<Respuesta> {
    if (typeof nombreEscrito !== 'string' || typeof clave !== 'string') return error('Datos no válidos.');
    const nombre = limpiar(nombreEscrito);
    if (!nombre) return error('Escribe tu nombre para que te reconozcan en la clase.');
    if (nombre.length > LARGO_MAXIMO_NOMBRE) return error(`El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE} letras.`);
    if (!(await this.comprobar('clase', clave))) return error('La contraseña de la clase no es correcta.');

    const igual = this.de('estudiante').find((p) => comparable(p.nombre) === comparable(nombre));
    if (igual?.puerta && igual.puerta !== puerta) {
      return error('Ya hay alguien con ese nombre en la clase. Agrega la inicial de tu apellido, por ejemplo «Ana P.».');
    }
    // Quien perdió la conexión puede volver a entrar con su nombre desde otra pantalla.
    if (igual) this.retirar(igual);
    return this.admitir(puerta, 'estudiante', nombre);
  }

  private async entrarProfesor(puerta: Puerta, clave: unknown): Promise<Respuesta> {
    if (typeof clave !== 'string') return error('Datos no válidos.');
    if (!(await this.comprobar('admin', clave))) return error('La contraseña de admin no es correcta.');
    return this.admitir(puerta, 'profesor', 'Profesor');
  }

  private admitir(puerta: Puerta, papel: Persona['papel'], nombre: string): Respuesta {
    if (puerta.cerrada) return error('Se perdió la conexión.');
    if (puerta.persona) this.retirar(puerta.persona);
    const persona: Persona = { id: crypto.randomUUID(), pase: crypto.randomUUID(), papel, nombre, puerta };
    puerta.persona = persona;
    this.personas.set(persona.id, persona);
    this.avisarLista();
    this.mostrarTablero(puerta);
    return { ok: true, sesion: this.sesionDe(persona) };
  }

  private reanudar(puerta: Puerta, pase: unknown): Respuesta {
    const persona = [...this.personas.values()].find((p) => p.pase === pase);
    if (!persona || puerta.cerrada) return error('La sesión terminó. Vuelve a entrar.');
    clearTimeout(persona.retiro);
    if (persona.puerta && persona.puerta !== puerta) persona.puerta.persona = null;
    if (puerta.persona && puerta.persona !== persona) this.retirar(puerta.persona);
    persona.puerta = puerta;
    puerta.persona = persona;
    this.avisarLista();
    this.mostrarTablero(puerta);
    return { ok: true, sesion: this.sesionDe(persona) };
  }

  private cambiarTablero(puerta: Puerta, peticion: PeticionTablero): Respuesta {
    // Punto 4 del plan: aquí también podrá mover el estudiante con permiso.
    if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede mover en este momento.');
    const problema = this.tablero.cambiar(peticion);
    if (problema) {
      // Su pantalla pudo adelantarse: se le devuelve la posición verdadera.
      this.mostrarTablero(puerta);
      return error(problema);
    }
    for (const persona of this.personas.values()) if (persona.puerta) this.mostrarTablero(persona.puerta);
    return { ok: true };
  }

  private mostrarTablero(puerta: Puerta) {
    puerta.avisar({ tipo: 'tablero', tablero: this.tablero.estado });
  }

  private sacar(puerta: Puerta, id: unknown): Respuesta {
    if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
    const persona = this.de('estudiante').find((p) => p.id === id);
    if (persona) this.expulsar(persona, 'El profesor te sacó de la clase.');
    return { ok: true };
  }

  private async cambiarClave(puerta: Puerta, cual: unknown, actual: unknown, nueva: unknown): Promise<Respuesta> {
    const profesor = puerta.persona;
    if (profesor?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
    if ((cual !== 'clase' && cual !== 'admin') || typeof nueva !== 'string') return error('Datos no válidos.');
    if (nueva !== nueva.trim()) return error('La contraseña no puede empezar ni terminar con un espacio.');
    if (nueva.length < LARGO_MINIMO_CLAVE[cual]) {
      return error(`La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE[cual]} caracteres.`);
    }
    if (nueva.length > LARGO_MAXIMO_CLAVE) return error('La contraseña es demasiado larga.');
    if (cual === 'admin' && !(typeof actual === 'string' && (await this.comprobar('admin', actual)))) {
      return error('La contraseña de admin actual no es correcta.');
    }
    // Si fueran iguales, cualquier estudiante podría entrar como profesor.
    if (await this.comprobar(cual === 'admin' ? 'clase' : 'admin', nueva)) {
      return error('Las contraseñas de la clase y de admin deben ser distintas.');
    }
    await this.claves.cambiar(cual, nueva);
    if (cual === 'admin') {
      for (const otro of this.de('profesor')) {
        if (otro !== profesor) this.expulsar(otro, 'La contraseña de admin cambió. Vuelve a entrar.');
      }
    }
    return { ok: true };
  }

  private async comprobar(cual: CualClave, clave: string) {
    return clave.length <= LARGO_MAXIMO_CLAVE && (await this.claves.comprobar(cual, clave));
  }

  private expulsar(persona: Persona, motivo: string) {
    const puerta = persona.puerta;
    this.retirar(persona);
    puerta?.avisar({ tipo: 'fuera', motivo });
  }

  private retirar(persona: Persona) {
    clearTimeout(persona.retiro);
    if (persona.puerta) persona.puerta.persona = null;
    persona.puerta = null;
    this.personas.delete(persona.id);
    this.avisarLista();
  }

  private de(papel: Persona['papel']) {
    return [...this.personas.values()].filter((p) => p.papel === papel);
  }

  private sesionDe({ papel, nombre, pase }: Persona): Sesion {
    return papel === 'profesor' ? { papel, pase } : { papel, nombre, pase };
  }

  private avisarLista() {
    const lista = this.de('estudiante').map((p) => ({ id: p.id, nombre: p.nombre, conectado: p.puerta !== null }));
    for (const { puerta } of this.de('profesor')) puerta?.avisar({ tipo: 'estudiantes', lista });
  }
}

/** Un navegador conectado, haya entrado ya o no. */
export class Puerta {
  persona: Persona | null = null;
  cerrada = false;
  readonly avisar: (aviso: Aviso) => void;
  private readonly aula: Aula;

  constructor(aula: Aula, avisar: (aviso: Aviso) => void) {
    this.aula = aula;
    this.avisar = avisar;
  }
  pedir(peticion: Peticion) {
    return this.aula.atender(this, peticion);
  }
  cerrar() {
    this.aula.desconectar(this);
  }
}
