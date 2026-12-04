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
  build: {
    target: 'es2022',
    sourcemap: false,
    // The landing page's kit lives in public/assets; keep Vite's hashed bundles out of that folder.
    assetsDir: 'build',
    // index.html (the landing page) and privacy.html are static pages on the kit in public/assets; scripts/landing/build-page.mjs
    // writes them into dist after this build, so Vite never rewrites the kit's links.
    rollupOptions: { input: { app: 'app.html' } },
  },
});
