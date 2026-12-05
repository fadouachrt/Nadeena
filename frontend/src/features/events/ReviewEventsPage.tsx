import { useEffect, useState } from "react";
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

/**
 * P2-04 - Admin table of suggested events with Approve / Reject.
 * Approved events join the club events; rejected events are archived.
 * LIMIT: the API has no "status" filter yet, so this loads events from one year
 * ago to two years ahead and keeps the suggested ones.
 */
export default function ReviewEventsPage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);
  const toast = useToast();

  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<EventRow | null>(null);

  const isAdmin = account.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const now = new Date();
    const from = new Date(now.getFullYear() - 1, now.getMonth(), 1);
    const to = new Date(now.getFullYear() + 2, now.getMonth(), 1);

    listEvents(account.club_id, from, to)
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
  }, [account.club_id, isAdmin]);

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
      <section>
        <h1>Suggested events</h1>
        <p>Only Admins can review suggested events.</p>
      </section>
    );
  }

  const columns: TableColumn<EventRow>[] = [
    { key: "title", header: "Title", cell: (e) => e.title },
    { key: "department", header: "Department", cell: (e) => <DepartmentCell event={e} /> },
    { key: "start", header: "Starts", cell: (e) => formatDate(e.start_time) },
    { key: "end", header: "Ends", cell: (e) => formatDate(e.end_time) },
    {
      key: "budget",
      header: "Requested budget",
      align: "end",
      cell: (e) => (e.requested_budget !== undefined ? Number(e.requested_budget).toFixed(2) : ""),
    },
    { key: "status", header: "Status", cell: (e) => <StatusBadge kind="event" status={e.status} /> },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      cell: (e) => (
        <span style={{ display: "inline-flex", gap: "0.5rem" }}>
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
    <section>
      <h1>Suggested events</h1>

      {error && <p role="alert">{error}</p>}

      {!error && (
        <Table
          caption="Suggested events"
          hideCaption
          columns={columns}
          rows={events}
          getRowKey={(e) => e.id}
          loading={loading}
          loadingMessage="Loading suggested events…"
          emptyMessage="No events are waiting for review."
        />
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
    </section>
  );
}