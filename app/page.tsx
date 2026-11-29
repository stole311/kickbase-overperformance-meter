import { redirect } from "next/navigation";
import { loadComparison, loadLeagues } from "@/lib/dashboard";
import { KickbaseError } from "@/lib/kickbase/client";
import { readSession } from "@/lib/session";
import { logout } from "./actions";
import { ComparisonTable } from "./comparison-table";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ liga?: string | string[] }>;
}) {
  const session = await readSession();
  if (!session) redirect("/login");

  const { liga } = await searchParams;

  let data;
  try {
    const leagues = await loadLeagues(session.token);
    const league = leagues.find((l) => l.id === liga) ?? leagues[0];
    const comparison = league ? await loadComparison(session.token, league.id) : null;
    data = { leagues, league, comparison };
  } catch (error) {
    console.error(error);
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
            <a className="button" href="/">
              Erneut versuchen
            </a>
            <LogoutButton />
          </div>
        </div>
      </main>
    );
  }

  const { leagues, league, comparison } = data;

  return (
    <main>
      <header>
        <div>
          <h1>{league?.name ?? "Kickbase Overperformance Meter"}</h1>
          <div className="muted">
            {comparison?.day != null
              ? `Spieltag ${comparison.day}`
              : "Kein Spieltag verfügbar"}
          </div>
        </div>
        <LogoutButton />
      </header>

      <form className="toolbar" action="/">
        {leagues.length > 1 && (
          <label>
            Liga
            <select name="liga" defaultValue={league?.id} key={league?.id}>
              {leagues.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {leagues.length === 1 && <input type="hidden" name="liga" value={league?.id} />}
        <button type="submit">{leagues.length > 1 ? "Anzeigen" : "Aktualisieren"}</button>
      </form>

      {!comparison ? (
        <p>Du bist in keiner Liga.</p>
      ) : (
        <>
          <ComparisonTable rows={comparison.rows} />
          <p className="muted">
            Ø-Erwartung: Summe der aktuellen Punkteschnitte aller aufgestellten Spieler. Differenz:
            Spieltagspunkte minus Ø-Erwartung. Solange Spiele offen sind, ist die Differenz nur ein
            Zwischenstand. Daten werden bis zu 5 Minuten zwischengespeichert.
          </p>
        </>
      )}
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
