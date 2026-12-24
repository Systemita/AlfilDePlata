import { useState } from 'react';
import { LARGO_MINIMO_CLAVE } from '../../compartido/protocolo.ts';
import type { Pedir } from '../conexion/useSesion.ts';
import { CampoClave } from './CampoClave.tsx';
import { Formulario } from './Formulario.tsx';

export function CambiarClaves({ pedir }: { pedir: Pedir }) {
  return (
    <section className="claves">
      <h2>Contraseñas</h2>
      <CambiarClase pedir={pedir} />
      <CambiarAdmin pedir={pedir} />
    </section>
  );
}

function CambiarClase({ pedir }: { pedir: Pedir }) {
  const [nueva, setNueva] = useState('');
  const [lista, setLista] = useState('');
  return (
    <details>
      <summary>Cambiar la de la clase</summary>
      <Formulario
        boton="Guardar contraseña"
        pedir={pedir}
        preparar={() => {
          setLista('');
          return nueva ? { tipo: 'cambiarClave', cual: 'clase', nueva } : 'Escribe la contraseña nueva.';
        }}
        alLograr={() => {
          setLista(nueva);
          setNueva('');
        }}
      >
        <CampoClave
          etiqueta={`Nueva contraseña (mínimo ${LARGO_MINIMO_CLAVE.clase} caracteres)`}
          valor={nueva}
          alCambiar={setNueva}
        />
      </Formulario>
      <p role="status">
        {lista && (
          <>
            Listo. Comparte <b>{lista}</b> con quienes falten por entrar. Los que ya están en la clase siguen dentro.
          </>
        )}
      </p>
    </details>
  );
}

function CambiarAdmin({ pedir }: { pedir: Pedir }) {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [lista, setLista] = useState(false);
  return (
    <details>
      <summary>Cambiar la de admin</summary>
      <Formulario
        boton="Guardar contraseña"
        pedir={pedir}
        preparar={() => {
          setLista(false);
          if (!actual || !nueva) return 'Escribe la contraseña actual y la nueva.';
          if (nueva !== repetida) return 'Las dos contraseñas nuevas no coinciden.';
          return { tipo: 'cambiarClave', cual: 'admin', actual, nueva };
        }}
        alLograr={() => {
          setLista(true);
          setActual('');
          setNueva('');
          setRepetida('');
        }}
      >
        <CampoClave etiqueta="Contraseña actual" valor={actual} alCambiar={setActual} autoComplete="current-password" />
        <CampoClave
          etiqueta={`Nueva contraseña (mínimo ${LARGO_MINIMO_CLAVE.admin} caracteres)`}
          valor={nueva}
          alCambiar={setNueva}
          autoComplete="new-password"
        />
        <CampoClave
          etiqueta="Repite la nueva contraseña"
          valor={repetida}
          alCambiar={setRepetida}
          autoComplete="new-password"
        />
      </Formulario>
      <p role="status">{lista && 'Listo. Úsala la próxima vez que entres como profesor.'}</p>
    </details>
  );
}
