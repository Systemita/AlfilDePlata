import { useMemo, useState, type ReactNode } from 'react';
import { ILEGALES_PARA_PERDER, MINUTOS_POR_ILEGAL } from '../../compartido/ajustes.ts';
import { reproducir } from '../../compartido/partida.ts';
import { SIN_MARCAS, type AccionPartida, type Color, type Estudiante, type Puntos } from '../../compartido/protocolo.ts';
import type { PartidaLocal, Pedir, VersusLocal } from '../conexion/useSesion.ts';
import { useAvisoSonoro } from '../sonido/useAvisoSonoro.ts';
import { alternarDibujo } from './dibujo.ts';
import { ListaEstudiantes } from './ListaEstudiantes.tsx';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Lobby, TablaPartidas } from './Lobby.tsx';
import { Marco } from './Marco.tsx';
import { TableroPartida } from './TableroPartida.tsx';
import { useConfirmar } from './useConfirmar.ts';

interface Props {
  versus: VersusLocal;
  estudiantes: Estudiante[];
  conectado: boolean;
  pedir: Pedir;
  alPrepararOtra: () => void;
  alVolver: () => void;
  alSalir: () => void;
}

export function VersusProfesor({ versus, estudiantes, conectado, pedir, alPrepararOtra, alVolver, alSalir }: Props) {
  const { ronda, partidas } = versus;
  const [abierta, setAbierta] = useState<string | null>(null);
  const [atendida, setAtendida] = useState<string | null>(null);
  // Una jugada ilegal lleva al profesor a ese tablero, esté donde esté.
  if (ronda.atendiendo !== atendida) {
    setAtendida(ronda.atendiendo);
    if (ronda.atendiendo) setAbierta(ronda.atendiendo);
  }
  useAvisoSonoro(ronda.ilegales.length);
  function cerrar() {
    alVolver();
    void pedir({ tipo: 'cerrarVersus' });
  }
  const volver = useConfirmar(cerrar);
  const partida = partidas.find((p) => p.id === abierta);

  function abrir(id: string) {
    setAbierta(id);
    if (ronda.ilegales.includes(id)) void pedir({ tipo: 'atender', id });
  }

  // Tras resolver una, las que esperan se atienden con un botón.
  const siguiente = ronda.atendiendo ? undefined : ronda.ilegales[0];
  const esperando = siguiente && (
    <div className="alerta" role="alert">
      <p>
        {ronda.ilegales.length === 1
          ? 'Hay otro tablero esperando por una jugada ilegal.'
          : `Hay ${ronda.ilegales.length} tableros esperando por una jugada ilegal.`}
      </p>
      <button onClick={() => abrir(siguiente)}>Siguiente tablero</button>
    </div>
  );

  if (partida) {
    return (
      <Marco quien="Profesor" avatar="profesor" alSalir={alSalir} distribucion="con-relojes">
        <PartidaProfesor
          key={partida.id}
          partida={partida}
          atendiendo={ronda.atendiendo}
          conectado={conectado}
          pedir={pedir}
          alLobby={() => setAbierta(null)}
        >
          {esperando}
        </PartidaProfesor>
      </Marco>
    );
  }

  const hayEnMarcha = partidas.some((p) => !p.resultado && !p.pausada);
  return (
    <Marco quien="Profesor" avatar="profesor" alSalir={alSalir} distribucion="lobby">
      <h1>{ronda.terminada ? 'Terminaron las partidas' : 'Partidas en juego'}</h1>
      {ronda.terminada ? (
        <div className="controles">
          <button onClick={alPrepararOtra}>Nueva ronda</button>
          <button className="secundario" onClick={cerrar}>
            Volver a la clase
          </button>
        </div>
      ) : (
        <>
          {esperando}
          <Lobby versus={versus} alAbrir={abrir} />
          <div className="controles">
            <button disabled={!conectado} onClick={() => void pedir({ tipo: 'pausarTodas', pausadas: hayEnMarcha })}>
              {hayEnMarcha ? 'Pausar todas' : 'Reanudar todas'}
            </button>
            <button className={volver.confirmando ? 'peligro' : 'secundario'} onClick={volver.pulsar}>
              {volver.confirmando ? 'Confirmar: cortar todas las partidas' : 'Volver a la clase'}
            </button>
          </div>
        </>
      )}
      <TablaPartidas partidas={partidas} />
      <div className="panel">
        <ListaEstudiantes estudiantes={estudiantes} pedir={pedir} conPermisos={false} />
      </div>
    </Marco>
  );
}

interface PropsPartida {
  partida: PartidaLocal;
  atendiendo: string | null;
  conectado: boolean;
  pedir: Pedir;
  alLobby: () => void;
  children: ReactNode;
}

