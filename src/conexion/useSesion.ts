import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  TABLERO_INICIAL,
  type Companero,
  type EstadoTablero,
  type PartidaVisible,
  type VersusVisible,
  type Problema,
  type RondaVisible,
  type Estudiante,
  type Peticion,
  type PeticionTablero,
  type Respuesta,
  type Sesion,
  type TurnoVisible,
} from '../../compartido/protocolo.ts';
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

/** `hasta` es el momento en que se acaba, según el reloj de esta pantalla (performance.now). */
export type TurnoLocal = TurnoVisible & { hasta: number };
/** `hasta`: cuándo se acaba el contrarreloj, según el reloj de esta pantalla. */
export type RondaLocal = RondaVisible & { hasta: number };
export type ProblemaLocal = 'preparando' | RondaLocal | null;
/** `recibida`: cuándo llegó, según el reloj de esta pantalla; desde ahí se descuenta el tiempo. */
export type PartidaLocal = PartidaVisible & { recibida: number };
export interface VersusLocal {
  ronda: VersusVisible;
  partidas: PartidaLocal[];
}
/** Cambia el tablero de la clase y lo muestra ya, sin esperar al servidor. */
export type CambiarTablero = (peticion: PeticionTablero, anticipado: EstadoTablero) => void;
export type Pedir = (peticion: Peticion) => Promise<Respuesta>;

export function useSesion() {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [companeros, setCompaneros] = useState<Companero[]>([]);
  const [conectado, setConectado] = useState(true);
  const [reanudando, setReanudando] = useState(() => pase.leer() !== null);
  const [motivo, setMotivo] = useState('');
  const [tablero, setTablero] = useState<EstadoTablero>(TABLERO_INICIAL);
  const [turno, setTurno] = useState<TurnoLocal | null>(null);
  const [problema, setProblema] = useState<ProblemaLocal>(null);
  const [problemas, setProblemas] = useState<Problema[]>([]);
  const [ronda, setRonda] = useState<VersusVisible | null>(null);
  const [partidas, setPartidas] = useState<Record<string, PartidaLocal>>({});
  const [mano, setMano] = useState(false);
  const huboCorte = useRef(false);
  const confirmado = useRef<EstadoTablero>(TABLERO_INICIAL);
  const porConfirmar = useRef(0);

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
          else if (aviso.tipo === 'companeros') setCompaneros(aviso.lista);
          else if (aviso.tipo === 'turno') {
            setTurno(aviso.turno && { ...aviso.turno, hasta: performance.now() + aviso.turno.restanteMs });
          } else if (aviso.tipo === 'problemas') setProblemas(aviso.lista);
          else if (aviso.tipo === 'versus') {
            setRonda(aviso.versus);
            if (!aviso.versus) setPartidas({});
          } else if (aviso.tipo === 'partida') {
            const partida = { ...aviso.partida, recibida: performance.now() };
            setPartidas((antes) => ({ ...antes, [partida.id]: partida }));
          } else if (aviso.tipo === 'problema') {
            const p = aviso.problema;
            setProblema(typeof p === 'object' && p ? { ...p, hasta: performance.now() + (p.restanteMs ?? 0) } : p);
          } else if (aviso.tipo === 'mano') setMano(aviso.levantada);
          else if (aviso.tipo === 'tablero') {
            confirmado.current = aviso.tablero;
            // Con cambios propios en camino se espera, para que el tablero no salte hacia atrás.
            if (porConfirmar.current === 0) setTablero(aviso.tablero);
          } else if (aviso.tipo === 'fuera') cerrar(aviso.motivo);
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

  const cambiarTablero = useCallback<CambiarTablero>(async (peticion, anticipado) => {
    setTablero(anticipado);
    porConfirmar.current += 1;
    await conexion.pedir(peticion);
    porConfirmar.current -= 1;
    if (porConfirmar.current === 0) setTablero(confirmado.current);
  }, []);

  const salir = useCallback(() => {
    void conexion.pedir({ tipo: 'salir' });
    cerrar('');
  }, [cerrar]);

  const versus = useMemo<VersusLocal | null>(
    () => ronda && { ronda, partidas: ronda.partidas.flatMap((id) => partidas[id] ?? []) },
    [ronda, partidas],
  );

  return {
    versus,
    sesion,
    turno,
    mano,
    tablero,
    cambiarTablero,
    problema,
    problemas,
    estudiantes,
    companeros,
    conectado,
    reanudando,
    motivo,
    pedir,
    salir,
  };
}
