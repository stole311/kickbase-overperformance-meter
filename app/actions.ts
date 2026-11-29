"use server";

import { redirect } from "next/navigation";
import { KickbaseError, kickbaseLogin } from "@/lib/kickbase/client";
import { allowAttempt, resetAttempts } from "@/lib/rate-limit";
import { createSession, deleteSession } from "@/lib/session";

export interface LoginState {
  error?: string;
  email?: string;
}

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password || email.length > 254 || password.length > 256) {
    return { email, error: "Bitte E-Mail und Passwort eingeben." };
  }

  const limitKey = email.toLowerCase();
  if (!allowAttempt(limitKey)) {
    return { email, error: "Zu viele Versuche. Bitte in 10 Minuten erneut probieren." };
  }

  try {
    const { token, expiresAt } = await kickbaseLogin(email, password);
    await createSession(token, expiresAt);
  } catch (error) {
    if (!(error instanceof KickbaseError)) throw error;
    const rejected = error.status === 401 || error.status === 403;
    return { email, error: rejected ? "E-Mail oder Passwort ist falsch." : error.message };
  }

  resetAttempts(limitKey);
  redirect("/");
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
