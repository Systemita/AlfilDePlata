import { useEffect, useState } from 'react';

/** Vuelve a dibujar varias veces por segundo mientras corre un reloj. */
export function useRefresco(corre: boolean) {
  const [, refrescar] = useState(0);
  useEffect(() => {
    if (!corre) return;
    const reloj = setInterval(() => refrescar((n) => n + 1), 200);
    return () => clearInterval(reloj);
  }, [corre]);
}
