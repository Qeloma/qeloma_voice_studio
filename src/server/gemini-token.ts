// Mints short-lived Gemini Live tokens so GEMINI_API_KEY never leaves the
// server (Architecture §4.4 / §5.2). Ephemeral auth tokens are an
// @google/genai v1alpha feature — see node_modules/@google/genai's Tokens.create.
import { GoogleGenAI } from '@google/genai';
import { config } from './config.js';

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

// Best-effort per-user token-minting limiter. Serverless instances are
// short-lived and stateless across cold starts, so this is a soft cap, not a
// hard guarantee — acceptable for a v1 zero-cost deployment (Architecture §6.3).
const RATE_LIMIT = 20; // tokens per window, per key
const RATE_WINDOW_MS = 5 * 60 * 1000;
const hits = new Map<string, number[]>();

export function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > RATE_LIMIT;
}

export async function mintLiveToken() {
  const now = Date.now();
  const token = await getClient().authTokens.create({
    config: {
      uses: 1,
      newSessionExpireTime: new Date(now + 60_000).toISOString(),
      expireTime: new Date(now + 30 * 60_000).toISOString(),
    },
  });
  return { token: token.name!, apiVersion: 'v1alpha' as const };
}
