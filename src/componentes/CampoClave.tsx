import { useId, useState } from 'react';
import { LARGO_MAXIMO_CLAVE } from '../../compartido/protocolo.ts';

interface Props {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  autoComplete?: string;
}

/** Campo de contraseña con botón para verla. */
export function CampoClave({ etiqueta, valor, alCambiar, autoComplete = 'off' }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-clave">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          maxLength={LARGO_MAXIMO_CLAVE}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
        />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={`${visible ? 'Ocultar' : 'Ver'}: ${etiqueta}`}>
          {visible ? 'Ocultar' : 'Ver'}
        </button>
      </div>
    </div>
  );
}
