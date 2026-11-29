"use client";

import { LINEUP_SIZE, type ManagerRow } from "@/lib/compare";
import { show, signed, tone } from "./format";
import { SortableTable } from "./sortable-table";

const COLUMNS = [
  { key: "name", label: "Manager" },
  { key: "expected", label: "Ø-Erwartung" },
  { key: "matchdayPoints", label: "Spieltag" },
  { key: "difference", label: "Differenz" },
] as const;

type Key = (typeof COLUMNS)[number]["key"];

export function ComparisonTable({ rows }: { rows: ManagerRow[] }) {
  return (
    <SortableTable<Key, ManagerRow>
      columns={COLUMNS}
      initialSort={{ key: "matchdayPoints", direction: "desc" }}
      rows={rows}
      renderRow={(row) => <Cells row={row} />}
    />
  );
}

function Cells({ row }: { row: ManagerRow }) {
  const notes = [
    row.players.length === 0
      ? "keine Aufstellung"
      : row.players.length < LINEUP_SIZE && `nur ${row.players.length} aufgestellt`,
    row.openPlayers > 0 && `${row.openPlayers} noch offen`,
    row.withoutAverage > 0 && row.expected !== null && `${row.withoutAverage} ohne Schnitt`,
    row.incomplete && "Spielerdaten unvollständig",
  ].filter(Boolean);

  return (
    <>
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
      <td className={tone(row.difference)}>{signed(row.difference)}</td>
    </>
  );
}