function PartidaProfesor({ partida, atendiendo, conectado, pedir, alLobby, children }: PropsPartida) {
  const { id, tablero, pausada, resultado, jugadores } = partida;
  const { jugadas, marcas, ilegal } = tablero;
  const [girado, setGirado] = useState(false);
  const [quiereDibujar, setQuiereDibujar] = useState(false);
  const [minutosExtra, setMinutosExtra] = useState(String(MINUTOS_POR_ILEGAL));
  const [porTerminar, setPorTerminar] = useState(false);
  const [aviso, setAviso] = useState('');
  const juego = useMemo(() => reproducir(jugadas), [jugadas]);
  const dibujando = quiereDibujar && pausada && !resultado;

  async function dirigir(accion: AccionPartida) {
    const respuesta = await pedir({ tipo: 'dirigirPartida', id, accion });
    setAviso(respuesta.ok ? '' : respuesta.error);
  }
  const culpable = jugadores[juego.turn()];
  const rival = jugadores[juego.turn() === 'w' ? 'b' : 'w'];
  const resolver = (decision: 'tiempo' | 'perdonar' | 'finalizar') =>
    void dirigir({ tipo: 'ilegal', decision, segundos: Number(minutosExtra.replace(',', '.')) * 60 });
  const hayDibujos = marcas.flechas.length > 0 || marcas.casillas.length > 0;
  const finales: { puntos: Puntos; texto: string }[] = [
    { puntos: '1-0', texto: `Gana ${jugadores.w.nombre}` },
    { puntos: '½-½', texto: 'Tablas' },
    { puntos: '0-1', texto: `Gana ${jugadores.b.nombre}` },
  ];

  return (
    <>
      <h1 className="oculto">
        Partida de {jugadores.w.nombre} y {jugadores.b.nombre}
      </h1>
      <TableroPartida
        partida={partida}
        atendiendo={atendiendo}
        girado={girado}
        dibujando={dibujando}
        alMover={conectado && !ilegal ? (jugada, numero) => dirigir({ tipo: 'mover', jugada, numero }) : undefined}
        alDibujar={
          pausada && !resultado && conectado
            ? (desde, hasta) => void dirigir({ tipo: 'marcar', marcas: alternarDibujo(marcas, desde, hasta) })
            : undefined
        }
      />
      <aside>
        {children}
        {ilegal && (
          <div className="alerta" role="alert">
            <p>
              Jugada ilegal de {culpable.nombre}: de {ilegal.desde} a {ilegal.hasta}.
              {culpable.ilegales > 0 && ` Ya lleva ${culpable.ilegales}.`}
            </p>
            <label>
              <input
                type="number"
                min={0.5}
                max={60}
                step={0.5}
                value={minutosExtra}
                onChange={(e) => setMinutosExtra(e.target.value)}
              />
              minutos para {rival.nombre}
            </label>
            <div className="controles">
              <button onClick={() => resolver('tiempo')}>Sumar tiempo</button>
              <button className="secundario" onClick={() => resolver('perdonar')}>
                Perdonar
              </button>
              {culpable.ilegales + 1 >= ILEGALES_PARA_PERDER && (
                <button className="peligro" onClick={() => resolver('finalizar')}>
                  Finalizar: gana {rival.nombre}
                </button>
              )}
            </div>
          </div>
        )}
        {resultado && (
          <p className="resultado">
            {resultado.puntos} · {resultado.motivo}
          </p>
        )}
        <div className="controles">
          <button className="secundario" onClick={alLobby}>
            ◀ Todas las partidas
          </button>
          <button className="secundario" onClick={() => setGirado((g) => !g)}>
            Girar tablero
          </button>
        </div>
        {aviso && (
          <p className="aviso" role="alert">
            {aviso}
          </p>
        )}
        {!resultado && (
          <>
            <div className="controles">
              <button onClick={() => void dirigir({ tipo: 'pausar', pausada: !pausada })}>
                {pausada ? 'Reanudar' : 'Pausar'}
              </button>
              <button disabled={jugadas.length === 0 || ilegal !== null} onClick={() => void dirigir({ tipo: 'deshacer' })}>
                Deshacer
              </button>
              <button aria-pressed={dibujando} disabled={!pausada} onClick={() => setQuiereDibujar(!dibujando)}>
                {dibujando ? 'Dejar de dibujar' : 'Dibujar'}
              </button>
              {hayDibujos && (
                <button onClick={() => void dirigir({ tipo: 'marcar', marcas: SIN_MARCAS })}>Borrar dibujos</button>
              )}
            </div>
            <p className="nota">
              {dibujando
                ? 'Toca la casilla de inicio y luego la final. Al reanudar se borran los dibujos.'
                : 'Para dibujar, primero pausa la partida.'}
            </p>
            <section>
              <h2>Relojes</h2>
              {(['w', 'b'] as Color[]).map((color) => (
                <div key={color} className="reloj-profe">
                  <span>{jugadores[color].nombre}</span>
                  {[-1, 1].map((minutos) => (
                    <button
                      key={minutos}
                      className="secundario"
                      aria-label={`${minutos > 0 ? 'Sumar' : 'Quitar'} un minuto a ${jugadores[color].nombre}`}
                      onClick={() => void dirigir({ tipo: 'reloj', color, segundos: minutos * 60 })}
                    >
                      {minutos > 0 ? '+1 min' : '−1 min'}
                    </button>
                  ))}
                </div>
              ))}
            </section>
            <section>
              <button className="secundario" aria-expanded={porTerminar} onClick={() => setPorTerminar((v) => !v)}>
                {porTerminar ? 'No terminar' : 'Terminar la partida…'}
              </button>
              {porTerminar && (
                <div className="controles">
                  {finales.map(({ puntos, texto }) => (
                    <button key={puntos} className="peligro" onClick={() => void dirigir({ tipo: 'terminar', puntos })}>
                      {texto}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
        <ListaJugadas juego={juego} ayuda="Aquí aparecerán las jugadas." />
      </aside>
    </>
  );
}
