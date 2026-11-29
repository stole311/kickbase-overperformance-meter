import type { ReactNode } from "react";
import type { League } from "@/lib/kickbase/parse";
import { KickbaseError } from "@/lib/kickbase/client";
import { logout } from "./actions";

/** Gemeinsamer Rahmen von Spieltags- und Saisonansicht. */

export function Header({
  league,
  subtitle,
  view,
}: {
  league: League | undefined;
  subtitle: string;
  view: "matchday" | "season";
}) {
  const query = league ? `?liga=${league.id}` : "";
  return (
    <>
      <header>
        <div>
          <h1>{league?.name ?? "Kickbase Overperformance Meter"}</h1>
          <div className="muted">{subtitle}</div>
        </div>
        <LogoutButton />
      </header>
      <nav className="tabs">
        <a href={`/${query}`} aria-current={view === "matchday" ? "page" : undefined}>
          Spieltag
        </a>
        <a href={`/saison${query}`} aria-current={view === "season" ? "page" : undefined}>
          Saisonwertung
        </a>
      </nav>
    </>
  );
}

export function Toolbar({
  action,
  leagues,
  league,
  children,
}: {
  action: string;
  leagues: League[];
  league: League | undefined;
  children?: ReactNode;
}) {
  return (
    // "key" setzt die Auswahlfelder zurück, wenn sich die Seite ändert.
    <form className="toolbar" action={action} key={league?.id}>
      {leagues.length > 1 ? (
        <label>
          Liga
          <select name="liga" defaultValue={league?.id}>
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="liga" value={league?.id ?? ""} />
      )}
      {children}
      <button type="submit">Anzeigen</button>
    </form>
  );
}

export function LoadError({ error, retry }: { error: unknown; retry: string }) {
  const expired = error instanceof KickbaseError && error.status === 401;
  return (
    <main>
      <div className="card">
        <h1>Daten konnten nicht geladen werden</h1>
        <p className="error">
          {expired
            ? "Deine Anmeldung ist abgelaufen. Bitte melde dich neu an."
            : error instanceof Error
              ? error.message
              : "Unbekannter Fehler."}
        </p>
        <div className="toolbar">
          <a className="button" href={retry}>
            Erneut versuchen
          </a>
          <LogoutButton />
        </div>
      </div>
    </main>
  );
}

function LogoutButton() {
  return (
    <form action={logout}>
      <button type="submit" className="secondary">
        Abmelden
      </button>
    </form>
  );
}
