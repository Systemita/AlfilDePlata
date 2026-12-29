import { useEffect, useState } from 'react';

const TIEMPO_PARA_CONFIRMAR_MS = 4000;

/** El primer clic pide confirmar, para no hacer algo sin vuelta atrás por accidente. */
export function useConfirmar(hacer: () => void) {
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    if (!confirmando) return;
    const espera = setTimeout(() => setConfirmando(false), TIEMPO_PARA_CONFIRMAR_MS);
    return () => clearTimeout(espera);
  }, [confirmando]);
  return {
    confirmando,
    pulsar: () => {
      setConfirmando(!confirmando);
      if (confirmando) hacer();
    },
  };
}
