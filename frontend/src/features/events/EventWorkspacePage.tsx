import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getDevAccount } from "../../app/session";
import { Button } from "../../shared/ui/Button";
import { Field } from "../../shared/ui/Field";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { Select } from "../../shared/ui/Select";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { TASK_STATUSES, TASK_STATUS_META } from "../../shared/ui/statuses";
import type { TaskStatus } from "../../shared/ui/statuses";
import { useToast } from "../../shared/ui/useToast";
import { assignMember, createTask, getEvent, listMembers, listTasks, setTaskStatus } from "./api";
import type { EventDetail, Member, TaskRow } from "./api";
import { formatDate } from "./shared";

const STATUS_OPTIONS = TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_META[s].label }));

/**
 * TEMPORARY: reads the event id from the address (/<club_id>/events/<event_id>).
 * Replace it with the router's own parameter hook when you know it.
 */
function getEventIdFromPath(): string {
  const match = window.location.pathname.match(/\/events\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : "";
}

const messageOf = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/**
 * P2-07 - Event workspace with a task board (Not started, In progress, Done).
 * An Admin or the organizing Leader can add tasks, assign roster members and
 * move tasks between the three statuses.
 */
export default function EventWorkspacePage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);
  const [eventId] = useState(getEventIdFromPath);
  const toast = useToast();

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  // null = the members list is not available yet (P1-06), so assigning is hidden
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loading, setLoading] = useState(Boolean(eventId));
  const [error, setError] = useState(eventId ? "" : "No event selected.");
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [titleError, setTitleError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;

    Promise.all([getEvent(account.club_id, eventId), listTasks(account.club_id, eventId)])
      .then(([ev, ts]) => {
        if (cancelled) return;
        setEvent(ev);
        setTasks(ts);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(messageOf(e, "Cannot reach the server."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    listMembers(account.club_id)
      .then((list) => {
        if (!cancelled) setMembers(list);
      })
      .catch(() => {
        /* members list not ready: the board works without assigning */
      });

    return () => {
      cancelled = true;
    };
  }, [account.club_id, eventId]);

  const canManage =
    event !== null &&
    (account.role === "admin" ||
      (account.role === "department_leader" && account.department_id === event.department_id));

  const memberName = (id: string) => members?.find((m) => m.id === id)?.full_name ?? "Member";

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) {
      setTitleError("Enter a title.");
      return;
    }
    setTitleError("");
    setSaving(true);
    try {
      const task = await createTask(account.club_id, eventId, {
        title: newTitle.trim(),
        description: newDescription.trim() || null,
      });
      setTasks((prev) => [...prev, task]);
      setAdding(false);
      setNewTitle("");
      setNewDescription("");
      toast.success("Task added.");
    } catch (err) {
      toast.error(messageOf(err, "Could not add the task."));
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(task: TaskRow, status: TaskStatus) {
    if (status === task.status) return;
    setBusyTaskId(task.id);
    try {
      const updated = await setTaskStatus(account.club_id, eventId, task.id, status);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: updated.status } : t)));
      toast.success(`${task.title}: ${TASK_STATUS_META[status].label}`);
    } catch (err) {
      toast.error(messageOf(err, "Could not change the status."));
    } finally {
      setBusyTaskId(null);
    }
  }

  async function assign(task: TaskRow, memberId: string) {
    setBusyTaskId(task.id);
    try {
      await assignMember(account.club_id, eventId, task.id, memberId);
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, assignee_ids: [...t.assignee_ids, memberId] } : t)),
      );
      toast.success("Member assigned.");
    } catch (err) {
      toast.error(messageOf(err, "Could not assign the member."));
    } finally {
      setBusyTaskId(null);
    }
  }

  if (loading) return <p role="status">Loading the event…</p>;
  if (error || !event) return <p role="alert">{error || "Event not found."}</p>;

  return (
    <section>
      <h1>{event.title}</h1>
      <p style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
        <StatusBadge kind="event" status={event.status} />
        <span>
          {formatDate(event.start_time)} to {formatDate(event.end_time)}
        </span>
        {event.requested_budget !== undefined && (
          <span>Requested budget: {Number(event.requested_budget).toFixed(2)}</span>
        )}
      </p>
      {event.description && <p>{event.description}</p>}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Tasks</h2>
        {canManage && <Button onClick={() => setAdding(true)}>Add task</Button>}
      </div>

      {!canManage && <p>Only an Admin or the organizing Leader can manage the tasks of this event.</p>}
      {canManage && members === null && (
        <p>Assigning members will be available when the members list is ready.</p>
      )}

      <div
        style={{
          display: "grid",
          gap: "1rem",
          gridTemplateColumns: "repeat(auto-fit, minmax(16rem, 1fr))",
          alignItems: "start",
        }}
      >
        {TASK_STATUSES.map((status) => {
          const column = tasks.filter((t) => t.status === status);
          return (
            <section key={status} aria-label={TASK_STATUS_META[status].label}>
              <h3 style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <StatusBadge kind="task" status={status} />
                <span>{column.length}</span>
              </h3>

              {column.length === 0 && <p>No tasks here.</p>}

              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
                {column.map((task) => {
                  const assignedIds = task.assignee_ids;
                  const available = (members ?? [])
                    .filter((m) => !assignedIds.includes(m.id))
                    .map((m) => ({ value: m.id, label: m.full_name }));

                  return (
                    <li
                      key={task.id}
                      style={{
                        border: "1px solid #d1d5db",
                        borderRadius: "0.5rem",
                        padding: "0.75rem",
                        display: "grid",
                        gap: "0.5rem",
                      }}
                    >
                      <strong>{task.title}</strong>
                      {task.description && <span>{task.description}</span>}

                      <span>
                        {assignedIds.length === 0
                          ? "Nobody assigned."
                          : members
                            ? `Assigned: ${assignedIds.map(memberName).join(", ")}`
                            : `${assignedIds.length} assigned`}
                      </span>

                      {canManage && (
                        <>
                          <Select
                            label="Status"
                            options={STATUS_OPTIONS}
                            value={task.status}
                            disabled={busyTaskId === task.id}
                            onChange={(e) => changeStatus(task, e.target.value as TaskStatus)}
                          />
                          {members !== null && available.length > 0 && (
                            <Select
                              label="Assign"
                              options={available}
                              placeholder="Choose a member"
                              value=""
                              disabled={busyTaskId === task.id}
                              onChange={(e) => e.target.value && assign(task, e.target.value)}
                            />
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a task"
        description="The task starts as Not started."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-task-form" loading={saving}>
              Add task
            </Button>
          </>
        }
      >
        <form id="add-task-form" onSubmit={handleAddTask} noValidate style={{ display: "grid", gap: "1rem" }}>
          <Input
            label="Title"
            required
            maxLength={200}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            error={titleError}
          />
          <Field id="task-description" label="Description" hint="Optional.">
            <textarea
              id="task-description"
              className="ui-input"
              rows={3}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
            />
          </Field>
        </form>
      </Modal>
    </section>
  );
}