import { useMemo, useState, type ReactNode } from 'react';
import { Chess } from 'chess.js';
import { MINUTOS_CONTRARRELOJ } from '../../compartido/ajustes.ts';
import { enEspanol, reproducir } from '../../compartido/partida.ts';
import { LARGO_MAXIMO_TEMA, leerFen, otrosMates, TEMAS } from '../../compartido/problemas.ts';
import type { Jugada, ModoProblema, Peticion, Problema } from '../../compartido/protocolo.ts';
import type { Pedir } from '../conexion/useSesion.ts';
import { ListaJugadas } from './ListaJugadas.tsx';
import { Tablero } from './Tablero.tsx';

const TABLERO_VACIO = new Chess('8/8/8/8/8/8/8/8 w - - 0 1', { skipValidation: true });

/** Lo que el profesor tiene a medio preparar. */
export interface Borrador {
  /** El problema guardado que se está cambiando. */
  id?: string;
  fen: string;
  tema: string;
  jugadas: Jugada[];
  agregando: boolean;
  modo: ModoProblema;
  minutos: string;
}

export const BORRADOR_VACIO: Borrador = {
  fen: '',
  tema: '',
  jugadas: [],
  agregando: false,
  modo: 'todos',
  minutos: String(MINUTOS_CONTRARRELOJ),
};

interface Props {
  borrador: Borrador;
  setBorrador: (borrador: Borrador) => void;
  problemas: Problema[];
  preparando: boolean;
  conectado: boolean;
  pedir: Pedir;
  herramientas: ReactNode;
  children: ReactNode;
}

