import { useEffect, useState } from 'react';
import { useAvisoSonoro } from '../sonido/useAvisoSonoro.ts';
import type { Estudiante, Peticion } from '../../compartido/protocolo.ts';
import { SEGUNDOS_EXTRA } from '../../compartido/ajustes.ts';
import { Avatar } from './Avatar.tsx';
import type { Pedir } from '../conexion/useSesion.ts';

const TIEMPO_PARA_CONFIRMAR_MS = 4000;

interface Props {
  estudiantes: Estudiante[];
  pedir: Pedir;
  /** Sin permisos cuando no hay un tablero en el que mueva uno solo. */
  conPermisos?: boolean;
}

export function ListaEstudiantes({ estudiantes, pedir, conPermisos = true }: Props) {
  const [porSacar, setPorSacar] = useState<string | null>(null);
  const [error, setError] = useState('');
  const manos = estudiantes.filter((e) => e.mano).length;
  const sonido = useAvisoSonoro(manos);

  async function enviar(peticion: Peticion) {
    const respuesta = await pedir(peticion);
    setError(respuesta.ok ? '' : respuesta.error);
  }

  useEffect(() => {
    if (!porSacar) return;
    const espera = setTimeout(() => setPorSacar(null), TIEMPO_PARA_CONFIRMAR_MS);
    return () => clearTimeout(espera);
  }, [porSacar]);

  // El primer clic pide confirmar, para no sacar a nadie por accidente.
  async function sacar(id: string) {
    if (porSacar !== id) {
      setPorSacar(id);
      return;
    }
    setPorSacar(null);
    await enviar({ tipo: 'sacar', id });
  }

  return (
    <section>
      <div className="titulo-estudiantes">
        <h2>Estudiantes ({estudiantes.length})</h2>
        <button className="secundario" aria-pressed={sonido.activo} onClick={sonido.alternar}>
          Sonido: {sonido.activo ? 'sí' : 'no'}
        </button>
      </div>
      <p className="oculto" role="status">
        {manos > 0 && `Manos levantadas: ${manos}`}
      </p>
      {error && (
        <p className="aviso" role="alert">
          {error}
        </p>
      )}
      {estudiantes.length === 0 ? (
        <p>Todavía no ha entrado nadie. Comparte la contraseña de la clase para que entren.</p>
      ) : (
        <ul className="estudiantes">
          {estudiantes.map(({ id, nombre, avatar, conectado, mano, mueve }) => (
            <li key={id} className={mano ? 'con-mano' : undefined}>
              <Avatar cual={avatar} />
              <span>
                <b>{nombre}</b>
                {mano && <small>✋ Mano levantada</small>}
                {mueve && <small>Mueve</small>}
                {!conectado && <small>Sin conexión</small>}
              </span>
              {mueve ? (
                <>
                  <button onClick={() => enviar({ tipo: 'masTiempo' })}>+{SEGUNDOS_EXTRA} s</button>
                  <button onClick={() => enviar({ tipo: 'quitarPermiso' })} aria-label={`Quitar permiso a ${nombre}`}>
                    Quitar permiso
                  </button>
                </>
              ) : (
                conPermisos && (
                  <button onClick={() => enviar({ tipo: 'darPermiso', id })} aria-label={`Dar permiso a ${nombre}`}>
                    Dar permiso
                  </button>
                )
              )}
              <button
                className={porSacar === id ? 'peligro' : 'secundario'}
                aria-label={porSacar === id ? `Confirmar: sacar a ${nombre}` : `Sacar a ${nombre}`}
                onClick={() => sacar(id)}
              >
                {porSacar === id ? 'Confirmar' : 'Sacar'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
