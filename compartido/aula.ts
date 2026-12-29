// Reglas de la clase: quién entra, quién está y qué puede hacer cada uno.
// No depende de Node ni del navegador: la usan el servidor y la vista previa.
import { SEGUNDOS_EXTRA, SEGUNDOS_PERMISO } from './ajustes.ts';
import { avatarAlAzar, esAvatar, type IdAvatar } from './avatares.ts';
import { leerProblema, Ronda } from './problemas.ts';
import { leerJugada, TableroClase } from './tableroClase.ts';
import { Turno } from './turno.ts';
import { comparable, emparejar, Historial, Versus } from './versus.ts';
import {
  LARGO_MAXIMO_CLAVE,
  LARGO_MAXIMO_NOMBRE,
  LARGO_MINIMO_CLAVE,
  type Aviso,
  type CualClave,
  type Peticion,
  type PeticionProblema,
  type PeticionJugador,
  type PeticionTablero,
  type PeticionVersus,
  type Problema,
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
  avatar: IdAvatar;
  puerta: Puerta | null;
  retiro?: ReturnType<typeof setTimeout>;
  /** Orden en que levantó la mano; null si la tiene abajo. */
  mano: number | null;
}

const MAXIMO_PROBLEMAS = 100;

const error = (texto: string): Respuesta => ({ ok: false, error: texto });
const limpiar = (nombre: string) => nombre.trim().replace(/\s+/g, ' ');

