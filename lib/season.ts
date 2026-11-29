import type { ManagerRow } from "./compare.ts";

export interface SeasonDay {
  day: number;
  expected: number;
  points: number;
  difference: number;
}

export interface SeasonRow {
  id: string;
  name: string;
  /** Anzahl gewerteter Spieltage. */
  ratedDays: number;
  expected: number | null;
  points: number | null;
  difference: number | null;
  differencePerDay: number | null;
  /** Spieltage, an denen für diesen Manager Daten fehlten. */
  skippedDays: number[];
  days: SeasonDay[];
}

export interface Matchday {
  day: number;
  rows: ManagerRow[];
}

/**
 * Summiert je Manager alle Spieltage, an denen Erwartung und Punkte vorliegen.
 * Maßgeblich ist die Managerliste aus "managers" (aktueller Stand der Liga).
 */
export function summarizeSeason(
  managers: ReadonlyArray<{ id: string; name: string }>,
  matchdays: readonly Matchday[],
): SeasonRow[] {
  const ordered = [...matchdays].sort((a, b) => a.day - b.day);

  return managers.map(({ id, name }) => {
    const days: SeasonDay[] = [];
    const skippedDays: number[] = [];

    for (const { day, rows } of ordered) {
      const row = rows.find((r) => r.id === id);
      if (!row) continue;
      if (row.expected === null || row.matchdayPoints === null || row.difference === null) {
        skippedDays.push(day);
        continue;
      }
      days.push({
        day,
        expected: row.expected,
        points: row.matchdayPoints,
        difference: row.difference,
      });
    }

    const total = (key: "expected" | "points" | "difference") =>
      days.length ? days.reduce((sum, d) => sum + d[key], 0) : null;
    const difference = total("difference");

    return {
      id,
      name,
      ratedDays: days.length,
      expected: total("expected"),
      points: total("points"),
      difference,
      differencePerDay: difference === null ? null : difference / days.length,
      skippedDays,
      days,
    };
  });
}
