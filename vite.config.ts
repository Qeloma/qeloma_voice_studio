import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// No `define` block here on purpose: GEMINI_API_KEY and the Lens engine key
// must never be inlined into the client bundle. The only Gemini key Vite is
// allowed to expose is VITE_DEV_GEMINI_API_KEY (see .env.local.example) —
// Vite's own VITE_* convention makes that opt-in explicit, for local dev only.
// In every other case the browser talks to same-origin /v1/* (src/server),
// which holds the real keys server-side.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/v1': 'http://localhost:8787',
      '/health': 'http://localhost:8787',
    },
  },
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
});
