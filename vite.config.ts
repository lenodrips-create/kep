import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const apiPort = Number(process.env.KEP_PORT || 4000);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@shared': path.resolve(import.meta.dirname, 'shared') } },
  server: {
    port: 5173,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
      '/preview': `http://127.0.0.1:${apiPort}`,
      '/mcp': `http://127.0.0.1:${apiPort}`,
    },
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 2500 },
});
