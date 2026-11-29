import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Die Session liegt vollständig in einem verschlüsselten httpOnly-Cookie
 * (AES-256-GCM). Gespeichert wird nur das Kickbase-Token, nie das Passwort.
 */

const COOKIE = "kb_session";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface Session {
  token: string;
  /** Ablaufzeitpunkt in Millisekunden seit 1970. */
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & { kbDevSecret?: string };

function key(): Buffer {
  let secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET fehlt oder ist kürzer als 32 Zeichen.");
    }
    // Nur Entwicklung: Zufallsschlüssel, Sessions enden mit dem Neustart.
    secret = globalStore.kbDevSecret ??= randomBytes(32).toString("base64");
  }
  return createHash("sha256").update(secret).digest();
}

function encrypt(session: Session): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

function decrypt(value: string): Session | null {
  const secretKey = key();
  try {
    const raw = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", secretKey, raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
    const session = JSON.parse(text.toString("utf8")) as Session;
    return session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export async function createSession(token: string, tokenExpiresAt?: number): Promise<void> {
  const maxExpiry = Date.now() + MAX_AGE_SECONDS * 1000;
  const expiresAt = tokenExpiresAt ? Math.min(tokenExpiresAt, maxExpiry) : maxExpiry;
  (await cookies()).set(COOKIE, encrypt({ token, expiresAt }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function readSession(): Promise<Session | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return value ? decrypt(value) : null;
}

export async function deleteSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
