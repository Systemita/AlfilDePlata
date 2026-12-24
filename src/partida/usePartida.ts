import { useMemo, useState } from 'react';
import { reproducir, type Jugada } from './partida.ts';

export function usePartida() {
  const [jugadas, setJugadas] = useState<Jugada[]>([]);
  const [girado, setGirado] = useState(false);
  const juego = useMemo(() => reproducir(jugadas), [jugadas]);
  return {
    juego,
    girado,
    ultima: jugadas.at(-1),
    vacia: jugadas.length === 0,
    mover: (jugada: Jugada) => setJugadas((previas) => [...previas, jugada]),
    deshacer: () => setJugadas((previas) => previas.slice(0, -1)),
    reiniciar: () => setJugadas([]),
    girar: () => setGirado((g) => !g),
  };
}
