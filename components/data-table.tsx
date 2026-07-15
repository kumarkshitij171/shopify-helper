import type { ReactNode } from "react";

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
};

export default function DataTable<T>({
  columns,
  rows,
}: {
  columns: Column<T>[];
  rows: T[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-black/8 dark:border-white/15 bg-white dark:bg-black">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-black/8 dark:border-white/10 text-left text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {columns.map((c, i) => (
              <th
                key={i}
                className={`px-4 py-3 font-medium ${
                  c.align === "right" ? "text-right" : ""
                }`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              className="border-b border-black/5 dark:border-white/5 last:border-0 hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
            >
              {columns.map((c, ci) => (
                <td
                  key={ci}
                  className={`px-4 py-3 text-zinc-800 dark:text-zinc-200 ${
                    c.align === "right" ? "text-right" : ""
                  }`}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
