import { useState } from 'react';
import { Entrada } from './componentes/Entrada';
import { Clase } from './componentes/Clase';

export function App() {
  const [nombre, setNombre] = useState<string | null>(null);

  return nombre === null ? (
    <Entrada alEntrar={setNombre} />
  ) : (
    <Clase nombre={nombre} alSalir={() => setNombre(null)} />
  );
}
