import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API runs on :3001 and Vite proxies /api to it.
// In production `npm start` serves the built files and the API together.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } },
  build: { target: 'es2020', outDir: 'dist' },
});
