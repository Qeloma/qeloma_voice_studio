// Best-effort per-key rate limiter shared by the token broker and the Lens
// proxy (Architecture §5.2 "Per-user quotas on token minting and capability
// calls"). Serverless instances are short-lived and stateless across cold
// starts, so this is a soft cap, not a hard guarantee — acceptable for a v1
// zero-cost deployment (Architecture §6.3).
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return function isRateLimited(key: string): boolean {
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    return recent.length > max;
  };
}
