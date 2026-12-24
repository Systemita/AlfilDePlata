import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/philosopher/latin-700.css';
import '@fontsource/montserrat/latin-500.css';
import '@fontsource/montserrat/latin-700.css';
import './estilos.css';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
