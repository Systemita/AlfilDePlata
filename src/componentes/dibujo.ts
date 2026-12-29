import { MAXIMO_FLECHAS, type Marcas } from '../../compartido/protocolo.ts';

/** Añade una flecha o, si es la misma casilla, una marca. Repetirla la borra. */
export function alternarDibujo({ flechas, casillas }: Marcas, desde: string, hasta: string): Marcas {
  if (desde === hasta) {
    const quedan = casillas.filter((c) => c !== desde);
    return { flechas, casillas: quedan.length < casillas.length ? quedan : [...casillas, desde] };
  }
  const quedan = flechas.filter((f) => f.desde !== desde || f.hasta !== hasta);
  return {
    casillas,
    flechas: quedan.length < flechas.length ? quedan : [...flechas, { desde, hasta }].slice(-MAXIMO_FLECHAS),
  };
}
