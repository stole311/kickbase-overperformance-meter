"use client";

import { useState, type ReactNode } from "react";
import { nextSort, sortRows, type Sort } from "@/lib/sort";

export function SortableTable<K extends string, T extends { id: string; name: string } & Record<K, unknown>>({
  columns,
  initialSort,
  rows,
  renderRow,
}: {
  columns: ReadonlyArray<{ key: K; label: string }>;
  initialSort: Sort<K>;
  rows: readonly T[];
  renderRow: (row: T) => ReactNode;
}) {
  const [sort, setSort] = useState(initialSort);

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map(({ key, label }) => {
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
          {sortRows<K, T>(rows, sort).map((row) => (
            <tr key={row.id}>{renderRow(row)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
