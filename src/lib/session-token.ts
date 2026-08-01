// Fetches a short-lived Gemini Live token from our own backend (Architecture
// §3.2 "Get session token"). The raw GEMINI_API_KEY never reaches this file.
import { getAccessToken } from './supabase';

export interface BrokeredToken {
  token: string;
  apiVersion: string;
}

export async function fetchLiveToken(): Promise<BrokeredToken> {
  const accessToken = await getAccessToken();
  const res = await fetch('/v1/session/token', {
    method: 'POST',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Session token request failed (${res.status})`);
  }
  return res.json();
}
