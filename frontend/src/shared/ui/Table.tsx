import { useId } from "react";
import type { ReactNode } from "react";

export type SortDirection = "ascending" | "descending";

/** Current sort of a table: which column and in which direction. */
export interface TableSort {
  key: string;
  direction: SortDirection;
}

export interface TableColumn<Row> {
  /** Unique key of the column (also used for sorting). */
  key: string;
  /** Header content. */
  header: ReactNode;
  /** Returns what to show in the cell for a row. */
  cell: (row: Row) => ReactNode;
  /** Text alignment. Default: "start" (follows the text direction). */
  align?: "start" | "center" | "end";
  /** Makes the header a button that calls `onSortChange`. */
  sortable?: boolean;
}

export interface TableProps<Row> {
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  /** Returns a unique, stable key for a row (usually its id). */
  getRowKey: (row: Row, index: number) => string | number;
  /** Title of the table (read by screen readers). */
  caption?: ReactNode;
  /** Keeps the caption for screen readers but hides it visually. */
  hideCaption?: boolean;
  /** Label of the scrollable area when there is no caption. */
  ariaLabel?: string;
  /** Shown when `rows` is empty. */
  emptyMessage?: ReactNode;
  /** Shows `loadingMessage` instead of the rows. */
  loading?: boolean;
  loadingMessage?: ReactNode;
  /** Current sort. The table does NOT sort the rows itself: the parent does. */
  sort?: TableSort | null;
  /** Called when the user clicks a sortable header. */
  onSortChange?: (sort: TableSort) => void;
  className?: string;
}

const alignClass = { start: "", center: "ui-table__cell--center", end: "ui-table__cell--end" };

/**
 * Generic data table. Wide tables scroll sideways inside their own box.
 *
 * Example:
 *   <Table
 *     caption="Members"
 *     columns={[{ key: "name", header: "Name", cell: (m) => m.full_name }]}
 *     rows={members}
 *     getRowKey={(m) => m.id}
 *   />
 */
export function Table<Row>({
  columns,
  rows,
  getRowKey,
  caption,
  hideCaption = false,
  ariaLabel,
  emptyMessage = "No data to display.",
  loading = false,
  loadingMessage = "Loading…",
  sort = null,
  onSortChange,
  className,
}: TableProps<Row>) {
  const captionId = useId();

  function handleSort(column: TableColumn<Row>) {
    const direction: SortDirection =
      sort?.key === column.key && sort.direction === "ascending" ? "descending" : "ascending";
    onSortChange?.({ key: column.key, direction });
  }

  return (
    // The wrapper is focusable so keyboard users can scroll a wide table.
    <div
      className="ui-table-wrap"
      role="region"
      tabIndex={0}
      aria-labelledby={caption ? captionId : undefined}
      aria-label={caption ? undefined : (ariaLabel ?? "Data table")}
    >
      <table className={["ui-table", className ?? ""].filter(Boolean).join(" ")} aria-busy={loading || undefined}>
        {caption && (
          <caption
            id={captionId}
            className={`ui-table__caption${hideCaption ? " ui-table__caption--hidden" : ""}`}
          >
            {caption}
          </caption>
        )}
        <thead>
          <tr>
            {columns.map((column) => {
              const sortDirection = sort?.key === column.key ? sort.direction : null;
              return (
                <th
                  key={column.key}
                  scope="col"
                  className={alignClass[column.align ?? "start"]}
                  aria-sort={column.sortable ? (sortDirection ?? "none") : undefined}
                >
                  {column.sortable ? (
                    <button type="button" className="ui-table__sort" onClick={() => handleSort(column)}>
                      {column.header}
                      <span className="ui-table__sort-icon" aria-hidden="true">
                        {sortDirection === "ascending" ? "▲" : sortDirection === "descending" ? "▼" : "↕"}
                      </span>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td className="ui-table__message" colSpan={columns.length} role="status">
                {loadingMessage}
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td className="ui-table__message" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={getRowKey(row, index)}>
                {columns.map((column) => (
                  <td key={column.key} className={alignClass[column.align ?? "start"]}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default Table;
