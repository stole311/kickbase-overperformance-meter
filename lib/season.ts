import { FIRST_RATED_DAY, type ManagerRow } from "./compare.ts";

/**
 * Spieltage des gewählten Zeitraums. null steht für den ersten bzw. neuesten
 * Spieltag. Werte außerhalb der Saison werden begrenzt, vertauschte getauscht.
 */
export function selectDays(latestDay: number, from: number | null, to: number | null): number[] {
  if (latestDay < FIRST_RATED_DAY) return [];
  const clamp = (day: number) => Math.min(Math.max(day, FIRST_RATED_DAY), latestDay);
  const a = clamp(from ?? FIRST_RATED_DAY);
  const b = clamp(to ?? latestDay);
  const first = Math.min(a, b);
  return Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => first + i);
}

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
