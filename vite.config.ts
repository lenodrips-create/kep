import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const apiPort = Number(process.env.KEP_PORT || 4000);

// `vite build --mode pages` produces the browser-only build for GitHub Pages:
// relative asset paths, hash routing and IndexedDB storage instead of the server.
export default defineConfig(({ mode }) => {
  const pages = mode === 'pages';
  return {
    base: pages ? './' : '/',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@shared': path.resolve(import.meta.dirname, 'shared') } },
    define: { 'import.meta.env.VITE_KEP_STATIC': JSON.stringify(pages ? '1' : '') },
    server: {
      port: 5173,
      proxy: {
        '/api': `http://127.0.0.1:${apiPort}`,
        '/preview': `http://127.0.0.1:${apiPort}`,
        '/mcp': `http://127.0.0.1:${apiPort}`,
      },
    },
    build: { outDir: pages ? 'dist-pages' : 'dist', chunkSizeWarningLimit: 2500 },
  };
});
