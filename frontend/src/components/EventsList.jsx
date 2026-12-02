
import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

const STATUS_LABELS = {
  suggested: "Suggested",
  approved: "Approved",
  rejected: "Rejected",
  in_progress: "In progress",
  finished: "Finished",
  cancelled: "Cancelled",
};

const toDateInput = (d) => d.toISOString().slice(0, 10);

function defaultRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 4, 0);
  return { from: toDateInput(from), to: toDateInput(to) };
}

const formatDate = (iso) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function EventsList({ clubId, accessToken, departmentId }) {
  const [range, setRange] = useState(defaultRange);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const from = new Date(`${range.from}T00:00:00`).toISOString();
        const to = new Date(`${range.to}T23:59:59`).toISOString();
        const res = await fetch(
          `${API_URL}/clubs/${clubId}/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(typeof body?.detail === "string" ? body.detail : "Could not load events.");
        }
        if (!cancelled) setEvents(body);
      } catch (e) {
        if (!cancelled) setError(e.message || "Cannot reach the server.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [clubId, accessToken, range]);

  // Leader: own department only. Admin (no departmentId): everything.
  const visible = departmentId
    ? events.filter((e) => e.department_id === departmentId)
    : events;

  // requested_budget only arrives for an Admin or the organizing Leader
  const showBudget = visible.some((e) => e.requested_budget !== undefined);

  return (
    <section>
      <h2>Events</h2>

      <div style={styles.filters}>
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

      {loading && <p role="status">Loading events...</p>}
      {error && <p role="alert" style={styles.error}>{error}</p>}

      {!loading && !error && visible.length === 0 && (
        <p>No events in this period. Change the dates or suggest a new event.</p>
      )}

      {!loading && !error && visible.length > 0 && (
        <table style={styles.table}>
          <thead>
            <tr>
              <th align="left">Title</th>
              <th align="left">Department</th>
              <th align="left">Starts</th>
              <th align="left">Ends</th>
              <th align="left">Status</th>
              {showBudget && <th align="right">Budget</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => (
              <tr key={e.id}>
                <td>{e.title}</td>
                <td>
                  <span
                    aria-hidden="true"
                    style={{ ...styles.swatch, background: e.department_color || "#9ca3af" }}
                  />
                  {e.department_name || "No department"}
                </td>
                <td>{formatDate(e.start_time)}</td>
                <td>{formatDate(e.end_time)}</td>
                <td>{STATUS_LABELS[e.status] ?? e.status}</td>
                {showBudget && (
                  <td align="right">
                    {e.requested_budget !== undefined ? Number(e.requested_budget).toFixed(2) : ""}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// Minimal styles so it works alone. Person 3's layout/theme can replace these.
const styles = {
  filters: { display: "flex", gap: "1rem", margin: "0.5rem 0 1rem" },
  table: { borderCollapse: "collapse", width: "100%" },
  swatch: {
    display: "inline-block",
    width: "0.75rem",
    height: "0.75rem",
    borderRadius: "50%",
    marginRight: "0.5rem",
  },
  error: { color: "#b00020" },
};
