import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "../../app/router/Link";
import { getDevAccount } from "../../app/session";
import { Button } from "../../shared/ui/Button";
import { Modal } from "../../shared/ui/Modal";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { Table } from "../../shared/ui/Table";
import type { TableColumn } from "../../shared/ui/Table";
import { useToast } from "../../shared/ui/useToast";
import { listEvents, reviewEvent } from "./api";
import type { EventRow } from "./api";
import { DepartmentCell, formatDate } from "./shared";
import "./events.css";

/**
 * Admin table of suggested events with Approve / Reject.
 * Approved events join the club events; rejected events are archived.
 */
export default function ReviewEventsPage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);
  const toast = useToast();

  const [events, setEvents] = useState<EventRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(account.role === "admin");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<EventRow | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const isAdmin = account.role === "admin";

  const load = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setLoading(true);
    setError("");

    listEvents(account.club_id, { status: "suggested" })
      .then((rows) => {
        if (!cancelled) setEvents(rows.filter((e) => e.status === "suggested"));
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
  }, [account.club_id, isAdmin, reloadKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.department_name ?? "").toLowerCase().includes(q),
    );
  }, [events, search]);

  async function review(event: EventRow, action: "approve" | "reject") {
    setBusyId(event.id);
    try {
      await reviewEvent(account.club_id, event.id, action);
      setEvents((prev) => prev.filter((e) => e.id !== event.id));
      setRejecting(null);
      toast.success(
        action === "approve"
          ? `Approved: ${event.title}. It is now on the club events.`
          : `Rejected: ${event.title}. It was archived.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the event.");
    } finally {
      setBusyId(null);
    }
  }

  if (!isAdmin) {
    return (
      <div className="ev-page">
        <header className="ev-header">
          <div className="ev-header__row">
            <h1 className="ev-title">Suggested events</h1>
            <Link className="ev-btn" to={`/${account.club_id}/events`}>
              Back to events
            </Link>
          </div>
          <p className="ev-subtitle">Only Admins can review suggested events.</p>
        </header>
      </div>
    );
  }

  const columns: TableColumn<EventRow>[] = [
    {
      key: "title",
      header: "Title",
      cell: (e) => <Link to={`/${account.club_id}/events/${e.id}`}>{e.title}</Link>,
    },
    { key: "department", header: "Department", cell: (e) => <DepartmentCell event={e} /> },
    { key: "start", header: "Starts", cell: (e) => formatDate(e.start_time) },
    { key: "end", header: "Ends", cell: (e) => formatDate(e.end_time) },
    {
      key: "budget",
      header: "Requested budget",
      align: "end",
      cell: (e) => (e.requested_budget !== undefined ? Number(e.requested_budget).toFixed(2) : "—"),
    },
    { key: "status", header: "Status", cell: (e) => <StatusBadge kind="event" status={e.status} /> },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      cell: (e) => (
        <span className="ev-actions" style={{ justifyContent: "flex-end" }}>
          <Button
            size="sm"
            loading={busyId === e.id}
            disabled={busyId !== null}
            onClick={() => review(e, "approve")}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busyId !== null}
            onClick={() => setRejecting(e)}
          >
            Reject
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div className="ev-page">
      <header className="ev-header">
        <div className="ev-header__row">
          <h1 className="ev-title">Review suggested events</h1>
          <Link className="ev-btn" to={`/${account.club_id}/events`}>
            Back to events
          </Link>
        </div>
        <p className="ev-subtitle">
          Approve department proposals to publish them to the club, or reject them to archive.
        </p>
      </header>

      <div className="ev-toolbar">
        <label className="ev-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            className="ev-search__input"
            placeholder="Search suggested events"
            aria-label="Search suggested events"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {error && (
        <div role="alert" className="ev-actions">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={load}>
            Retry
          </Button>
        </div>
      )}

      {!error && (
        <div className="ev-table-card">
          <Table
            caption="Suggested events"
            hideCaption
            columns={columns}
            rows={filtered}
            getRowKey={(e) => e.id}
            loading={loading}
            loadingMessage="Loading suggested events…"
            emptyMessage="No events are waiting for review."
          />
        </div>
      )}

      <Modal
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title="Reject this event?"
        description={rejecting ? `${rejecting.title} will be archived.` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={rejecting !== null && busyId === rejecting.id}
              onClick={() => rejecting && review(rejecting, "reject")}
            >
              Reject event
            </Button>
          </>
        }
      >
        The Department Leader will see this event as rejected.
      </Modal>
    </div>
  );
}
