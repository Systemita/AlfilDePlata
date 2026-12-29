import { useState, type ReactNode } from 'react';
import { MINUTOS_PARTIDA, SEGUNDOS_POR_JUGADA } from '../../compartido/ajustes.ts';
import type { Estudiante } from '../../compartido/protocolo.ts';
import type { Pedir } from '../conexion/useSesion.ts';
import { Avatar } from './Avatar.tsx';

type Modo = 'azar' | 'mano' | 'hibrido';

export interface AjustesRonda {
  modo: Modo;
  minutos: string;
  segundos: string;
  /** Por id de estudiante. */
  parejas: [string, string][];
}

export const RONDA_NUEVA: AjustesRonda = {
  modo: 'azar',
  minutos: String(MINUTOS_PARTIDA),
  segundos: String(SEGUNDOS_POR_JUGADA),
  parejas: [],
};

const MODOS: { modo: Modo; nombre: string; explicacion: string }[] = [
  { modo: 'azar', nombre: 'Al azar', explicacion: 'Se sortean todas las parejas.' },
  { modo: 'mano', nombre: 'A mano', explicacion: 'Tú formas las parejas. Quien quede sin pareja va al Lobby.' },
  { modo: 'hibrido', nombre: 'Híbrido', explicacion: 'Tú formas las que quieras y el resto se sortea.' },
];
const numero = (texto: string) => (texto.trim() ? Number(texto.replace(',', '.')) : NaN);

interface Props {
  ajustes: AjustesRonda;
  setAjustes: (ajustes: AjustesRonda) => void;
  estudiantes: Estudiante[];
  conectado: boolean;
  pedir: Pedir;
  /** Solo si hay una ronda terminada a la que volver. */
  alCancelar?: () => void;
  children: ReactNode;
}

/** Emparejar a la clase y poner el reloj antes de empezar. */
export function ArmarPartidas({ ajustes, setAjustes, estudiantes, conectado, pedir, alCancelar, children }: Props) {
  const { modo, minutos, segundos } = ajustes;
  const [elegido, setElegido] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const presentes = new Map(estudiantes.filter((e) => e.conectado).map((e) => [e.id, e]));
  // Una pareja se deshace sola si uno de los dos se va.
  const parejas = modo === 'azar' ? [] : ajustes.parejas.filter((p) => p.every((id) => presentes.has(id)));
  const emparejados = new Set(parejas.flat());
  const libres = [...presentes.values()].filter((e) => !emparejados.has(e.id));
  const sortearResto = modo !== 'mano';
  const partidas = parejas.length + (sortearResto ? Math.floor(libres.length / 2) : 0);
  const alLobby = sortearResto ? libres.length % 2 : libres.length;

  const cambiar = (cambios: Partial<AjustesRonda>) => {
    setAviso('');
    setAjustes({ ...ajustes, ...cambios });
  };

  function elegir(id: string) {
    if (!elegido || !libres.some((e) => e.id === elegido)) return setElegido(id);
    setElegido(null);
    if (elegido !== id) cambiar({ parejas: [...parejas, [elegido, id]] });
  }

  async function empezar() {
    const respuesta = await pedir({
      tipo: 'empezarVersus',
      parejas,
      sortearResto,
      minutos: numero(minutos),
      segundos: numero(segundos),
    });
    if (respuesta.ok) cambiar({ parejas: [] });
    else setAviso(respuesta.error);
  }

  return (
    <section className="panel">
      {children}
      <h1>Partidas VS</h1>
      <div className="reloj-ajustes">
        <label>
          <input type="number" min={0.5} max={180} value={minutos} onChange={(e) => cambiar({ minutos: e.target.value })} />
          minutos por jugador
        </label>
        <label>
          <input type="number" min={0} max={60} value={segundos} onChange={(e) => cambiar({ segundos: e.target.value })} />
          segundos más por jugada
        </label>
      </div>
      <fieldset className="modos">
        <legend>Cómo se emparejan</legend>
        {MODOS.map((m) => (
          <label key={m.modo}>
            <input type="radio" name="emparejar" checked={modo === m.modo} onChange={() => cambiar({ modo: m.modo })} />
            {m.nombre}
          </label>
        ))}
      </fieldset>
      <p className="nota">{MODOS.find((m) => m.modo === modo)?.explicacion} Las blancas siempre se sortean.</p>
      {modo !== 'azar' && parejas.length > 0 && (
        <>
          <h2>Tus parejas ({parejas.length})</h2>
          <ul className="parejas">
            {parejas.map((pareja) => {
              const [a, b] = pareja.map((id) => presentes.get(id)!) as [Estudiante, Estudiante];
              return (
                <li key={a.id}>
                  <Avatar cual={a.avatar} />
                  <span>
                    {a.nombre} – {b.nombre}
                  </span>
                  <Avatar cual={b.avatar} />
                  <button
                    className="secundario"
                    aria-label={`Separar a ${a.nombre} y ${b.nombre}`}
                    onClick={() => cambiar({ parejas: parejas.filter((p) => p !== pareja) })}
                  >
                    Separar
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <h2>{modo === 'azar' ? `En la clase (${libres.length})` : `Sin pareja (${libres.length})`}</h2>
      {modo !== 'azar' && libres.length > 1 && <p className="nota">Toca a dos estudiantes para emparejarlos.</p>}
      {libres.length === 0 ? (
        <p>{estudiantes.length === 0 ? 'Todavía no ha entrado nadie.' : 'Todos tienen pareja.'}</p>
      ) : (
        <ul className="fichas">
          {libres.map((e) => (
            <li key={e.id}>
              <button aria-pressed={elegido === e.id} disabled={modo === 'azar'} onClick={() => elegir(e.id)}>
                <Avatar cual={e.avatar} />
                {e.nombre}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status">
        {partidas === 1 ? 'Será 1 partida' : `Serán ${partidas} partidas`}
        {alLobby > 0 && (alLobby === 1 ? ' y 1 estudiante irá al Lobby' : ` y ${alLobby} estudiantes irán al Lobby`)}.
      </p>
      {aviso && (
        <p className="aviso" role="alert">
          {aviso}
        </p>
      )}
      <div className="controles">
        <button disabled={partidas === 0 || !conectado} onClick={() => void empezar()}>
          Empezar partidas
        </button>
        {alCancelar && (
          <button className="secundario" onClick={alCancelar}>
            Volver a los resultados
          </button>
        )}
      </div>
    </section>
  );
}
