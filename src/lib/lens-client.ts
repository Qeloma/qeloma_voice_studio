// Client for our own backend's Lens proxy (Architecture §3.2 "Ground").
// The Lens engine's key and base URL live server-side only — see
// src/server/voice-capability.ts. This file never talks to the Lens engine
// directly and holds no secrets.
import { CapabilityId } from './lens-capabilities';
import { getAccessToken } from './supabase';

export interface LensResult {
  capability: CapabilityId;
  answer: string; // spoken back by the voice model
  evidence?: { text: string; ref?: string; conf?: number }[]; // shown in the source panel
  source_method: 'ai' | 'pattern-fallback' | 'mock';
}

// The document the user has loaded: raw text + a label, plus the Supabase
// documents.id when it was picked from the library (Architecture §5.3) —
// ad-hoc drops/paste have no id and just aren't linked to a saved row.
export interface LoadedDoc {
  id?: string;
  label: string;
  text: string;
}

// Calls a Lens capability against the loaded document via the backend proxy.
export async function runCapability(
  capability: CapabilityId,
  args: Record<string, unknown>,
  doc: LoadedDoc | null
): Promise<LensResult> {
  if (!doc) {
    return {
      capability,
      answer:
        "There's no document loaded yet. Ask the user to drop a document in first, then I can analyze it.",
      source_method: 'mock',
    };
  }

  const accessToken = await getAccessToken();
  const res = await fetch('/v1/voice/capability', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ capability, args, document: doc }),
  });
  if (!res.ok) throw new Error(`capability request failed (${res.status})`);
  return (await res.json()) as LensResult;
}
