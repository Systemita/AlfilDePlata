import { useState, type FormEvent, type ReactNode } from 'react';
import type { Peticion } from '../../compartido/protocolo.ts';
import type { Pedir } from '../conexion/useSesion.ts';

interface Props {
  className?: string;
  boton: string;
  /** Prepara la petición o devuelve un texto si falta algo. */
  preparar: () => Peticion | string;
  pedir: Pedir;
  alLograr?: () => void;
  avisoInicial?: string;
  children: ReactNode;
}

/** Formulario que envía una petición al servidor y muestra el error si la rechaza. */
export function Formulario({ className, boton, preparar, pedir, alLograr, avisoInicial = '', children }: Props) {
  const [aviso, setAviso] = useState(avisoInicial);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    const peticion = preparar();
    if (typeof peticion === 'string') {
      setAviso(peticion);
      return;
    }
    setEnviando(true);
    const respuesta = await pedir(peticion);
    setEnviando(false);
    setAviso(respuesta.ok ? '' : respuesta.error);
    if (respuesta.ok) alLograr?.();
  }

  return (
    <form className={className} onSubmit={enviar} onChange={() => setAviso('')} noValidate>
      {children}
      <p className="aviso" role="alert">
        {aviso}
      </p>
      <button className="principal" aria-busy={enviando}>
        {enviando ? 'Un momento…' : boton}
      </button>
    </form>
  );
}
