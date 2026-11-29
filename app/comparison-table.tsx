"use client";

import { useState } from "react";
import {
  DEFAULT_SORT,
  LINEUP_SIZE,
  nextSort,
  sortRows,
  type ManagerRow,
  type SortKey,
} from "@/lib/compare";

const format = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const signed = new Intl.NumberFormat("de-DE", {
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});
const show = (value: number | null) => (value === null ? "–" : format.format(value));

const COLUMNS: Array<{ key: SortKey; label: string }> = [
  { key: "name", label: "Manager" },
  { key: "expected", label: "Ø-Erwartung" },
  { key: "matchdayPoints", label: "Spieltag" },
  { key: "difference", label: "Differenz" },
];

export function ComparisonTable({ rows }: { rows: ManagerRow[] }) {
  const [sort, setSort] = useState(DEFAULT_SORT);

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(({ key, label }) => {
              const active = sort.key === key;
              return (
                <th
                  key={key}
                  aria-sort={
                    active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined
                  }
                >
                  <button type="button" className="sort" onClick={() => setSort(nextSort(sort, key))}>
                    {label}
                    <span aria-hidden="true">
                      {active ? (sort.direction === "asc" ? "▲" : "▼") : "↕"}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortRows(rows, sort).map((row) => (
            <Row key={row.id} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ row }: { row: ManagerRow }) {
  const notes = [
    row.players.length < LINEUP_SIZE && `nur ${row.players.length} aufgestellt`,
    row.openPlayers > 0 && `${row.openPlayers} noch offen`,
    row.incomplete && "Spielerdaten unvollständig",
  ].filter(Boolean);

  return (
    <tr>
      <td>
        <details>
          <summary>{row.name}</summary>
          <ul>
            <li className="muted">
              <span>Spieler</span>
              <span>Ø</span>
              <span>Punkte</span>
            </li>
            {row.players.map((player) => (
              <li key={player.id}>
                <span>{player.name}</span>
                <span>{show(player.average)}</span>
                <span>{player.open ? "offen" : show(player.points)}</span>
              </li>
            ))}
          </ul>
        </details>
        {notes.length > 0 && <small className="muted">{notes.join(" · ")}</small>}
      </td>
      <td>{show(row.expected)}</td>
      <td>{show(row.matchdayPoints)}</td>
      <td
        className={
          row.difference === null || row.difference === 0
            ? undefined
            : row.difference > 0
              ? "plus"
              : "minus"
        }
      >
        {row.difference === null ? "–" : signed.format(row.difference)}
      </td>
    </tr>
  );
}
