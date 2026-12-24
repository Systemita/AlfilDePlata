/** Frena a quien prueba contraseñas al azar: tantos fallos por minuto desde una misma dirección. */
export const FALLOS_POR_MINUTO = { entrar: 40, entrarProfesor: 6 };

export class Intentos {
  private readonly fallos = new Map<string, number>();

  constructor() {
    setInterval(() => this.fallos.clear(), 60_000).unref();
  }
  bloqueado(tipo: keyof typeof FALLOS_POR_MINUTO, direccion: string) {
    return (this.fallos.get(`${tipo} ${direccion}`) ?? 0) >= FALLOS_POR_MINUTO[tipo];
  }
  /** Se anota antes de comprobar, para que muchos intentos a la vez también cuenten. */
  anotar(tipo: keyof typeof FALLOS_POR_MINUTO, direccion: string, cantidad: 1 | -1) {
    const llave = `${tipo} ${direccion}`;
    this.fallos.set(llave, Math.max(0, (this.fallos.get(llave) ?? 0) + cantidad));
  }
}
