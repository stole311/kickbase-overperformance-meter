/**
 * Übersetzt die Rohantworten der Kickbase-API in eigene Typen. Die API ist
 * undokumentiert, deshalb wird jedes Feld geprüft. Ändert sich ein Feldname,
 * muss nur diese Datei angepasst werden.
 */

export interface League {
  id: string;
  name: string;
}

export interface RankedManager {
  id: string;
  name: string;
  matchdayPoints: number | null;
  lineupIds: string[];
}

export interface Ranking {
  day: number | null;
  managers: RankedManager[];
}

export interface LineupEntry {
  id: string;
  name: string | null;
  points: number | null;
  /** Anstoß als ISO-Zeitpunkt. */
  kickoff: string | null;
}

export interface Player {
  name: string | null;
  average: number | null;
}

type Raw = Record<string, unknown>;

const object = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const text = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null;

const number = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** IDs kommen mal als String, mal als Zahl. Leere Aufstellungsplätze sind null. */
const id = (value: unknown): string | null => {
  const result = typeof value === "number" ? String(value) : value;
  return typeof result === "string" && /^\d+$/.test(result) ? result : null;
};

function required(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`Unerwartete Antwort von Kickbase: Feld "${field}" fehlt.`);
  }
  return value;
}

export function parseLeagues(body: unknown): League[] {
  return required(object(body).lins, "lins").flatMap((item) => {
    const raw = object(item);
    const leagueId = id(raw.i);
    return leagueId ? [{ id: leagueId, name: text(raw.n) ?? `Liga ${leagueId}` }] : [];
  });
}

export function parseRanking(body: unknown): Ranking {
  const root = object(body);
  const managers = required(root.us, "us").flatMap((item) => {
    const raw = object(item);
    const managerId = id(raw.i);
    if (!managerId) return [];
    return [
      {
        id: managerId,
        name: text(raw.n) ?? `Manager ${managerId}`,
        matchdayPoints: number(raw.mdp),
        lineupIds: list(raw.lp).flatMap((entry) => id(entry) ?? []),
      },
    ];
  });
  return { day: number(root.day), managers };
}

export function parseTeamcenter(body: unknown): LineupEntry[] {
  // "lp" kann komplett fehlen, etwa wenn niemand aufgestellt ist.
  return list(object(body).lp).flatMap((item) => {
    const raw = object(item);
    const playerId = id(raw.i);
    if (!playerId) return [];
    return [{ id: playerId, name: text(raw.n), points: number(raw.p), kickoff: text(raw.md) }];
  });
}

export function parsePlayer(body: unknown): Player {
  const raw = object(body);
  return { name: text(raw.ln) ?? text(raw.fn), average: number(raw.ap) };
}
