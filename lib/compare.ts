import type { LineupEntry, Player, RankedManager } from "./kickbase/parse.ts";

export const LINEUP_SIZE = 11;

export interface PlayerRow {
  id: string;
  name: string;
  average: number | null;
  points: number | null;
  open: boolean;
}

export interface ManagerRow {
  id: string;
  name: string;
  /** Summe der Punkteschnitte aller aufgestellten Spieler. */
  expected: number | null;
  matchdayPoints: number | null;
  difference: number | null;
  /** Aufgestellte Spieler, deren Spiel noch nicht angepfiffen ist. */
  openPlayers: number;
  /** true, wenn Spielerdaten nicht geladen werden konnten. */
  incomplete: boolean;
  players: PlayerRow[];
}

/** Die Aufstellung aus der Rangliste hat Vorrang, das Teamcenter ist Ersatz. */
export function lineupIds(manager: RankedManager, teamcenter: LineupEntry[]): string[] {
  const ids = manager.lineupIds.length ? manager.lineupIds : teamcenter.map((entry) => entry.id);
  return [...new Set(ids)];
}

export function compareManager(
  manager: RankedManager,
  teamcenter: LineupEntry[],
  players: ReadonlyMap<string, Player>,
  now: number,
): ManagerRow {
  const entries = new Map(teamcenter.map((entry) => [entry.id, entry]));

  const rows = lineupIds(manager, teamcenter).map((playerId): PlayerRow => {
    const entry = entries.get(playerId);
    const player = players.get(playerId);
    return {
      id: playerId,
      name: player?.name ?? entry?.name ?? `Spieler ${playerId}`,
      average: player ? (player.average ?? 0) : null,
      points: entry?.points ?? null,
      open: entry?.kickoff ? Date.parse(entry.kickoff) > now : false,
    };
  });

  // Fehlt auch nur ein Spieler, wäre die Summe irreführend niedrig.
  const incomplete = rows.some((row) => row.average === null);
  const expected = incomplete ? null : rows.reduce((sum, row) => sum + (row.average ?? 0), 0);

  return {
    id: manager.id,
    name: manager.name,
    expected,
    matchdayPoints: manager.matchdayPoints,
    difference:
      expected === null || manager.matchdayPoints === null
        ? null
        : manager.matchdayPoints - expected,
    openPlayers: rows.filter((row) => row.open).length,
    incomplete,
    players: rows,
  };
}

export type SortKey = "name" | "expected" | "matchdayPoints" | "difference";
export type SortDirection = "asc" | "desc";

export interface Sort {
  key: SortKey;
  direction: SortDirection;
}

/** Beste Spieltagsleistung zuerst. */
export const DEFAULT_SORT: Sort = { key: "matchdayPoints", direction: "desc" };

/** Erneuter Klick dreht die Richtung. Neue Zahlenspalten starten mit dem höchsten Wert. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { key, direction: key === "name" ? "asc" : "desc" };
}

/** Fehlende Werte stehen in beiden Richtungen am Ende, Gleichstände sortiert der Name. */
export function sortRows(rows: ManagerRow[], sort: Sort = DEFAULT_SORT): ManagerRow[] {
  const { key } = sort;
  const factor = sort.direction === "asc" ? 1 : -1;
  const byName = (a: ManagerRow, b: ManagerRow) => a.name.localeCompare(b.name, "de");

  return [...rows].sort((a, b) => {
    if (key === "name") return factor * byName(a, b);
    const x = a[key];
    const y = b[key];
    if (x === null || y === null) {
      return Number(x === null) - Number(y === null) || byName(a, b);
    }
    return factor * (x - y) || byName(a, b);
  });
}
