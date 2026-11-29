import { redirect } from "next/navigation";
import { readSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await readSession()) redirect("/");

  return (
    <main className="login">
      <div className="card">
        <h1>Kickbase Overperformance Meter</h1>
        <p className="muted">Melde dich mit deinen Kickbase-Zugangsdaten an.</p>
        <LoginForm />
      </div>
      <p className="muted">
        Inoffizielles Projekt, nicht mit Kickbase verbunden. Dein Passwort wird nur zur Anmeldung an
        Kickbase weitergereicht und nicht gespeichert.
      </p>
    </main>
  );
}
