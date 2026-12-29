import { useState } from 'react';
import { useSesion } from './conexion/useSesion.ts';
import { AccesoProfesor } from './componentes/AccesoProfesor.tsx';
import { Entrada } from './componentes/Entrada.tsx';
import { PaginaEstudiante } from './componentes/PaginaEstudiante.tsx';
import { ProblemaEstudiante } from './componentes/ProblemaEstudiante.tsx';
import { VersusEstudiante } from './componentes/VersusEstudiante.tsx';
import { PaginaProfesor } from './componentes/PaginaProfesor.tsx';

export function App() {
  const {
    sesion,
    turno,
    mano,
    tablero,
    cambiarTablero,
    versus,
    problema,
    problemas,
    estudiantes,
    companeros,
    conectado,
    reanudando,
    motivo,
    pedir,
    salir,
  } = useSesion();
  const [accesoProfesor, setAccesoProfesor] = useState(false);

  function pantalla() {
    if (reanudando) return <p className="cargando">Volviendo a la clase…</p>;
    if (sesion?.papel === 'profesor') {
      return (
        <PaginaProfesor
          tablero={tablero}
          versus={versus}
          problema={problema}
          problemas={problemas}
          turno={turno}
          cambiarTablero={cambiarTablero}
          conectado={conectado}
          estudiantes={estudiantes}
          pedir={pedir}
          alSalir={() => {
            // Al salir se vuelve a la entrada normal, para no dejar a la vista la del profesor.
            setAccesoProfesor(false);
            salir();
          }}
        />
      );
    }
    if (sesion && versus) {
      return (
        <VersusEstudiante
          nombre={sesion.nombre}
          avatar={sesion.avatar}
          versus={versus}
          conectado={conectado}
          pedir={pedir}
          alSalir={salir}
        />
      );
    }
    if (sesion && problema) {
      return (
        <ProblemaEstudiante
          nombre={sesion.nombre}
          avatar={sesion.avatar}
          companeros={companeros}
          problema={problema}
          turno={turno}
          mano={mano}
          conectado={conectado}
          pedir={pedir}
          alSalir={salir}
        />
      );
    }
    if (sesion) {
      return (
        <PaginaEstudiante
          nombre={sesion.nombre}
          avatar={sesion.avatar}
          companeros={companeros}
          tablero={tablero}
          turno={turno}
          mano={mano}
          conectado={conectado}
          cambiarTablero={cambiarTablero}
          pedir={pedir}
          alSalir={salir}
        />
      );
    }
    if (accesoProfesor) {
      return <AccesoProfesor motivo={motivo} pedir={pedir} alVolver={() => setAccesoProfesor(false)} />;
    }
    return <Entrada motivo={motivo} pedir={pedir} alDescubrirProfesor={() => setAccesoProfesor(true)} />;
  }

  return (
    <>
      {!conectado && (
        <p className="sin-conexion" role="status">
          Sin conexión. Reconectando…
        </p>
      )}
      {pantalla()}
    </>
  );
}
