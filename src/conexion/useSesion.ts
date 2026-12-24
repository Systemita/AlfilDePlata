import { useCallback, useEffect, useRef, useState } from 'react';
import type { Estudiante, Peticion, Respuesta, Sesion } from '../../compartido/protocolo.ts';
import { conexionServidor } from './servidor.ts';
import { conexionVista } from './vista.ts';

export const ES_VISTA = import.meta.env.MODE === 'vista';
const conexion = ES_VISTA ? conexionVista() : conexionServidor();

// El pase permite volver a la clase tras recargar la página o perder la conexión.
const LLAVE_PASE = 'alfil-pase';
const pase = {
  leer: () => (ES_VISTA ? null : sessionStorage.getItem(LLAVE_PASE)),
  guardar: (valor: string | null) => {
    if (ES_VISTA) return;
    if (valor) sessionStorage.setItem(LLAVE_PASE, valor);
    else sessionStorage.removeItem(LLAVE_PASE);
  },
};

export type Pedir = (peticion: Peticion) => Promise<Respuesta>;

export function useSesion() {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [conectado, setConectado] = useState(true);
  const [reanudando, setReanudando] = useState(() => pase.leer() !== null);
  const [motivo, setMotivo] = useState('');
  const huboCorte = useRef(false);

  const cerrar = useCallback((porque: string) => {
    pase.guardar(null);
    setSesion(null);
    setEstudiantes([]);
    setMotivo(porque);
  }, []);

  const pedir = useCallback<Pedir>(async (peticion) => {
    const respuesta = await conexion.pedir(peticion);
    if (respuesta.ok && respuesta.sesion) {
      pase.guardar(respuesta.sesion.pase);
      setSesion(respuesta.sesion);
      setMotivo('');
    }
    return respuesta;
  }, []);

  useEffect(
    () =>
      conexion.escuchar({
        aviso(aviso) {
          if (aviso.tipo === 'estudiantes') setEstudiantes(aviso.lista);
          else cerrar(aviso.motivo);
        },
        async conectado(si) {
          setConectado(si);
          if (!si) huboCorte.current = true;
          const guardado = pase.leer();
          if (!si || !guardado) return;
          const respuesta = await pedir({ tipo: 'reanudar', pase: guardado });
          // Si se cortó mientras tanto, lo reintenta la siguiente conexión.
          if (!respuesta.ok && respuesta.error.startsWith('La sesión')) cerrar(huboCorte.current ? respuesta.error : '');
          setReanudando(false);
        },
      }),
    [cerrar, pedir],
  );

  const salir = useCallback(() => {
    void conexion.pedir({ tipo: 'salir' });
    cerrar('');
  }, [cerrar]);

  return { sesion, estudiantes, conectado, reanudando, motivo, pedir, salir };
}
