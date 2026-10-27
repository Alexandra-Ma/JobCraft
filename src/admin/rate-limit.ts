/**
 * Limite d'échecs par clé (une adresse IP) sur une fenêtre glissante, en mémoire :
 * suffisant pour un seul processus, remis à zéro au redémarrage.
 */
export function createRateLimiter({
  max,
  windowMs,
}: {
  max: number;
  windowMs: number;
}) {
  const failures = new Map<string, number[]>();

  const recent = (key: string, now: number) =>
    (failures.get(key) ?? []).filter((at) => now - at < windowMs);

  return {
    isBlocked: (key: string, now: number) => recent(key, now).length >= max,
    recordFailure(key: string, now: number) {
      failures.set(key, [...recent(key, now), now]);
    },
    reset(key: string) {
      failures.delete(key);
    },
  };
}
