import "server-only";
import { createHash } from "node:crypto";

/** Einziger Ort, der mit der (inoffiziellen) Kickbase-API spricht. */

const BASE_URL = "https://api.kickbase.com";
const TIMEOUT_MS = 10_000;
const MAX_PARALLEL = 6;
const MAX_CACHE_ENTRIES = 5_000;

export class KickbaseError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let active = 0;
const waiting: Array<() => void> = [];

/** Begrenzt gleichzeitige Requests, damit Kickbase nicht überrannt wird. */
async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  else active++;
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

async function request(path: string, init: RequestInit): Promise<unknown> {
  return withSlot(async () => {
    const send = async () => {
      try {
        return await fetch(BASE_URL + path, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        throw new KickbaseError(0, "Kickbase ist nicht erreichbar.");
      }
    };

    let response = await send();
    // Bei "Too Many Requests" einmal kurz warten, nie beim Login.
    if (response.status === 429 && init.method !== "POST") {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      response = await send();
    }
    if (!response.ok) {
      throw new KickbaseError(response.status, `Kickbase antwortet mit Status ${response.status}.`);
    }
    try {
      return await response.json();
    } catch {
      throw new KickbaseError(response.status, "Kickbase hat keine gültigen Daten geliefert.");
    }
  });
}

export async function kickbaseLogin(email: string, password: string) {
  const body = (await request("/v4/user/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ em: email, pass: password, loy: false, rep: {} }),
  })) as { tkn?: unknown; token?: unknown; tknex?: unknown };

  const token = body.tkn ?? body.token;
  if (typeof token !== "string" || !token) {
    throw new KickbaseError(200, "Die Login-Antwort enthält kein Token.");
  }
  const expiry = typeof body.tknex === "string" ? Date.parse(body.tknex) : NaN;
  return { token, expiresAt: Number.isNaN(expiry) ? undefined : expiry };
}

const cache = new Map<string, { until: number; value: Promise<unknown> }>();

/**
 * GET mit Zwischenspeicher, getrennt je Token. Gespeichert wird das Ergebnis von
 * "parse", damit nicht die vollen Antworten im Arbeitsspeicher liegen. Je Pfad
 * muss deshalb immer dieselbe Funktion verwendet werden.
 */
export function kickbaseGet<T>(
  token: string,
  path: string,
  ttlSeconds: number,
  parse: (body: unknown) => T,
): Promise<T> {
  const owner = createHash("sha256").update(token).digest("base64url");
  const cacheKey = `${owner} ${path}`;
  const now = Date.now();
  const hit = cache.get(cacheKey);
  if (hit && hit.until > now) return hit.value as Promise<T>;

  const value = request(path, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  }).then(parse);
  cache.set(cacheKey, { until: now + ttlSeconds * 1000, value });
  value.catch(() => cache.delete(cacheKey));

  if (cache.size > MAX_CACHE_ENTRIES) {
    for (const [k, entry] of cache) if (entry.until <= now) cache.delete(k);
    while (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
  }
  return value;
}
