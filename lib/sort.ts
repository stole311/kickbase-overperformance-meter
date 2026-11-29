export type SortDirection = "asc" | "desc";

export interface Sort<K extends string> {
  key: K;
  direction: SortDirection;
}

/** Erneuter Klick dreht die Richtung. Neue Zahlenspalten starten mit dem höchsten Wert. */
export function nextSort<K extends string>(current: Sort<K>, key: K): Sort<K> {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { key, direction: key === "name" ? "asc" : "desc" };
}

/** Fehlende Werte stehen in beiden Richtungen am Ende, Gleichstände sortiert der Name. */
export function sortRows<K extends string, T extends { name: string } & Record<K, unknown>>(
  rows: readonly T[],
  sort: Sort<K>,
): T[] {
  const factor = sort.direction === "asc" ? 1 : -1;
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "de");

  return [...rows].sort((a, b) => {
    if (sort.key === "name") return factor * byName(a, b);
    const x = a[sort.key] as number | null;
    const y = b[sort.key] as number | null;
    if (x === null || y === null) {
      return Number(x === null) - Number(y === null) || byName(a, b);
    }
    return factor * (x - y) || byName(a, b);
  });
}
