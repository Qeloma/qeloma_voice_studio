// Proxies a capability call to the QelomaLens engine (adding the Lens key
// server-side, per Architecture §5.2) or, with no engine configured, runs the
// deterministic mock. Never hard-fails: an engine error degrades to an
// honest 'pattern-fallback' result rather than a broken voice turn.
import { config } from './config.js';
import { mockCapability, LensResult, LoadedDoc } from './mock-capability.js';

export async function runCapability(
  capability: string,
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

  if (config.lensMode === 'mock') {
    return mockCapability(capability, args, doc);
  }

  try {
    const res = await fetch(`${config.lensBase}/v1/voice/capability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': config.lensKey },
      body: JSON.stringify({ capability, args, document: doc }),
    });
    if (!res.ok) throw new Error(`Lens engine error ${res.status}`);
    return (await res.json()) as LensResult;
  } catch {
    return {
      capability,
      answer: 'The Lens engine is unavailable right now, so I cannot ground an answer in the document. Please try again shortly.',
      source_method: 'pattern-fallback',
    };
  }
}
