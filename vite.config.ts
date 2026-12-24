import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// El modo "vista" junta todo en un solo HTML para compartir una vista previa.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'vista' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'vista' ? 'dist-vista' : 'dist' },
}));
