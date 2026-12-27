import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5199, strictPort: true },
  build: { target: 'esnext', chunkSizeWarningLimit: 2500, rollupOptions: { input: ['index.html', 'credits.html'] } },
});
