import { redirect } from "next/navigation";
import { FIRST_RATED_DAY } from "@/lib/compare";
import { loadLeagues, loadSeason, type SeasonData } from "@/lib/dashboard";
import { readSession } from "@/lib/session";
import { dayParam } from "../format";
import { Header, LoadError, Toolbar } from "../shell";
import { SeasonTable } from "./season-table";

export default async function SeasonPage({
  searchParams,
}: {
  searchParams: Promise<{
    liga?: string | string[];
    von?: string | string[];
    bis?: string | string[];
  }>;
}) {
  const session = await readSession();
  if (!session) redirect("/login");

  const { liga, von, bis } = await searchParams;

  let data;
  try {
    const leagues = await loadLeagues(session.token);
    const league = leagues.find((l) => l.id === liga) ?? leagues[0];
    const season = league
      ? await loadSeason(session.token, league.id, dayParam(von), dayParam(bis))
      : null;
    data = { leagues, league, season };
  } catch (error) {
    console.error(error);
    return <LoadError error={error} retry="/saison" />;
  }

  const { leagues, league, season } = data;

  return (
    <main>
      <Header league={league} view="season" subtitle={season ? describe(season) : "Saisonwertung"} />
      <Toolbar action="/saison" leagues={leagues} league={league}>
        {season?.range && (
          <>
            <DaySelect
              label="Von Spieltag"
              name="von"
              selected={season.range.from}
              openDay={FIRST_RATED_DAY}
              latestDay={season.latestDay}
            />
            <DaySelect
              label="Bis Spieltag"
              name="bis"
              selected={season.range.to}
              openDay={season.latestDay}
              latestDay={season.latestDay}
            />
          </>
        )}
      </Toolbar>

      {!season ? (
        <p>Du bist in keiner Liga.</p>
      ) : (
        <>
          {season.noPerformanceData && (
            <p className="error">Kickbase hat keine erkennbaren Leistungsdaten geliefert.</p>
          )}
          {season.failedDays.length > 0 && (
            <p className="error">
              Nicht geladen und deshalb nicht gewertet: Spieltag {season.failedDays.join(", ")}.
            </p>
          )}
          <SeasonTable key={league?.id} rows={season.rows} />
          <p className="muted">
            Summe aller gewerteten Spieltage im gewählten Zeitraum. Ø-Erwartung je Spieltag:
            Punkteschnitte, die die damals aufgestellten Spieler vor diesem Spieltag hatten, auch
            aus Spieltagen vor dem Zeitraum. Positive Differenz heißt
            überperformt, negative unterperformt. Der 1. Spieltag zählt nicht, weil es davor keinen
            Schnitt gibt. Die ersten Spieltage sind wegen weniger Einsätze wenig aussagekräftig.
            Ein laufender Spieltag zählt mit seinem Zwischenstand: Die Ø-Erwartung enthält schon
            alle aufgestellten Spieler, die Punkte offener Spiele fehlen noch. Wurden unterschiedlich viele Spieltage gewertet, vergleiche &bdquo;je Spieltag&ldquo;.
          </p>
        </>
      )}
    </main>
  );
}

/** "openDay" bekommt den leeren Wert: ohne Auswahl wandert "bis" mit der Saison mit. */
function DaySelect({
  label,
  name,
  selected,
  openDay,
  latestDay,
}: {
  label: string;
  name: string;
  selected: number;
  openDay: number;
  latestDay: number;
}) {
  const days = Array.from(
    { length: latestDay - FIRST_RATED_DAY + 1 },
    (_, i) => FIRST_RATED_DAY + i,
  );
  return (
    <label>
      {label}
      <select name={name} defaultValue={selected === openDay ? "" : String(selected)} key={selected}>
        {days.map((day) => (
          <option key={day} value={day === openDay ? "" : day}>
            {day === latestDay ? `${day} (neuester)` : day}
          </option>
        ))}
      </select>
    </label>
  );
}

function describe({ ratedDays, runningDay }: SeasonData): string {
  const range = ratedDays.length
    ? ratedDays.length === 1
      ? `Spieltag ${ratedDays[0]} gewertet`
      : `${ratedDays.length} Spieltage gewertet (${Math.min(...ratedDays)} bis ${Math.max(...ratedDays)})`
    : "Noch kein Spieltag gewertet";
  return runningDay === null
    ? range
    : `${range} · Spieltag ${runningDay} läuft noch (Zwischenstand)`;
}
