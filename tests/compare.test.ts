import assert from "node:assert/strict";
import { test } from "node:test";
import { compareManager, nextSort, sortRows, DEFAULT_SORT, type ManagerRow } from "../lib/compare.ts";
import {
  parseLeagues,
  parsePlayer,
  parseRanking,
  parseTeamcenter,
  type Player,
} from "../lib/kickbase/parse.ts";

// Erfundene Werte im Format der Kickbase-Antworten.
const ranking = parseRanking({
  day: 12,
  us: [
    { i: "1", n: "Anna", mdp: 250, lp: [10, 11, null] },
    { i: "2", n: "Ben", mdp: 90, lp: [] },
  ],
});
const teamcenter = parseTeamcenter({
  lp: [
    { i: "10", n: "Alpha", p: 200, md: "2026-11-28T14:30:00Z" },
    { i: "11", n: "Beta", md: "2026-11-29T16:30:00Z" },
  ],
});
const players = new Map<string, Player>([
  ["10", parsePlayer({ ln: "Alpha", ap: 120 })],
  ["11", parsePlayer({ ln: "Beta", ap: 80 })],
]);
const now = Date.parse("2026-11-29T12:00:00Z");

test("summiert die Schnitte der Aufstellung und bildet die Differenz", () => {
  const row = compareManager(ranking.managers[0], teamcenter, players, now);
  assert.equal(row.expected, 200);
  assert.equal(row.matchdayPoints, 250);
  assert.equal(row.difference, 50);
  assert.equal(row.players.length, 2);
  assert.equal(row.openPlayers, 1);
});

test("nutzt das Teamcenter, wenn die Rangliste keine Aufstellung hat", () => {
  const row = compareManager(ranking.managers[1], teamcenter, players, now);
  assert.equal(row.expected, 200);
});

test("zeigt keine Summe, wenn Spielerdaten fehlen", () => {
  const row = compareManager(ranking.managers[0], teamcenter, new Map(), now);
  assert.equal(row.incomplete, true);
  assert.equal(row.expected, null);
  assert.equal(row.difference, null);
});

test("Spieler ohne Schnitt zählt als 0", () => {
  const withoutAverage = new Map(players).set("11", parsePlayer({ ln: "Beta" }));
  const row = compareManager(ranking.managers[0], teamcenter, withoutAverage, now);
  assert.equal(row.expected, 120);
});

test("sortiert nach Spieltagspunkten", () => {
  const rows = ranking.managers.map((m) => compareManager(m, [], players, now)).reverse();
  assert.deepEqual(sortRows(rows).map((r) => r.name), ["Anna", "Ben"]);
});

test("liest Ligen und meldet unerwartete Antworten", () => {
  assert.deepEqual(parseLeagues({ lins: [{ i: "5", n: "Büro" }] }), [{ id: "5", name: "Büro" }]);
  assert.throws(() => parseRanking({}), /"us" fehlt/);
  assert.deepEqual(parseTeamcenter({ us: [] }), []);
});

const row = (name: string, difference: number | null): ManagerRow => ({
  id: name,
  name,
  expected: null,
  matchdayPoints: null,
  difference,
  openPlayers: 0,
  incomplete: false,
  players: [],
});

test("sortiert in beide Richtungen, fehlende Werte bleiben am Ende", () => {
  const rows = [row("Cleo", null), row("Anna", -20), row("Ben", 50)];
  const names = (direction: "asc" | "desc") =>
    sortRows(rows, { key: "difference", direction }).map((r) => r.name);
  assert.deepEqual(names("desc"), ["Ben", "Anna", "Cleo"]);
  assert.deepEqual(names("asc"), ["Anna", "Ben", "Cleo"]);
  assert.deepEqual(
    sortRows(rows, { key: "name", direction: "desc" }).map((r) => r.name),
    ["Cleo", "Ben", "Anna"],
  );
});

test("Klick auf eine Spalte wählt oder dreht die Richtung", () => {
  assert.deepEqual(nextSort(DEFAULT_SORT, "matchdayPoints").direction, "asc");
  assert.deepEqual(nextSort(DEFAULT_SORT, "name"), { key: "name", direction: "asc" });
  assert.deepEqual(nextSort(DEFAULT_SORT, "expected"), { key: "expected", direction: "desc" });
});
