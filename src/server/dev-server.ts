// Local-dev-only entrypoint: runs the broker on its own port; vite.config.ts
// proxies /v1 and /health to it so `npm run dev` feels like one app. On
// Vercel, api/index.ts serves the same createApp() as a serverless function
// instead — this file is never deployed.
import 'dotenv/config';
import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`[Qeloma Voice Studio broker] http://localhost:${config.port}`);
});
