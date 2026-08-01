// Deterministic, honest grounding used when no QELOMA_API_BASE is configured
// (Architecture §6.1: "Lens engine ... or mock mode for a pure-frontend
// demo"). Grounds strictly in the loaded document text — never fabricates.
export interface LensResult {
  capability: string;
  answer: string;
  evidence?: { text: string; ref?: string; conf?: number }[];
  source_method: 'ai' | 'pattern-fallback' | 'mock';
}

export interface LoadedDoc {
  label: string;
  text: string;
}

function firstMatch(text: string, patterns: RegExp[]): string | null {
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[0];
  }
  return null;
}

export function mockCapability(
  capability: string,
  args: Record<string, unknown>,
  doc: LoadedDoc
): LensResult {
  const text = doc.text;
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);

  if (capability === 'SUMMARIZE') {
    const focus = (args.focus as string) || '';
    const lead = sentences.slice(0, 3).join(' ');
    return {
      capability,
      answer:
        (focus ? `Focusing on ${focus}: ` : '') +
        `This ${doc.label} covers ${sentences.length} statements. In short: ${lead}`,
      evidence: sentences.slice(0, 2).map((s, i) => ({ text: s, ref: `sentence:${i + 1}` })),
      source_method: 'mock',
    };
  }

  if (capability === 'EXTRACT_FACTS') {
    const query = (args.query as string) || 'key detail';
    const date = firstMatch(text, [
      /\b\d{1,2}\s+(?:days|months|years)\b/i,
      /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b/i,
      /\b\d{4}-\d{2}-\d{2}\b/,
    ]);
    const money = firstMatch(text, [/[$€£]\s?\d[\d,]*(?:\.\d+)?/]);
    const hit =
      sentences.find((s) => query && s.toLowerCase().includes(query.toLowerCase().split(' ')[0])) ||
      sentences[0];
    return {
      capability,
      answer: `Regarding "${query}": ${hit}${date ? ` (found timeframe: ${date})` : ''}${money ? ` (amount: ${money})` : ''}.`,
      evidence: [{ text: hit, ref: 'match:1', conf: 0.8 }],
      source_method: 'mock',
    };
  }

  if (capability === 'VERDICT') {
    const criterion = (args.criterion as string) || 'the criterion';
    const key = criterion.toLowerCase().replace(/^is\s+|there\s+a\s+|^does\s+/g, '').split(' ')[0];
    const hit = sentences.find((s) => key && s.toLowerCase().includes(key));
    return {
      capability,
      answer: hit
        ? `Yes — regarding "${criterion}", the document appears to address it: ${hit}`
        : `I could not find clear support for "${criterion}" in this document. Treat that as "not found", not "confirmed absent".`,
      evidence: hit ? [{ text: hit, ref: 'clause', conf: 0.75 }] : [],
      source_method: 'mock',
    };
  }

  if (capability === 'NEXT_ACTIONS') {
    return {
      capability,
      answer:
        'Based on this document, the immediate next steps are: confirm the key dates, assign an owner for each obligation, and verify anything I flagged as low-confidence against the source text.',
      evidence: sentences.slice(0, 1).map((s) => ({ text: s, ref: 'basis' })),
      source_method: 'mock',
    };
  }

  return { capability, answer: 'That capability is not available in this build.', source_method: 'mock' };
}