export function PrepararProblema(props: Props) {
  const { borrador, setBorrador, problemas, preparando, conectado, pedir, herramientas, children } = props;
  const { fen, tema, jugadas, agregando, modo, minutos, id } = borrador;
  const [girado, setGirado] = useState(false);
  const [aviso, setAviso] = useState('');
  const posicion = useMemo(() => (fen.trim() ? leerFen(fen) : null), [fen]);
  const inicio = posicion && 'fen' in posicion ? posicion.fen : null;
  const juego = useMemo(() => (inicio ? reproducir(jugadas, inicio) : TABLERO_VACIO), [inicio, jugadas]);
  const mates = useMemo(() => (inicio ? otrosMates(inicio, jugadas) : []), [inicio, jugadas]);
  const tocaRival = jugadas.length % 2 === 1;
  const acabada = inicio !== null && juego.isGameOver();

  const cambiar = (cambios: Partial<Borrador>) => {
    setAviso('');
    setBorrador({ ...borrador, ...cambios });
  };
  const limpio = (): Borrador => ({ ...BORRADOR_VACIO, tema, modo, minutos });

  function mover(jugada: Jugada) {
    const nuevas = [...jugadas, jugada];
    // Cada movimiento agregado es la jugada correcta y la respuesta del rival.
    const sigue = !tocaRival && !reproducir(nuevas, inicio!).isGameOver();
    cambiar({ jugadas: nuevas, agregando: sigue });
  }

  async function enviar(peticion: Peticion) {
    const respuesta = await pedir(peticion);
    setAviso(respuesta.ok ? '' : respuesta.error);
    return respuesta;
  }
  const habilitar = (cual: string) =>
    enviar({ tipo: 'habilitarProblema', id: cual, modo, minutos: Number(minutos.replace(',', '.')) });

  async function guardar(yHabilitar: boolean) {
    const respuesta = await enviar({ tipo: 'guardarProblema', id, tema, fen, jugadas });
    if (!respuesta.ok || !respuesta.id) return;
    setBorrador(limpio());
    if (yHabilitar) await habilitar(respuesta.id);
  }

  const listo = inicio !== null && jugadas.length > 0 && conectado;
  return (
    <>
      <h1 className="oculto">Preparar problemas</h1>
      <Tablero
        juego={juego}
        ultima={jugadas.at(-1)}
        girado={girado !== (inicio?.includes(' b ') ?? false)}
        alMover={agregando && inicio ? mover : undefined}
      />
      <aside>
        {herramientas}
        {!preparando && (
          <button disabled={!conectado} onClick={() => void enviar({ tipo: 'prepararProblema', preparando: true })}>
            Avisar a la clase: «Preparando problema»
          </button>
        )}
        <div className="campo">
          <label htmlFor="fen">{id ? 'Posición (FEN) del problema que estás editando' : 'Posición (FEN)'}</label>
          <input
            id="fen"
            className="fen"
            value={fen}
            maxLength={100}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Pega aquí el FEN"
            onChange={(e) => cambiar({ fen: e.target.value, jugadas: [], agregando: false })}
          />
          {posicion && 'error' in posicion && (
            <p className="aviso" role="alert">
              {posicion.error}
            </p>
          )}
        </div>
        <div className="campo">
          <label htmlFor="tema">Tema</label>
          <input
            id="tema"
            list="temas"
            value={tema}
            maxLength={LARGO_MAXIMO_TEMA}
            autoComplete="off"
            placeholder="Elige uno o escribe el tuyo"
            onChange={(e) => cambiar({ tema: e.target.value })}
          />
          <datalist id="temas">
            {[...new Set([...TEMAS, ...problemas.map((p) => p.tema)])].map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        {agregando && (
          <p className="indicacion" role="status">
            {tocaRival ? 'Ahora haz en el tablero la respuesta del rival.' : 'Haz en el tablero la jugada correcta.'}
          </p>
        )}
        <div className="controles">
          {agregando ? (
            <button onClick={() => cambiar({ agregando: false })}>
              {tocaRival ? 'Es la última: sin respuesta' : 'Cancelar'}
            </button>
          ) : (
            <button disabled={!inicio || acabada} onClick={() => cambiar({ agregando: true })}>
              Agregar movimiento
            </button>
          )}
          <button
            className="secundario"
            disabled={jugadas.length === 0}
            onClick={() => cambiar({ jugadas: jugadas.slice(0, -1), agregando: true })}
          >
            Borrar la última
          </button>
          <button className="secundario" onClick={() => setGirado((g) => !g)}>
            Girar tablero
          </button>
        </div>
        <ListaJugadas juego={juego} titulo="Solución" ayuda="Pega la posición y pulsa «Agregar movimiento»." />
        {mates.length > 0 && (
          <p className="aviso">
            Ojo: también da mate {mates.map(enEspanol).join(', ')}. A quien la juegue le saldrá una X.
          </p>
        )}
        <section>
          <fieldset className="modos">
            <legend>Cómo se resuelve</legend>
            <label>
              <input type="radio" name="modo" checked={modo === 'todos'} onChange={() => cambiar({ modo: 'todos' })} />
              Entre todos
            </label>
            <label>
              <input
                type="radio"
                name="modo"
                checked={modo === 'contrarreloj'}
                onChange={() => cambiar({ modo: 'contrarreloj' })}
              />
              Contrarreloj
            </label>
            {modo === 'contrarreloj' && (
              <label>
                <input
                  type="number"
                  min={0.5}
                  max={60}
                  step={0.5}
                  value={minutos}
                  onChange={(e) => cambiar({ minutos: e.target.value })}
                />
                minutos
              </label>
            )}
          </fieldset>
          <p className="aviso" role="alert">
            {aviso}
          </p>
          <div className="controles">
            <button disabled={!listo} onClick={() => void guardar(true)}>
              Habilitar ahora
            </button>
            <button className="secundario" disabled={!listo} onClick={() => void guardar(false)}>
              {id ? 'Guardar cambios' : 'Dejar listo'}
            </button>
            {id && (
              <button className="secundario" onClick={() => setBorrador(limpio())}>
                Cancelar
              </button>
            )}
          </div>
        </section>
        <section>
          <h2>Problemas listos ({problemas.length})</h2>
          {problemas.length === 0 ? (
            <p>Los que dejes listos aparecerán aquí. Se borran cuando la página se apaga tras la clase.</p>
          ) : (
            <ol className="problemas">
              {problemas.map((p, i) => (
                <li key={p.id}>
                  <span>
                    <b>
                      {i + 1}. {p.tema}
                    </b>
                    <small>
                      Juegan {p.fen.includes(' b ') ? 'negras' : 'blancas'} · {Math.ceil(p.jugadas.length / 2)}{' '}
                      {p.jugadas.length > 2 ? 'jugadas' : 'jugada'}
                      {p.usado && ' · ✓ Ya usado'}
                    </small>
                  </span>
                  <button disabled={!conectado} aria-label={`Habilitar el problema ${i + 1}`} onClick={() => void habilitar(p.id)}>
                    Habilitar
                  </button>
                  <button
                    className="secundario"
                    aria-label={`Editar el problema ${i + 1}`}
                    onClick={() =>
                      cambiar({ id: p.id, fen: p.fen, tema: p.tema, jugadas: p.jugadas, agregando: false })
                    }
                  >
                    Editar
                  </button>
                  <button
                    className="secundario"
                    aria-label={`Borrar el problema ${i + 1}`}
                    onClick={() => {
                      if (p.id === id) setBorrador(limpio());
                      void enviar({ tipo: 'borrarProblema', id: p.id });
                    }}
                  >
                    Borrar
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
        {children}
      </aside>
    </>
  );
}
