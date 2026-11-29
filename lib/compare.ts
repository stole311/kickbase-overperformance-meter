import type { Match, RankedManager, Season } from "./kickbase/parse.ts";

export const LINEUP_SIZE = 11;
/** Vor dem 1. Spieltag gibt es noch keinen Schnitt. */
export const FIRST_RATED_DAY = 2;
/** So lange nach dem Anstoß gilt ein Spiel noch als laufend. */
const MATCH_DURATION_MS = 3 * 60 * 60 * 1000;

/** Spielerdaten: id -> Leistungen aller Saisons. Fehlt eine id, schlug das Laden fehl. */
export type Histories = ReadonlyMap<string, Season[]>;

export interface PlayerRow {
  id: string;
  name: string;
  /** Punkteschnitt vor dem Spieltag, null ohne früheren Einsatz. */
  average: number | null;
  points: number | null;
  open: boolean;
}

export interface ManagerRow {
  id: string;
  name: string;
  /** Summe der Schnitte, die die aufgestellten Spieler vor dem Spieltag hatten. */
  expected: number | null;
  matchdayPoints: number | null;
  difference: number | null;
  /** Aufgestellte Spieler, deren Spiel noch nicht angepfiffen ist. */
  openPlayers: number;
  /** Aufgestellte Spieler ohne früheren Einsatz. Sie zählen mit 0. */
  withoutAverage: number;
  /** true, wenn Spielerdaten nicht geladen werden konnten. */
  incomplete: boolean;
  players: PlayerRow[];
}

/**
 * Die laufende Saison ist die neueste, die bei irgendeinem Spieler vorkommt. So
 * rutscht bei einem Neuzugang ohne Einsatz nicht die alte Saison in die Rechnung.
 */
export function currentSeason(histories: Histories): string | null {
  let latest: string | null = null;
  for (const seasons of histories.values()) {
    for (const season of seasons) {
      if (latest === null || season.title > latest) latest = season.title;
    }
  }
  return latest;
}

function matchesOf(seasons: Season[], title: string | null): Match[] {
  return seasons.findLast((season) => season.title === title)?.matches ?? [];
}

/** Schnitt aller Einsätze mit Punkten vor dem angegebenen Spieltag. */
export function averageBefore(matches: Match[], day: number): number | null {
  const points = matches.flatMap((m) => (m.day < day && m.points !== null ? [m.points] : []));
  return points.length ? points.reduce((sum, p) => sum + p, 0) / points.length : null;
}

/** Bekannte Anstoßzeiten des Spieltags in der laufenden Saison. */
function kickoffs(day: number, histories: Histories): number[] {
  const season = currentSeason(histories);
  return [...histories.values()].flatMap((seasons) =>
    matchesOf(seasons, season).flatMap((m) =>
      m.day === day && m.kickoff ? [Date.parse(m.kickoff)] : [],
    ),
  );
}

/** true, wenn alle bekannten Spiele des Spieltags noch nicht angepfiffen sind. */
export function isDayUpcoming(day: number, histories: Histories, now: number): boolean {
  const times = kickoffs(day, histories);
  return times.length > 0 && times.every((time) => time > now);
}

/** false, solange eines der bekannten Spiele des Spieltags aussteht oder läuft. */
export function isDayFinished(day: number, histories: Histories, now: number): boolean {
  return !kickoffs(day, histories).some((time) => time + MATCH_DURATION_MS > now);
}

export function compareManager(
  manager: RankedManager,
  day: number,
  histories: Histories,
  now: number,
  names: ReadonlyMap<string, string> = new Map(),
): ManagerRow {
  const season = currentSeason(histories);
  let incomplete = false;

  const players = [...new Set(manager.lineupIds)].map((id): PlayerRow => {
    const seasons = histories.get(id);
    if (!seasons) incomplete = true;
    const matches = matchesOf(seasons ?? [], season);
    const match = matches.find((m) => m.day === day);
    return {
      id,
      name: names.get(id) ?? `Spieler ${id}`,
      average: averageBefore(matches, day),
      points: match?.points ?? null,
      open: match?.kickoff ? Date.parse(match.kickoff) > now : false,
    };
  });

  const withAverage = players.filter((p) => p.average !== null);
  // Fehlt auch nur ein Spieler, wäre die Summe irreführend niedrig.
  const expected =
    incomplete || withAverage.length === 0
      ? null
      : Math.round(withAverage.reduce((sum, p) => sum + (p.average ?? 0), 0));

  return {
    id: manager.id,
    name: manager.name,
    expected,
    matchdayPoints: manager.matchdayPoints,
    difference:
      expected === null || manager.matchdayPoints === null
        ? null
        : manager.matchdayPoints - expected,
    openPlayers: players.filter((p) => p.open).length,
    withoutAverage: players.length - withAverage.length,
    incomplete,
    players,
  };
}
