import { createApp } from '../src/server/app.js';

// Vercel's Node runtime accepts an Express app as the default export
// directly. vercel.json rewrites /health and /v1/:path* here; every other
// path is served as the static Vite build (see outputDirectory).
export default createApp();
