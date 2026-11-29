import assert from "node:assert/strict";
import { test } from "node:test";
import {
  averageBefore,
  compareManager,
  currentSeason,
  isDayFinished,
  isDayUpcoming,
} from "../lib/compare.ts";
import {
  parseLeagues,
  parsePerformance,
  parsePlayerName,
  parseRanking,
} from "../lib/kickbase/parse.ts";
import { selectDays, summarizeSeason } from "../lib/season.ts";
import { nextSort, sortRows, type Sort } from "../lib/sort.ts";

// Erfundene Werte im Format der Kickbase-Antworten.
const ranking = parseRanking({
  day: 3,
  us: [
    { i: "1", n: "Anna", mdp: 250, lp: [10, 11, null] },
    { i: "2", n: "Ben", mdp: 90, lp: [] },
  ],
});
const [anna, ben] = ranking.managers;

const performance = (...ph: object[]) =>
  parsePerformance({
    it: [
      { ti: "2025/2026", ph: [{ day: 1, p: 999 }] },
      { ti: "2026/2027", ph },
    ],
  });

const histories = new Map([
  [
    "10",
    performance(
      { day: 1, p: 100 },
      { day: 2, p: 140 },
      { day: 3, p: 200, md: "2026-11-28T14:30:00Z" },
    ),
  ],
  ["11", performance({ day: 1, p: 80 }, { day: 2 }, { day: 3, md: "2026-11-29T16:30:00Z" })],
]);
const now = Date.parse("2026-11-29T12:00:00Z");

test("Schnitt nutzt nur frühere Spieltage mit Punkten", () => {
  const matches = histories.get("10")!.at(-1)!.matches;
  assert.equal(averageBefore(matches, 1), null);
  assert.equal(averageBefore(matches, 2), 100);
  assert.equal(averageBefore(matches, 3), 120);
  assert.equal(averageBefore(histories.get("11")!.at(-1)!.matches, 3), 80);
});

test("summiert die damaligen Schnitte und bildet die Differenz", () => {
  const row = compareManager(anna, 3, histories, now);
  assert.equal(row.expected, 200);
  assert.equal(row.difference, 50);
  assert.equal(row.players.length, 2);
  assert.equal(row.players[0].points, 200);
  assert.equal(row.openPlayers, 1);
});

test("alte Saison zählt nicht, auch ohne Einsatz in der neuen", () => {
  const newcomer = new Map(histories).set(
    "11",
    parsePerformance({ it: [{ ti: "2025/2026", ph: [{ day: 1, p: 500 }] }] }),
  );
  assert.equal(currentSeason(newcomer), "2026/2027");
  const row = compareManager(anna, 3, newcomer, now);
  assert.equal(row.expected, 120);
  assert.equal(row.withoutAverage, 1);
});

test("keine Erwartung am 1. Spieltag, ohne Aufstellung oder bei fehlenden Daten", () => {
  assert.equal(compareManager(anna, 1, histories, now).expected, null);
  assert.equal(compareManager(ben, 3, histories, now).expected, null);
  const missing = compareManager(anna, 3, new Map([["10", histories.get("10")!]]), now);
  assert.equal(missing.incomplete, true);
  assert.equal(missing.difference, null);
});

test("erkennt laufende Spieltage", () => {
  assert.equal(isDayFinished(3, histories, now), false);
  assert.equal(isDayFinished(3, histories, Date.parse("2026-11-29T18:00:00Z")), false);
  assert.equal(isDayFinished(3, histories, Date.parse("2026-11-29T20:00:00Z")), true);
  assert.equal(isDayFinished(2, histories, now), true);
});

test("erkennt noch nicht begonnene Spieltage", () => {
  assert.equal(isDayUpcoming(3, histories, Date.parse("2026-11-28T12:00:00Z")), true);
  assert.equal(isDayUpcoming(3, histories, now), false);
  // Ohne bekannte Anstoßzeit gilt ein Spieltag nicht als ausstehend.
  assert.equal(isDayUpcoming(2, histories, now), false);
});

test("Saisonwertung summiert alle Spieltage mit vollständigen Daten", () => {
  const matchdays = [3, 2, 1].map((day) => ({
    day,
    rows: ranking.managers.map((m) => compareManager(m, day, histories, now)),
  }));
  const [first, second] = summarizeSeason(ranking.managers, matchdays);
  // Spieltag 2: Erwartung 100 + 80 = 180, Differenz 70. Spieltag 3: Differenz 50.
  assert.equal(first.ratedDays, 2);
  assert.equal(first.expected, 380);
  assert.equal(first.points, 500);
  assert.equal(first.difference, 120);
  assert.equal(first.differencePerDay, 60);
  assert.deepEqual(first.skippedDays, [1]);
  assert.deepEqual(first.days.map((d) => d.day), [2, 3]);
  assert.equal(second.ratedDays, 0);
  assert.equal(second.difference, null);
});

test("wählt die Spieltage des Zeitraums", () => {
  assert.deepEqual(selectDays(5, null, null), [2, 3, 4, 5]);
  assert.deepEqual(selectDays(5, 3, 4), [3, 4]);
  assert.deepEqual(selectDays(5, 4, 3), [3, 4]);
  assert.deepEqual(selectDays(5, 1, 99), [2, 3, 4, 5]);
  assert.deepEqual(selectDays(5, 5, null), [5]);
  assert.deepEqual(selectDays(1, null, null), []);
});

test("sortiert in beide Richtungen, fehlende Werte bleiben am Ende", () => {
  const rows = [
    { name: "Cleo", difference: null },
    { name: "Anna", difference: -20 },
    { name: "Ben", difference: 50 },
  ];
  const names = (sort: Sort<"name" | "difference">) => sortRows(rows, sort).map((r) => r.name);
  assert.deepEqual(names({ key: "difference", direction: "desc" }), ["Ben", "Anna", "Cleo"]);
  assert.deepEqual(names({ key: "difference", direction: "asc" }), ["Anna", "Ben", "Cleo"]);
  assert.deepEqual(names({ key: "name", direction: "desc" }), ["Cleo", "Ben", "Anna"]);
});

test("Klick auf eine Spalte wählt oder dreht die Richtung", () => {
  const start: Sort<"name" | "points"> = { key: "points", direction: "desc" };
  assert.equal(nextSort(start, "points").direction, "asc");
  assert.deepEqual(nextSort(start, "name"), { key: "name", direction: "asc" });
});

test("liest Antworten und meldet unerwartete", () => {
  assert.deepEqual(parseLeagues({ lins: [{ i: "5", n: "Büro" }] }), [{ id: "5", name: "Büro" }]);
  assert.throws(() => parseRanking({}), /"us" fehlt/);
  assert.deepEqual(parsePerformance({}), []);
  assert.equal(parsePlayerName({ fn: "Max" }), "Max");
});
