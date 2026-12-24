import { useState } from 'react';
import escudo from '../assets/escudo.webp';
import { ES_VISTA, type Pedir } from '../conexion/useSesion.ts';
import { CLAVES_EJEMPLO } from '../conexion/vista.ts';
import { CampoClave } from './CampoClave.tsx';
import { Formulario } from './Formulario.tsx';

export function AccesoProfesor({ motivo, pedir, alVolver }: { motivo: string; pedir: Pedir; alVolver: () => void }) {
  const [clave, setClave] = useState('');
  return (
    <main className="acceso-profesor">
      <img src={escudo} width={720} height={812} alt="" />
      <Formulario
        key={motivo}
        className="entrada-formulario"
        boton="Entrar como profesor"
        pedir={pedir}
        avisoInicial={motivo}
        preparar={() => (clave ? { tipo: 'entrarProfesor', clave } : 'Escribe la contraseña de admin.')}
      >
        <h1>Entrada del profesor</h1>
        <CampoClave
          etiqueta="Contraseña de admin"
          valor={clave}
          alCambiar={setClave}
          autoComplete="current-password"
        />
        {ES_VISTA && (
          <p className="nota">
            Vista previa: la contraseña es <b>{CLAVES_EJEMPLO.admin}</b>.
          </p>
        )}
      </Formulario>
      <button className="secundario" onClick={alVolver}>
        Volver a la entrada de estudiantes
      </button>
    </main>
  );
}
