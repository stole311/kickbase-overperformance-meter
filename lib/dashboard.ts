import "server-only";
import { compareManager, lineupIds, type ManagerRow } from "./compare.ts";
import { KickbaseError, kickbaseGet } from "./kickbase/client.ts";
import {
  parseLeagues,
  parsePlayer,
  parseRanking,
  parseTeamcenter,
  type LineupEntry,
  type Player,
} from "./kickbase/parse.ts";

const LIVE_TTL = 60;
const PLAYER_TTL = 5 * 60;
const LEAGUES_TTL = 5 * 60;

export async function loadLeagues(token: string) {
  return parseLeagues(await kickbaseGet(token, "/v4/leagues", LEAGUES_TTL));
}

export async function loadComparison(
  token: string,
  leagueId: string,
): Promise<{ day: number | null; rows: ManagerRow[] }> {
  const league = `/v4/leagues/${encodeURIComponent(leagueId)}`;
  const ranking = parseRanking(await kickbaseGet(token, `${league}/ranking`, LIVE_TTL));
  const dayQuery = ranking.day === null ? "" : `?dayNumber=${ranking.day}`;

  /** Einzelne Ausfälle sollen nicht die ganze Seite kippen, eine abgelaufene Session schon. */
  const optional = async <T>(path: string, ttl: number, parse: (body: unknown) => T) => {
    try {
      return parse(await kickbaseGet(token, path, ttl));
    } catch (error) {
      if (error instanceof KickbaseError && error.status !== 401) return null;
      throw error;
    }
  };

  const teams = await Promise.all(
    ranking.managers.map(async (manager) => {
      const path = `${league}/users/${manager.id}/teamcenter${dayQuery}`;
      const teamcenter: LineupEntry[] = (await optional(path, LIVE_TTL, parseTeamcenter)) ?? [];
      return { manager, teamcenter };
    }),
  );

  const ids = new Set(teams.flatMap((t) => lineupIds(t.manager, t.teamcenter)));
  const players = new Map<string, Player>();
  await Promise.all(
    [...ids].map(async (playerId) => {
      const player = await optional(`${league}/players/${playerId}`, PLAYER_TTL, parsePlayer);
      if (player) players.set(playerId, player);
    }),
  );

  const now = Date.now();
  const rows = teams.map((t) => compareManager(t.manager, t.teamcenter, players, now));
  return { day: ranking.day, rows };
}
