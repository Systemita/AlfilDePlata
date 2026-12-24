import { useState, type FormEvent } from 'react';
import escudo from '../assets/escudo.webp';

const LARGO_MAXIMO_NOMBRE = 20;

export function Entrada({ alEntrar }: { alEntrar: (nombre: string) => void }) {
  const [nombre, setNombre] = useState('');
  const [aviso, setAviso] = useState('');

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) {
      setAviso('Escribe tu nombre para que te reconozcan en la clase.');
      return;
    }
    alEntrar(limpio);
  }

  return (
    <main className="entrada">
      <div className="entrada-escudo">
        <img src={escudo} width={720} height={812} alt="Escudo del club Alfil de Plata, 2025, Soná" />
      </div>
      <form className="entrada-formulario" onSubmit={enviar} noValidate>
        <h1>Entra a la clase</h1>
        <label htmlFor="nombre">Tu nombre</label>
        <input
          id="nombre"
          value={nombre}
          onChange={(e) => {
            setNombre(e.target.value);
            setAviso('');
          }}
          maxLength={LARGO_MAXIMO_NOMBRE}
          autoComplete="nickname"
          aria-invalid={aviso !== ''}
          aria-describedby="aviso-nombre"
        />
        <p id="aviso-nombre" className="aviso" role="alert">
          {aviso}
        </p>
        <label htmlFor="clave">Contraseña de la clase</label>
        {/* Punto 2 del plan: la contraseña la comprobará el servidor. */}
        <input id="clave" type="password" autoComplete="off" aria-describedby="nota-clave" />
        <p id="nota-clave" className="nota">
          Vista previa: la contraseña todavía no se comprueba. Déjala vacía.
        </p>
        <button className="principal">Entrar</button>
      </form>
    </main>
  );
}
