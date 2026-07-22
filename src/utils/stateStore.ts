/**
 * In-memory store for OAuth state values (CSRF protection).
 * Sufficient for local v1 verification — replace with Redis/session in GrowthOAS.
 */
const pendingStates = new Map<string, { shop: string; createdAt: number }>();

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function saveState(state: string, shop: string): void {
  pendingStates.set(state, { shop, createdAt: Date.now() });
}

export function consumeState(state: string): { shop: string } | null {
  const entry = pendingStates.get(state);
  if (!entry) {
    return null;
  }

  pendingStates.delete(state);

  if (Date.now() - entry.createdAt > STATE_TTL_MS) {
    return null;
  }

  return { shop: entry.shop };
}

export function clearExpiredStates(): void {
  const now = Date.now();
  for (const [key, value] of pendingStates.entries()) {
    if (now - value.createdAt > STATE_TTL_MS) {
      pendingStates.delete(key);
    }
  }
}