export class Aula {
  private readonly claves: Claves;
  private readonly espera: typeof ESPERA_RECONEXION_MS;
  private readonly personas = new Map<string, Persona>();
  private readonly tablero = new TableroClase();
  private turno: { persona: Persona; reloj: Turno } | null = null;
  private manosLevantadas = 0;
  /** Problemas preparados. Duran lo que el servidor siga encendido. */
  private problemas: Problema[] = [];
  private ronda: Ronda | null = null;
  private preparando = false;
  private rondas = 0;
  private versus: Versus | null = null;
  private readonly historial = new Historial();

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
        return this.entrar(puerta, peticion.nombre, peticion.clave, peticion.avatar);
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
      case 'mano':
        return this.levantarMano(puerta, peticion.levantada);
      case 'darPermiso':
        return this.darPermiso(puerta, peticion.id);
      case 'quitarPermiso':
        if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
        this.terminarTurno();
        return { ok: true };
      case 'masTiempo':
        if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
        this.turno?.reloj.sumar(SEGUNDOS_EXTRA * 1000);
        this.avisarTurno();
        return { ok: true };
      case 'resolver':
        return this.resolver(puerta, peticion.jugada, peticion.numero);
      case 'prepararProblema':
      case 'guardarProblema':
      case 'borrarProblema':
      case 'habilitarProblema':
      case 'terminarProblema':
      case 'mostrarSolucion':
      case 'cerrarProblema':
        return this.dirigirProblemas(puerta, peticion);
      case 'jugar':
      case 'rendirse':
      case 'tablas':
        return this.jugar(puerta, peticion);
      case 'empezarVersus':
      case 'cerrarVersus':
      case 'pausarTodas':
      case 'atender':
      case 'dirigirPartida':
        return this.dirigirVersus(puerta, peticion);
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
    this.avisarPartidaDe(persona);
  }

  private async entrar(puerta: Puerta, nombreEscrito: unknown, clave: unknown, avatar: unknown): Promise<Respuesta> {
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
    return this.admitir(puerta, 'estudiante', nombre, esAvatar(avatar) ? avatar : avatarAlAzar());
  }

  private async entrarProfesor(puerta: Puerta, clave: unknown): Promise<Respuesta> {
    if (typeof clave !== 'string') return error('Datos no válidos.');
    if (!(await this.comprobar('admin', clave))) return error('La contraseña de admin no es correcta.');
    return this.admitir(puerta, 'profesor', 'Profesor');
  }

  private admitir(puerta: Puerta, papel: Persona['papel'], nombre: string, avatar = avatarAlAzar()): Respuesta {
    if (puerta.cerrada) return error('Se perdió la conexión.');
    if (puerta.persona) this.retirar(puerta.persona);
    const persona: Persona = { id: crypto.randomUUID(), pase: crypto.randomUUID(), papel, nombre, avatar, puerta, mano: null };
    puerta.persona = persona;
    this.personas.set(persona.id, persona);
    this.ronda?.inscribir(persona);
    this.avisarLista();
    this.ponerAlDia(puerta);
    if (this.ronda) this.avisarProblema();
    this.avisarPartidaDe(persona);
    return { ok: true, sesion: this.sesionDe(persona) };
  }

  private reanudar(puerta: Puerta, pase: unknown): Respuesta {
    const persona = [...this.personas.values()].find((p) => p.pase === pase);
    if (!persona || puerta.cerrada) return error('La sesión terminó. Vuelve a entrar.');
    clearTimeout(persona.retiro);
    const anterior = persona.puerta;
    if (anterior && anterior !== puerta) {
      // Dos pestañas no pueden compartir la sesión: la anterior dejaría de recibir avisos sin saberlo.
      anterior.persona = null;
      anterior.avisar({ tipo: 'fuera', motivo: 'Tu sesión se abrió en otra pestaña. Vuelve a entrar para usar esta.' });
    }
    if (puerta.persona && puerta.persona !== persona) this.retirar(puerta.persona);
    persona.puerta = puerta;
    puerta.persona = persona;
    this.avisarLista();
    this.ponerAlDia(puerta);
    this.avisarPartidaDe(persona);
    return { ok: true, sesion: this.sesionDe(persona) };
  }

  private cambiarTablero(puerta: Puerta, peticion: PeticionTablero): Respuesta {
    const persona = puerta.persona;
    if (!persona) return error('Primero hay que entrar a la clase.');
    const esProfesor = persona.papel === 'profesor';
    const puedeMover = peticion.tipo === 'mover' && this.turno?.persona === persona && !this.enProblemas && !this.versus;
    const problema =
      esProfesor || puedeMover
        ? this.tablero.cambiar(peticion, !esProfesor)
        : 'Levanta la mano y espera el permiso del profesor para mover.';
    if (problema) {
      // Su pantalla pudo adelantarse: se le devuelve la posición verdadera.
      this.mostrarTablero(puerta);
      return error(problema);
    }
    for (const { puerta: otra } of this.personas.values()) if (otra) this.mostrarTablero(otra);
    this.ajustarReloj();
    return { ok: true };
  }

  private get enProblemas() {
    return this.preparando || this.ronda !== null;
  }

  private resolver(puerta: Puerta, jugadaEscrita: unknown, numero: unknown): Respuesta {
    const persona = puerta.persona;
    if (persona?.papel !== 'estudiante') return error('Solo los estudiantes resuelven los problemas.');
    if (!this.ronda) return error('No hay ningún problema en marcha.');
    if (this.ronda.modo === 'todos' && this.turno?.persona !== persona) {
      return error('Levanta la mano y espera el permiso del profesor para mover.');
    }
    const jugada = leerJugada(jugadaEscrita as never);
    if (!jugada) return error('Jugada no válida.');
    const problema = this.ronda.intentar(persona, jugada, numero);
    if (problema) return error(problema);
    this.revisarFinal();
    this.avisarProblema();
    return { ok: true };
  }

  /** El contrarreloj acaba cuando lo resuelven todos los que están; entre todos, al resolverlo. */
  private revisarFinal() {
    const ronda = this.ronda;
    if (!ronda || ronda.terminado) return;
    const estudiantes = this.de('estudiante');
    if (estudiantes.length > 0 && estudiantes.every((p) => ronda.resuelto(p))) this.terminarRonda();
  }

  private terminarRonda() {
    this.ronda?.terminar();
    this.terminarTurno();
    this.avisarProblema();
  }

  private dirigirProblemas(puerta: Puerta, peticion: PeticionProblema): Respuesta {
    if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
    if (this.versus && (peticion.tipo === 'prepararProblema' || peticion.tipo === 'habilitarProblema')) {
      return error('Primero hay que terminar las partidas.');
    }
    switch (peticion.tipo) {
      case 'prepararProblema':
        if (this.ronda) return error('Hay un problema en marcha.');
        this.preparando = peticion.preparando === true;
        this.terminarTurno();
        break;
      case 'guardarProblema': {
        const leido = leerProblema(peticion);
        if (typeof leido === 'string') return error(leido);
        const problema: Problema = { ...leido, id: crypto.randomUUID(), usado: false };
        const lugar = this.problemas.findIndex((p) => p.id === peticion.id);
        if (lugar >= 0) this.problemas[lugar] = problema;
        else if (this.problemas.length >= MAXIMO_PROBLEMAS) return error('Hay demasiados problemas. Borra alguno.');
        else this.problemas.push(problema);
        this.avisarProblemas();
        return { ok: true, id: problema.id };
      }
      case 'borrarProblema':
        this.problemas = this.problemas.filter((p) => p.id !== peticion.id);
        this.avisarProblemas();
        return { ok: true };
      case 'habilitarProblema':
        return this.habilitar(peticion.id, peticion.modo, peticion.minutos);
      case 'terminarProblema':
        this.terminarRonda();
        return { ok: true };
      case 'mostrarSolucion':
        if (this.ronda?.modo === 'contrarreloj' && !this.ronda.terminado) return error('Primero termina el contrarreloj.');
        this.ronda?.mostrarSolucion();
        this.terminarTurno();
        break;
      case 'cerrarProblema':
        this.cerrarProblema();
        return { ok: true };
    }
    this.avisarProblema();
    return { ok: true };
  }

  private habilitar(id: unknown, modo: unknown, minutos: unknown): Respuesta {
    const problema = this.problemas.find((p) => p.id === id);
    if (!problema) return error('Ese problema ya no está en la lista.');
    if (modo !== 'todos' && modo !== 'contrarreloj') return error('Datos no válidos.');
    if (modo === 'contrarreloj' && !(typeof minutos === 'number' && minutos >= 0.5 && minutos <= 60)) {
      return error('El tiempo debe estar entre medio minuto y 60 minutos.');
    }
    this.ronda?.terminar();
    this.terminarTurno();
    // Una jugada ilegal a la vista en el tablero de la clase dejaría parado el tiempo de los permisos.
    if (this.tablero.detenido) {
      this.tablero.cambiar({ tipo: 'deshacer' });
      for (const { puerta } of this.personas.values()) if (puerta) this.mostrarTablero(puerta);
    }
    const limiteMs = modo === 'contrarreloj' ? (minutos as number) * 60_000 : null;
    this.ronda = new Ronda(++this.rondas, problema, limiteMs, () => this.terminarRonda());
    this.preparando = false;
    problema.usado = true;
    for (const persona of this.de('estudiante')) {
      this.ronda.inscribir(persona);
      // Las manos levantadas eran para otra cosa.
      persona.mano = null;
      this.avisarMano(persona);
    }
    this.avisarLista();
    this.avisarProblemas();
    this.avisarProblema();
    return { ok: true };
  }

  private cerrarProblema() {
    this.ronda?.terminar();
    this.ronda = null;
    this.preparando = false;
    this.terminarTurno();
    this.avisarProblema();
  }

  private avisarProblemas() {
    for (const { puerta } of this.de('profesor')) puerta?.avisar({ tipo: 'problemas', lista: this.problemas });
  }

  private avisarProblema() {
    for (const { puerta } of this.personas.values()) if (puerta) this.mostrarProblema(puerta);
  }

  private mostrarProblema(puerta: Puerta) {
    const persona = puerta.persona;
    if (!persona) return;
    const problema = this.ronda?.visible(persona.papel === 'estudiante' ? persona : null) ?? null;
    puerta.avisar({ tipo: 'problema', problema: problema ?? (this.preparando ? 'preparando' : null) });
  }

  private dirigirVersus(puerta: Puerta, peticion: PeticionVersus): Respuesta {
    if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
    if (peticion.tipo === 'empezarVersus') return this.empezarVersus(peticion);
    if (!this.versus) return error('No hay partidas en marcha.');
    switch (peticion.tipo) {
      case 'cerrarVersus':
        this.cerrarVersus();
        return { ok: true };
      case 'pausarTodas':
        this.versus.pausarTodas(peticion.pausadas === true);
        return { ok: true };
      case 'atender':
        this.versus.atender(peticion.id);
        return { ok: true };
      case 'dirigirPartida': {
        const problema = this.versus.dirigir(peticion.id, peticion.accion);
        return problema ? error(problema) : { ok: true };
      }
    }
  }

  private empezarVersus({ parejas, sortearResto, minutos, segundos }: PeticionVersus & { tipo: 'empezarVersus' }): Respuesta {
    if (this.ronda) return error('Primero cierra el problema.');
    if (this.versus && !this.versus.terminada) return error('Todavía hay partidas en juego.');
    if (typeof minutos !== 'number' || !(minutos >= 0.5 && minutos <= 180)) {
      return error('Los minutos deben estar entre medio minuto y 180.');
    }
    if (typeof segundos !== 'number' || !(segundos >= 0 && segundos <= 60)) {
      return error('Los segundos por jugada deben estar entre 0 y 60.');
    }
    if (!Array.isArray(parejas) || !parejas.every((p) => Array.isArray(p) && p.length === 2)) return error('Datos no válidos.');
    const libres = new Map(this.de('estudiante').flatMap((p) => (p.puerta ? [[p.id, p] as const] : [])));
    const aMano: [Persona, Persona][] = [];
    for (const [idA, idB] of parejas) {
      const [a, b] = [libres.get(idA), libres.get(idB)];
      libres.delete(idA);
      if (!a || !b || a === b) return error('Alguien de tus parejas ya no está conectado. Revísalas.');
      libres.delete(idB);
      aMano.push([a, b]);
    }
    const todas = [...aMano, ...(sortearResto === true ? emparejar([...libres.values()], this.historial) : [])];
    if (todas.length === 0) return error('Hacen falta al menos dos estudiantes emparejados.');
    this.historial.anotar(todas, this.de('estudiante'));

    this.versus?.cerrar();
    this.preparando = false;
    this.terminarTurno();
    this.avisarProblema();
    for (const persona of this.de('estudiante')) {
      persona.mano = null;
      this.avisarMano(persona);
    }
    this.avisarLista();
    let ultima = '';
    const versus = new Versus(++this.rondas, todas, { inicialMs: minutos * 60_000, sumaMs: segundos * 1000 }, (id) => {
      if (this.versus !== versus) return;
      const partida = versus.partida(id);
      if (partida) this.avisarPartida(partida.id);
      // Quien termina pasa al Lobby y necesita las demás partidas, que hasta ahora no recibía.
      if (partida?.resultado) {
        for (const { puerta, nombre } of this.de('estudiante')) {
          if (puerta && partida.colorDe(nombre)) this.mostrarVersus(puerta);
        }
      }
      const actual = JSON.stringify(versus.visible(''));
      if (actual !== ultima) this.avisarVersus();
      ultima = actual;
    });
    this.versus = versus;
    for (const { puerta } of this.personas.values()) if (puerta) this.mostrarVersus(puerta);
    return { ok: true };
  }

  private cerrarVersus() {
    this.versus?.cerrar();
    this.versus = null;
    this.avisarVersus();
  }

  private jugar(puerta: Puerta, peticion: PeticionJugador): Respuesta {
    const persona = puerta.persona;
    const problema = persona && this.versus ? this.versus.jugar(persona.nombre, peticion) : 'No tienes ninguna partida en juego.';
    return problema ? error(problema) : { ok: true };
  }

  private estaConectado = (nombre: string) =>
    this.de('estudiante').some((p) => p.puerta !== null && comparable(p.nombre) === comparable(nombre));

  private avisarVersus() {
    for (const { puerta, nombre } of this.personas.values()) {
      puerta?.avisar({ tipo: 'versus', versus: this.versus?.visible(nombre) ?? null });
    }
  }

  private avisarPartida(id: string) {
    const partida = this.versus?.partida(id)?.visible(this.estaConectado);
    if (!partida) return;
    for (const { puerta, nombre } of this.personas.values()) {
      if (!this.versus?.juegaOtra(nombre, id)) puerta?.avisar({ tipo: 'partida', partida });
    }
  }

  /** Cambió la conexión de un jugador. */
  private avisarPartidaDe(persona: Persona) {
    const mia = persona.papel === 'estudiante' && this.versus?.visible(persona.nombre).mia;
    if (mia) this.avisarPartida(mia.id);
  }

  private mostrarVersus(puerta: Puerta) {
    if (!puerta.persona) return;
    // Primero las partidas, para que al llegar la ronda ya se puedan dibujar.
    for (const p of this.versus?.partidas ?? []) puerta.avisar({ tipo: 'partida', partida: p.visible(this.estaConectado) });
    puerta.avisar({ tipo: 'versus', versus: this.versus?.visible(puerta.persona.nombre) ?? null });
  }

  private levantarMano(puerta: Puerta, levantada: unknown): Respuesta {
    const persona = puerta.persona;
    if (persona?.papel !== 'estudiante') return error('Solo los estudiantes levantan la mano.');
    if (levantada !== true) persona.mano = null;
    else if (this.turno?.persona !== persona) persona.mano ??= ++this.manosLevantadas;
    this.avisarMano(persona);
    this.avisarLista();
    return { ok: true };
  }

  private darPermiso(puerta: Puerta, id: unknown): Respuesta {
    if (puerta.persona?.papel !== 'profesor') return error('Solo el profesor puede hacer esto.');
    if (this.versus || this.preparando || (this.ronda && (this.ronda.modo === 'contrarreloj' || this.ronda.terminado))) {
      return error('Ahora no hay un tablero en el que dar permiso.');
    }
    const persona = this.de('estudiante').find((p) => p.id === id);
    if (!persona) return error('Ese estudiante ya no está en la clase.');
    this.turno?.reloj.pausar();
    this.turno = { persona, reloj: new Turno(SEGUNDOS_PERMISO * 1000, () => this.terminarTurno()) };
    persona.mano = null;
    this.avisarMano(persona);
    if (!this.tablero.detenido) this.turno.reloj.correr();
    this.avisarTurno();
    this.avisarLista();
    return { ok: true };
  }

  private terminarTurno() {
    if (!this.turno) return;
    this.turno.reloj.pausar();
    this.turno = null;
    this.avisarTurno();
    this.avisarLista();
  }

  /** El tiempo se detiene mientras haya una jugada ilegal a la vista. */
  private ajustarReloj() {
    const reloj = this.turno?.reloj;
    if (!reloj || reloj.pausado === this.tablero.detenido) return;
    if (this.tablero.detenido) reloj.pausar();
    else reloj.correr();
    this.avisarTurno();
  }

  private avisarTurno() {
    for (const { puerta } of this.personas.values()) if (puerta) this.mostrarTurno(puerta);
  }

  private mostrarTurno(puerta: Puerta) {
    const { persona, reloj } = this.turno ?? {};
    puerta.avisar({
      tipo: 'turno',
      turno:
        persona && reloj
          ? {
              nombre: persona.nombre,
              avatar: persona.avatar,
              esTuyo: puerta.persona === persona,
              restanteMs: reloj.restante,
              pausado: reloj.pausado,
            }
          : null,
    });
  }

  private avisarMano(persona: Persona) {
    persona.puerta?.avisar({ tipo: 'mano', levantada: persona.mano !== null });
  }

  /** Lo que necesita ver quien acaba de entrar o de volver. */
  private ponerAlDia(puerta: Puerta) {
    this.mostrarTablero(puerta);
    this.mostrarTurno(puerta);
    this.mostrarProblema(puerta);
    this.mostrarVersus(puerta);
    if (puerta.persona?.papel === 'profesor') puerta.avisar({ tipo: 'problemas', lista: this.problemas });
    if (puerta.persona) this.avisarMano(puerta.persona);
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
    if (this.turno?.persona === persona) this.terminarTurno();
    if (persona.puerta) persona.puerta.persona = null;
    persona.puerta = null;
    this.personas.delete(persona.id);
    this.avisarLista();
    // Sin profesor nadie podría sacar a la clase del problema.
    if (persona.papel === 'estudiante') this.revisarFinal();
    else if (this.enProblemas && this.de('profesor').length === 0) this.cerrarProblema();
    // Las partidas siguen aunque falte alguien; se cierran cuando ya no queda nadie.
    if (this.personas.size === 0) this.cerrarVersus();
    else this.avisarPartidaDe(persona);
  }

  private de(papel: Persona['papel']) {
    return [...this.personas.values()].filter((p) => p.papel === papel);
  }

  private sesionDe({ papel, nombre, avatar, pase }: Persona): Sesion {
    return papel === 'profesor' ? { papel, pase } : { papel, nombre, avatar, pase };
  }

  private avisarLista() {
    // Primero las manos levantadas, en orden de llegada; después el resto, como entraron.
    const lista = this.de('estudiante')
      .sort((a, b) => (a.mano ?? Infinity) - (b.mano ?? Infinity) || 0)
      .map((p) => ({
        id: p.id,
        nombre: p.nombre,
        avatar: p.avatar,
        conectado: p.puerta !== null,
        mano: p.mano !== null,
        mueve: this.turno?.persona === p,
      }));
    for (const { puerta } of this.de('profesor')) puerta?.avisar({ tipo: 'estudiantes', lista });
    const companeros = lista.map(({ id: _, ...visible }) => visible);
    for (const { puerta } of this.de('estudiante')) puerta?.avisar({ tipo: 'companeros', lista: companeros });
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
