/** Cuenta atrás que se puede pausar y ampliar. */
export class Turno {
  private restanteMs: number;
  private desde: number | null = null;
  private espera?: ReturnType<typeof setTimeout>;
  private readonly alAgotarse: () => void;

  constructor(duracionMs: number, alAgotarse: () => void) {
    this.restanteMs = duracionMs;
    this.alAgotarse = alAgotarse;
  }
  get pausado() {
    return this.desde === null;
  }
  get restante() {
    return Math.max(0, this.restanteMs - (this.desde === null ? 0 : Date.now() - this.desde));
  }
  correr() {
    if (this.desde !== null) return;
    this.desde = Date.now();
    this.espera = setTimeout(this.alAgotarse, this.restanteMs);
  }
  pausar() {
    clearTimeout(this.espera);
    this.restanteMs = this.restante;
    this.desde = null;
  }
  sumar(ms: number) {
    const corria = !this.pausado;
    this.pausar();
    this.restanteMs += ms;
    if (corria) this.correr();
  }
}
