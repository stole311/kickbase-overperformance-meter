import { redirect } from "next/navigation";
import { loadLeagues, loadMatchday } from "@/lib/dashboard";
import { readSession } from "@/lib/session";
import { ComparisonTable } from "./comparison-table";
import { Header, LoadError, Toolbar } from "./shell";

export default async function MatchdayPage({
  searchParams,
}: {
  searchParams: Promise<{ liga?: string | string[]; tag?: string | string[] }>;
}) {
  const session = await readSession();
  if (!session) redirect("/login");

  const { liga, tag } = await searchParams;
  const requestedDay = typeof tag === "string" && /^\d{1,2}$/.test(tag) ? Number(tag) : null;

  let data;
  try {
    const leagues = await loadLeagues(session.token);
    const league = leagues.find((l) => l.id === liga) ?? leagues[0];
    const matchday = league ? await loadMatchday(session.token, league.id, requestedDay) : null;
    data = { leagues, league, matchday };
  } catch (error) {
    console.error(error);
    return <LoadError error={error} retry="/" />;
  }

  const { leagues, league, matchday } = data;
  const day = matchday?.day ?? null;
  const latestDay = matchday?.latestDay ?? null;
  const isLatest = day === latestDay;

  return (
    <main>
      <Header
        league={league}
        view="matchday"
        subtitle={day === null ? "Kein Spieltag verfügbar" : `Spieltag ${day}`}
      />

      <Toolbar action="/" leagues={leagues} league={league}>
        {latestDay !== null && (
          <label>
            Spieltag
            {/* Leerer Wert heißt "immer der neueste". */}
            <select name="tag" defaultValue={isLatest ? "" : String(day)} key={day}>
              {Array.from({ length: latestDay }, (_, i) => latestDay - i).map((d) => (
                <option key={d} value={d === latestDay ? "" : d}>
                  {d === latestDay ? `${d} (neuester)` : d}
                </option>
              ))}
            </select>
          </label>
        )}
      </Toolbar>

      {!matchday ? (
        <p>Du bist in keiner Liga.</p>
      ) : (
        <>
          {matchday.noPerformanceData && (
            <p className="error">Kickbase hat keine erkennbaren Leistungsdaten geliefert.</p>
          )}
          {day === 1 && <p>Am 1. Spieltag gibt es noch keinen Schnitt zum Vergleichen.</p>}
          <ComparisonTable key={`${league?.id}-${day}`} rows={matchday.rows} />
          <p className="muted">
            Ø-Erwartung: Summe der Punkteschnitte, die die aufgestellten Spieler vor diesem
            Spieltag in der laufenden Saison hatten. Spieler ohne früheren Einsatz zählen mit 0.
            Differenz: Spieltagspunkte minus Ø-Erwartung. Solange Spiele offen sind, ist die
            Differenz nur ein Zwischenstand. Daten werden bis zu{" "}
            {isLatest ? "5 Minuten" : "1 Stunde"} zwischengespeichert.
          </p>
        </>
      )}
    </main>
  );
}
