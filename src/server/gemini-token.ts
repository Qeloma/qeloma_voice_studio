// Mints short-lived Gemini Live tokens so GEMINI_API_KEY never leaves the
// server (Architecture §4.4 / §5.2). Ephemeral auth tokens are an
// @google/genai v1alpha feature — see node_modules/@google/genai's Tokens.create.
import { GoogleGenAI } from '@google/genai';
import { config } from './config.js';
import { createRateLimiter } from './rate-limit.js';

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

// 20 tokens per 5 minutes, per user/IP — one per session start is normal.
export const isTokenRateLimited = createRateLimiter(20, 5 * 60 * 1000);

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
