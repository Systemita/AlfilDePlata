import { useEffect, useRef, useState } from 'react';

const LLAVE = 'alfil-sonido';

/** Dos notas cortas, creadas en el momento para no cargar un archivo. */
function sonar(audio: AudioContext) {
  void audio.resume();
  [660, 880].forEach((tono, i) => {
    const inicio = audio.currentTime + i * 0.14;
    const nota = audio.createOscillator();
    const volumen = audio.createGain();
    nota.frequency.value = tono;
    volumen.gain.setValueAtTime(0.15, inicio);
    volumen.gain.exponentialRampToValueAtTime(0.001, inicio + 0.22);
    nota.connect(volumen).connect(audio.destination);
    nota.start(inicio);
    nota.stop(inicio + 0.24);
  });
}

/** Suena cada vez que sube la cantidad de manos levantadas. */
export function useAvisoSonoro(manos: number) {
  const [activo, setActivo] = useState(() => {
    try {
      return localStorage.getItem(LLAVE) !== 'no';
    } catch {
      return true;
    }
  });
  const antes = useRef(manos);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    const subio = manos > antes.current;
    antes.current = manos;
    if (subio && activo) sonar((audio.current ??= new AudioContext()));
  }, [manos, activo]);

  function alternar() {
    setActivo(!activo);
    try {
      localStorage.setItem(LLAVE, activo ? 'no' : 'si');
    } catch {
      // Sin almacenamiento, la preferencia dura hasta recargar.
    }
  }
  return { activo, alternar };
}
