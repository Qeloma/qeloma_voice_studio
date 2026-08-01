import { useEffect, useRef } from 'react';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'grounding' | 'speaking' | 'error';

// Pure-SVG orb encoding the voice-state model verbatim (UI spec §4): a calm
// analyst, not a novelty character. Motion stays minimal — see index.css for
// the prefers-reduced-motion override that disables every <animate> here.
export default function VoiceOrb({ state, level = 0 }: { state: VoiceState; level?: number }) {
  const ref = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const base = 44;
    const reactive = state === 'listening' || state === 'speaking';
    const r = base + (reactive ? Math.min(level * 120, 26) : 0);
    el.setAttribute('r', String(r));
  }, [level, state]);

  const ring =
    state === 'error'
      ? 'var(--ql-danger)'
      : state === 'grounding'
        ? 'var(--ql-accent)'
        : 'var(--ql-brand)';

  return (
    <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label={`Voice status: ${state}`}>
      <defs>
        <radialGradient id="orb-core" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="var(--ql-accent-hi)" />
          <stop offset="1" stopColor="var(--ql-accent)" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="82" fill="none" stroke={ring} strokeOpacity={state === 'error' ? 0.5 : 0.18} strokeWidth="2">
        {(state === 'grounding' || state === 'error') && (
          <animate attributeName="r" values="78;86;78" dur={state === 'error' ? '0.8s' : '1.4s'} repeatCount={state === 'error' ? '3' : 'indefinite'} />
        )}
      </circle>
      <circle cx="100" cy="100" r="64" fill="none" stroke="var(--ql-border)" strokeWidth="1.5" />
      {/* Inner shimmer: the "model composing" beat between listening and speaking. */}
      {state === 'thinking' && (
        <circle cx="100" cy="100" r="52" fill="none" stroke="var(--ql-accent)" strokeOpacity="0.35" strokeWidth="1.5">
          <animate attributeName="r" values="50;56;50" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="stroke-opacity" values="0.15;0.4;0.15" dur="1.8s" repeatCount="indefinite" />
        </circle>
      )}
      <circle ref={ref} cx="100" cy="100" r="44" fill="url(#orb-core)">
        {state !== 'idle' && (
          <animate attributeName="opacity" values="0.9;1;0.9" dur="2.4s" repeatCount="indefinite" />
        )}
      </circle>
      <circle cx="88" cy="86" r="10" fill="#fff" opacity="0.35" />
    </svg>
  );
}
