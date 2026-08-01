import { useEffect, useRef } from 'react';

// A calm audio-reactive orb in Qeloma slate/terracotta. Pulses with volume;
// glows when the assistant is "grounding" (a tool call is running).
export default function VoiceOrb({
  volume,
  active,
  grounding,
}: {
  volume: number; // 0..1-ish
  active: boolean;
  grounding: boolean;
}) {
  const ref = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const base = 44;
    const r = base + Math.min(volume * 120, 26) * (active ? 1 : 0.15);
    el.setAttribute('r', String(r));
  }, [volume, active]);

  const ring = grounding ? 'var(--ql-accent)' : 'var(--ql-brand)';

  return (
    <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="Voice status">
      <defs>
        <radialGradient id="orb-core" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="var(--ql-accent-hi)" />
          <stop offset="1" stopColor="var(--ql-accent)" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="82" fill="none" stroke={ring} strokeOpacity="0.18" strokeWidth="2">
        {grounding && (
          <animate attributeName="r" values="78;86;78" dur="1.4s" repeatCount="indefinite" />
        )}
      </circle>
      <circle cx="100" cy="100" r="64" fill="none" stroke="var(--ql-border)" strokeWidth="1.5" />
      <circle ref={ref} cx="100" cy="100" r="44" fill="url(#orb-core)">
        {active && (
          <animate attributeName="opacity" values="0.9;1;0.9" dur="2.4s" repeatCount="indefinite" />
        )}
      </circle>
      <circle cx="88" cy="86" r="10" fill="#fff" opacity="0.35" />
    </svg>
  );
}
