import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  server: {
    proxy: {
      // Dev-only convenience: same-origin path for the iTunes Search API.
      '/api/itunes': {
        target: 'https://itunes.apple.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/itunes/, ''),
      },
    },
  },
  build: { target: 'es2022', sourcemap: false },
});
