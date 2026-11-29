/**
 * Einfache Bremse gegen Passwort-Raten, im Arbeitsspeicher eines Prozesses.
 * Bei mehreren Instanzen (z. B. Serverless) braucht es einen gemeinsamen Speicher.
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const attempts = new Map<string, number[]>();

export function allowAttempt(key: string, now = Date.now()): boolean {
  for (const [k, times] of attempts) {
    if (times.every((t) => now - t >= WINDOW_MS)) attempts.delete(k);
  }
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) return false;
  attempts.set(key, [...recent, now]);
  return true;
}

export function resetAttempts(key: string): void {
  attempts.delete(key);
}
