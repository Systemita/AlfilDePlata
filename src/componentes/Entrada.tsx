import { useRef, useState } from 'react';
import type { IdAvatar } from '../../compartido/avatares.ts';
import { LARGO_MAXIMO_NOMBRE } from '../../compartido/protocolo.ts';
import escudo from '../assets/escudo.webp';
import { ES_VISTA, type Pedir } from '../conexion/useSesion.ts';
import { CLAVES_EJEMPLO } from '../conexion/vista.ts';
import { guardarRecuerdo, leerRecuerdo } from '../conexion/recuerdo.ts';
import { CampoClave } from './CampoClave.tsx';
import { ElegirAvatar } from './ElegirAvatar.tsx';
import { Formulario } from './Formulario.tsx';

const CLICS_SECRETOS = 3;
const PAUSA_MAXIMA_ENTRE_CLICS_MS = 700;

interface Props {
  motivo: string;
  pedir: Pedir;
  alDescubrirProfesor: () => void;
}

export function Entrada({ motivo, pedir, alDescubrirProfesor }: Props) {
  const [recuerdo] = useState(leerRecuerdo);
  const [nombre, setNombre] = useState(recuerdo.nombre);
  const [avatar, setAvatar] = useState<IdAvatar | undefined>(recuerdo.avatar);
  const [clave, setClave] = useState('');
  const clics = useRef({ cantidad: 0, ultimo: 0 });

  // Tres clics seguidos en el escudo llevan a la entrada del profesor.
  function tocarEscudo(momento: number) {
    const seguido = momento - clics.current.ultimo < PAUSA_MAXIMA_ENTRE_CLICS_MS;
    clics.current = { cantidad: seguido ? clics.current.cantidad + 1 : 1, ultimo: momento };
    if (clics.current.cantidad >= CLICS_SECRETOS) alDescubrirProfesor();
  }

  return (
    <main className="entrada">
      <div className="entrada-escudo">
        <img
          src={escudo}
          width={720}
          height={812}
          alt="Escudo del club Alfil de Plata, 2025, Soná"
          draggable={false}
          onClick={(e) => tocarEscudo(e.timeStamp)}
        />
      </div>
      <Formulario
        key={motivo}
        className="entrada-formulario"
        boton="Entrar"
        pedir={pedir}
        avisoInicial={motivo}
        preparar={() =>
          !nombre.trim()
            ? 'Escribe tu nombre para que te reconozcan en la clase.'
            : !clave
              ? 'Escribe la contraseña que te dio el profesor.'
              : { tipo: 'entrar', nombre, clave, avatar }
        }
        alLograr={() => guardarRecuerdo({ nombre: nombre.trim(), avatar })}
      >
        <h1>Entra a la clase</h1>
        <div className="campo">
          <label htmlFor="nombre">Tu nombre</label>
          <input
            id="nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={LARGO_MAXIMO_NOMBRE}
            autoComplete="nickname"
          />
        </div>
        <CampoClave etiqueta="Contraseña de la clase" valor={clave} alCambiar={setClave} />
        <ElegirAvatar elegido={avatar} alElegir={setAvatar} />
        {ES_VISTA && (
          <p className="nota">
            Vista previa: la contraseña es <b>{CLAVES_EJEMPLO.clase}</b>. Para ver el aviso de nombre repetido, entra como
            «Ana».
          </p>
        )}
      </Formulario>
    </main>
  );
}
