import { Router } from 'express';
import { config } from './config.js';
import { verifyRequestUser } from './supabase-admin.js';
import { mintLiveToken, isTokenRateLimited } from './gemini-token.js';
import { runCapability } from './voice-capability.js';
import { createRateLimiter } from './rate-limit.js';

export const v1Router = Router();

// Capability calls happen many times per conversation (once per tool call),
// so this allows a lot more headroom than token minting.
const isCapabilityRateLimited = createRateLimiter(120, 5 * 60 * 1000);

// Auth is required whenever Supabase is configured (production); in
// local/demo mode with no Supabase project it degrades to "anyone can use
// this dev server" — matching the suite's "never require infra you haven't
// configured" convention (see qelomalens DEPLOYMENT.md).
v1Router.post('/session/token', async (req, res) => {
  const user = await verifyRequestUser(req);
  if (config.supabaseConfigured && !user) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  if (isTokenRateLimited(user?.id || req.ip || 'anon')) {
    res.status(429).json({ error: 'Too many session requests. Try again shortly.' });
    return;
  }
  if (!config.geminiApiKey) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }
  try {
    const token = await mintLiveToken();
    res.json(token);
  } catch (e) {
    res.status(502).json({ error: 'Could not mint a Live API token.' });
  }
});

v1Router.post('/voice/capability', async (req, res) => {
  const user = await verifyRequestUser(req);
  if (config.supabaseConfigured && !user) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  if (isCapabilityRateLimited(user?.id || req.ip || 'anon')) {
    res.status(429).json({ error: 'Too many requests. Try again shortly.' });
    return;
  }
  const { capability, args, document } = req.body || {};
  if (typeof capability !== 'string') {
    res.status(400).json({ error: 'capability is required.' });
    return;
  }
  const result = await runCapability(capability, args || {}, document || null);
  res.json(result);
});
