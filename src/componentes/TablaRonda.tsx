import type { FilaTabla } from '../../compartido/protocolo.ts';
import { Avatar } from './Avatar.tsx';

const tiempo = (ms: number) => {
  const decimas = Math.round(ms / 100);
  const minutos = Math.floor(decimas / 600);
  const segundos = ((decimas % 600) / 10).toFixed(1).replace('.', ',');
  return minutos ? `${minutos}:${segundos.padStart(4, '0')}` : `${segundos} s`;
};

export function TablaRonda({ filas, porHacer, yo }: { filas: FilaTabla[]; porHacer: number; yo?: string }) {
  return (
    <section>
      <h2>Resultados</h2>
      {filas.length === 0 ? (
        <p>Todavía no juega nadie.</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>N.º</th>
              <th>Estudiante</th>
              <th>Tiempo</th>
              <th>Errores</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={f.nombre} className={f.nombre === yo ? 'yo' : undefined}>
                <td>{f.tiempoMs === null ? '–' : i + 1}</td>
                <td>
                  <div>
                    <Avatar cual={f.avatar} />
                    {f.nombre}
                  </div>
                </td>
                <td>{f.tiempoMs === null ? `${f.aciertos} de ${porHacer}` : tiempo(f.tiempoMs)}</td>
                <td>{f.errores}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
