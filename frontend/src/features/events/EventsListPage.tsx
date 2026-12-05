import { useEffect, useState } from "react";
import { getDevAccount } from "../../app/session";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { Table } from "../../shared/ui/Table";
import type { TableColumn } from "../../shared/ui/Table";
import { listEvents } from "./api";
import type { EventRow } from "./api";

const pad = (n: number) => String(n).padStart(2, "0");
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** This month plus the next three. */
function defaultRange() {
  const now = new Date();
  return {
    from: toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toDateInput(new Date(now.getFullYear(), now.getMonth() + 4, 0)),
  };
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * P2-05 - Events list with status and department color.
 * Admin sees every event; a Department Leader sees their own department's events.
 * The full calendar view is Iteration 2.
 */
export default function EventsListPage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);

  const [range, setRange] = useState(defaultRange);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    listEvents(
      account.club_id,
      new Date(`${range.from}T00:00:00`),
      new Date(`${range.to}T23:59:59`),
    )
      .then((rows) => {
        if (!cancelled) setEvents(rows);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Cannot reach the server.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [account.club_id, range]);

  const visible =
    account.role === "department_leader"
      ? events.filter((e) => e.department_id === account.department_id)
      : events;

  // requested_budget only arrives for an Admin or the organizing Leader
  const showBudget = visible.some((e) => e.requested_budget !== undefined);

  const columns: TableColumn<EventRow>[] = [
    {
      key: "title",
      header: "Title",
      cell: (e) => <a href={`/${account.club_id}/events/${e.id}`}>{e.title}</a>,
    },
    {
      key: "department",
      header: "Department",
      cell: (e) => (
        <>
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: "0.75rem",
              height: "0.75rem",
              borderRadius: "50%",
              marginInlineEnd: "0.5rem",
              background: e.department_color ?? "#9ca3af",
            }}
          />
          {e.department_name ?? "No department"}
        </>
      ),
    },
    { key: "start", header: "Starts", cell: (e) => formatDate(e.start_time) },
    { key: "end", header: "Ends", cell: (e) => formatDate(e.end_time) },
    { key: "status", header: "Status", cell: (e) => <StatusBadge kind="event" status={e.status} /> },
    ...(showBudget
      ? [
          {
            key: "budget",
            header: "Budget",
            align: "end" as const,
            cell: (e: EventRow) =>
              e.requested_budget !== undefined ? Number(e.requested_budget).toFixed(2) : "",
          },
        ]
      : []),
  ];

  return (
    <section>
      <h1>Events</h1>

      <div style={{ display: "flex", gap: "1rem", margin: "0.5rem 0 1rem" }}>
        <label>
          From{" "}
          <input
            type="date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </label>
        <label>
          To{" "}
          <input
            type="date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </label>
      </div>

      {error && <p role="alert">{error}</p>}

      {!error && (
        <Table
          caption="Events"
          hideCaption
          columns={columns}
          rows={visible}
          getRowKey={(e) => e.id}
          loading={loading}
          loadingMessage="Loading events…"
          emptyMessage="No events in this period. Change the dates or suggest a new event."
        />
      )}
    </section>
  );
}