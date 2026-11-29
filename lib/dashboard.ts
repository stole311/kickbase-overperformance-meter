import "server-only";
import {
  compareManager,
  currentSeason,
  isDayFinished,
  isDayUpcoming,
  type ManagerRow,
} from "./compare.ts";
import { KickbaseError, kickbaseGet } from "./kickbase/client.ts";
import {
  parseLeagues,
  parsePerformance,
  parsePlayerName,
  parseRanking,
  type Ranking,
  type Season,
} from "./kickbase/parse.ts";
import { selectDays, summarizeSeason, type SeasonRow } from "./season.ts";

const LIVE_TTL = 60;
const PLAYER_TTL = 5 * 60;
const LEAGUES_TTL = 5 * 60;
const PAST_DAY_TTL = 60 * 60;
const NAME_TTL = 24 * 60 * 60;

const leaguePath = (leagueId: string) => `/v4/leagues/${encodeURIComponent(leagueId)}`;

export function loadLeagues(token: string) {
  return kickbaseGet(token, "/v4/leagues", LEAGUES_TTL, parseLeagues);
}

/** Einzelne Ausfälle sollen nicht die ganze Seite kippen, eine abgelaufene Session schon. */
async function optional<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof KickbaseError && error.status !== 401) return null;
    throw error;
  }
}

/** Stand ohne Angabe eines Spieltags: neuester Spieltag und aktuelle Managerliste. */
function latestRanking(token: string, leagueId: string) {
  return kickbaseGet(token, `${leaguePath(leagueId)}/ranking`, LIVE_TTL, parseRanking);
}

function dayRanking(token: string, leagueId: string, day: number, latestDay: number) {
  const path = `${leaguePath(leagueId)}/ranking?dayNumber=${day}`;
  const ttl = day < latestDay ? PAST_DAY_TTL : LIVE_TTL;
  return kickbaseGet(token, path, ttl, parseRanking);
}

const lineupPlayers = (rankings: Ranking[]) => [
  ...new Set(rankings.flatMap((r) => r.managers.flatMap((m) => m.lineupIds))),
];

async function loadHistories(token: string, leagueId: string, ids: string[]) {
  const histories = new Map<string, Season[]>();
  await Promise.all(
    ids.map(async (id) => {
      const path = `${leaguePath(leagueId)}/players/${id}/performance`;
      const seasons = await optional(kickbaseGet(token, path, PLAYER_TTL, parsePerformance));
      if (seasons) histories.set(id, seasons);
    }),
  );
  return histories;
}

async function loadNames(token: string, leagueId: string, ids: string[]) {
  const names = new Map<string, string>();
  await Promise.all(
    ids.map(async (id) => {
      const path = `${leaguePath(leagueId)}/players/${id}`;
      const name = await optional(kickbaseGet(token, path, NAME_TTL, parsePlayerName));
      if (name) names.set(id, name);
    }),
  );
  return names;
}

export interface MatchdayData {
  /** Angezeigter Spieltag. */
  day: number | null;
  latestDay: number | null;
  rows: ManagerRow[];
  /** true, wenn für keinen Spieler Leistungsdaten erkannt wurden. */
  noPerformanceData: boolean;
}

export async function loadMatchday(
  token: string,
  leagueId: string,
  requestedDay: number | null,
): Promise<MatchdayData> {
  const latest = await latestRanking(token, leagueId);
  const latestDay = latest.day;
  if (latestDay === null) {
    return { day: null, latestDay, rows: [], noPerformanceData: false };
  }

  const past = requestedDay !== null && requestedDay >= 1 && requestedDay < latestDay;
  const day = past ? requestedDay : latestDay;
  const ranking = past ? await dayRanking(token, leagueId, day, latestDay) : latest;

  const ids = lineupPlayers([ranking]);
  const [histories, names] = await Promise.all([
    loadHistories(token, leagueId, ids),
    loadNames(token, leagueId, ids),
  ]);

  const now = Date.now();
  return {
    day,
    latestDay,
    rows: ranking.managers.map((m) => compareManager(m, day, histories, now, names)),
    noPerformanceData: ids.length > 0 && currentSeason(histories) === null,
  };
}

export interface SeasonData {
  rows: SeasonRow[];
  latestDay: number;
  /** Gewählter Zeitraum, null, solange es keinen wertbaren Spieltag gibt. */
  range: { from: number; to: number } | null;
  /** Spieltage, die in die Wertung eingehen. */
  ratedDays: number[];
  /** Laufender Spieltag, der mit seinem Zwischenstand in die Wertung eingeht. */
  runningDay: number | null;
  /** Spieltage, deren Rangliste nicht geladen werden konnte. */
  failedDays: number[];
  noPerformanceData: boolean;
}

export async function loadSeason(
  token: string,
  leagueId: string,
  from: number | null,
  to: number | null,
): Promise<SeasonData> {
  const latest = await latestRanking(token, leagueId);
  const latestDay = latest.day ?? 0;
  const days = selectDays(latestDay, from, to);

  const loaded = await Promise.all(
    days.map(async (day) => ({
      day,
      ranking: await optional(dayRanking(token, leagueId, day, latestDay)),
    })),
  );
  const available = loaded.flatMap(({ day, ranking }) => (ranking ? [{ day, ranking }] : []));

  const ids = lineupPlayers(available.map((a) => a.ranking));
  const histories = await loadHistories(token, leagueId, ids);

  const now = Date.now();
  // Ein noch nicht begonnener Spieltag hat keine Punkte und bleibt außen vor.
  const upcomingDay =
    days.includes(latestDay) && isDayUpcoming(latestDay, histories, now) ? latestDay : null;
  const runningDay =
    days.includes(latestDay) &&
    upcomingDay === null &&
    !isDayFinished(latestDay, histories, now)
      ? latestDay
      : null;
  const matchdays = available
    .filter(({ day }) => day !== upcomingDay)
    .map(({ day, ranking }) => ({
      day,
      rows: ranking.managers.map((m) => compareManager(m, day, histories, now)),
    }));

  return {
    rows: summarizeSeason(latest.managers, matchdays),
    latestDay,
    range: days.length ? { from: days[0], to: days[days.length - 1] } : null,
    ratedDays: matchdays.map((m) => m.day),
    runningDay,
    failedDays: loaded.filter((l) => !l.ranking).map((l) => l.day),
    noPerformanceData: ids.length > 0 && currentSeason(histories) === null,
  };
}
