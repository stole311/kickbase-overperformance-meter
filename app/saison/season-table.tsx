"use client";

import type { SeasonRow } from "@/lib/season";
import { show, signed, tone } from "../format";
import { SortableTable } from "../sortable-table";

const COLUMNS = [
  { key: "name", label: "Manager" },
  { key: "ratedDays", label: "Spieltage" },
  { key: "expected", label: "Ø-Erwartung" },
  { key: "points", label: "Punkte" },
  { key: "difference", label: "Differenz" },
  { key: "differencePerDay", label: "je Spieltag" },
] as const;

type Key = (typeof COLUMNS)[number]["key"];

export function SeasonTable({ rows }: { rows: SeasonRow[] }) {
  return (
    <SortableTable<Key, SeasonRow>
      columns={COLUMNS}
      initialSort={{ key: "difference", direction: "desc" }}
      rows={rows}
      renderRow={(row) => <Cells row={row} />}
    />
  );
}

function Cells({ row }: { row: SeasonRow }) {
  return (
    <>
      <td>
        <details>
          <summary>{row.name}</summary>
          <ul>
            <li className="muted">
              <span>Spieltag</span>
              <span>Ø</span>
              <span>Punkte</span>
              <span>Diff.</span>
            </li>
            {row.days.map((day) => (
              <li key={day.day}>
                <span>{day.day}</span>
                <span>{show(day.expected)}</span>
                <span>{show(day.points)}</span>
                <span className={tone(day.difference)}>{signed(day.difference)}</span>
              </li>
            ))}
          </ul>
        </details>
        {row.skippedDays.length > 0 && (
          <small className="muted">ohne Spieltag {row.skippedDays.join(", ")}</small>
        )}
      </td>
      <td>{row.ratedDays}</td>
      <td>{show(row.expected)}</td>
      <td>{show(row.points)}</td>
      <td className={tone(row.difference)}>{signed(row.difference)}</td>
      <td className={tone(row.differencePerDay)}>{signed(row.differencePerDay)}</td>
    </>
  );
}
