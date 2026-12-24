import { useEffect, useState } from 'react';
import type { Estudiante } from '../../compartido/protocolo.ts';
import type { Pedir } from '../conexion/useSesion.ts';

const TIEMPO_PARA_CONFIRMAR_MS = 4000;

export function ListaEstudiantes({ estudiantes, pedir }: { estudiantes: Estudiante[]; pedir: Pedir }) {
  const [porSacar, setPorSacar] = useState<string | null>(null);
  const [error, setError] = useState('');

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
    const respuesta = await pedir({ tipo: 'sacar', id });
    setError(respuesta.ok ? '' : respuesta.error);
  }

  return (
    <section>
      <h2>Estudiantes ({estudiantes.length})</h2>
      {error && (
        <p className="aviso" role="alert">
          {error}
        </p>
      )}
      {estudiantes.length === 0 ? (
        <p>Todavía no ha entrado nadie. Comparte la contraseña de la clase para que entren.</p>
      ) : (
        <ul className="estudiantes">
          {estudiantes.map(({ id, nombre, conectado }) => (
            <li key={id}>
              <span>
                <b>{nombre}</b>
                {!conectado && <small>Sin conexión</small>}
              </span>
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
