// The thin Qeloma Voice Studio backend: token broker + Lens proxy (Architecture
// §3, §5). Shared between local dev (src/server/dev-server.ts) and the
// Vercel serverless entrypoint (api/index.ts).
import express, { Express } from 'express';
import { v1Router } from './v1.router.js';
import { config } from './config.js';

export function createApp(): Express {
  const app = express();

  app.use(express.json({ limit: '2mb' }));

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'Qeloma Voice Studio broker',
      hasGeminiKey: Boolean(config.geminiApiKey),
      lensMode: config.lensMode,
      supabaseConfigured: config.supabaseConfigured,
    });
  });

  app.use('/v1', v1Router);

  return app;
}
