import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "../../app/router/Link";
import { useParams } from "../../app/router/useRouter";
import { getDevAccount } from "../../app/session";
import { Button } from "../../shared/ui/Button";
import { Field } from "../../shared/ui/Field";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { Select } from "../../shared/ui/Select";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { EVENT_STATUS_META, TASK_STATUSES, TASK_STATUS_META } from "../../shared/ui/statuses";
import type { TaskStatus } from "../../shared/ui/statuses";
import { Table } from "../../shared/ui/Table";
import type { TableColumn } from "../../shared/ui/Table";
import { useToast } from "../../shared/ui/useToast";
import {
  assignMember,
  createTask,
  getEvent,
  listMembers,
  listTasks,
  setTaskStatus,
  transitionEvent,
} from "./api";
import type { EventAction, EventDetail, Member, TaskRow } from "./api";
import { DepartmentCell, formatDate } from "./shared";
import "./events.css";

const STATUS_OPTIONS = TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_META[s].label }));
const messageOf = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Desktop Event Workspace & Task Board (Figma: Administrator · Tasks & Projects p2 + Kanban).
 * Supports lifecycle transitions, task progress summary, Board/List tabs, search,
 * member assignment, and status progression.
 */
export default function EventWorkspacePage() {
  // TEMPORARY: development account. Replace with the real account after login exists.
  const [account] = useState(getDevAccount);
  const params = useParams();
  const eventId = params.event_id ?? "";
  const toast = useToast();

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loading, setLoading] = useState(Boolean(eventId));
  const [error, setError] = useState(eventId ? "" : "No event selected.");
  const [tasksError, setTasksError] = useState("");
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"reject" | "cancel" | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [taskSearch, setTaskSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");

  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [titleError, setTitleError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadWorkspace = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setTasksError("");

    getEvent(account.club_id, eventId)
      .then(async (ev) => {
        if (cancelled) return;
        setEvent(ev);

        const userCanManage =
          account.role === "admin" ||
          (account.role === "department_leader" &&
            account.department_id !== null &&
            account.department_id === ev.department_id);

        if (userCanManage) {
          try {
            const ts = await listTasks(account.club_id, eventId);
            if (!cancelled) setTasks(ts);
          } catch (e: unknown) {
            if (!cancelled) setTasksError(messageOf(e, "Could not load tasks."));
          }

          listMembers(account.club_id)
            .then((list) => {
              if (!cancelled) setMembers(list);
            })
            .catch(() => {
              /* members list not ready: the board works without assigning */
            });
        } else {
          setTasks([]);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(messageOf(e, "Cannot reach the server."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [account.club_id, account.department_id, account.role, eventId, reloadKey]);

  const canManage =
    event !== null &&
    (account.role === "admin" ||
      (account.role === "department_leader" &&
        account.department_id !== null &&
        account.department_id === event.department_id));

  const isClosed = event !== null && (event.status === "rejected" || event.status === "cancelled");

  const memberName = useCallback(
    (id: string) => members?.find((m) => m.id === id)?.full_name ?? "Member",
    [members],
  );

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return tasks.filter((t) => {
      if (assigneeFilter && !t.assignee_ids.includes(assigneeFilter)) return false;
      if (q) {
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = (t.description ?? "").toLowerCase().includes(q);
        if (!matchTitle && !matchDesc) return false;
      }
      return true;
    });
  }, [tasks, taskSearch, assigneeFilter]);

  const doneCount = useMemo(() => tasks.filter((t) => t.status === "done").length, [tasks]);
  const completionPct = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);

  async function runLifecycleAction(action: EventAction) {
    if (!event) return;
    setLifecycleBusy(true);
    try {
      const updated = await transitionEvent(account.club_id, event.id, action);
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      setConfirmAction(null);
      toast.success(`Event status updated to ${EVENT_STATUS_META[updated.status].label}.`);
    } catch (err) {
      toast.error(messageOf(err, "Could not update the event status."));
    } finally {
      setLifecycleBusy(false);
    }
  }

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setTitleError("Enter a title.");
      return;
    }
    if (trimmed.length > 200) {
      setTitleError("Title must be 200 characters or fewer.");
      return;
    }
    setTitleError("");
    setSaving(true);
    try {
      const task = await createTask(account.club_id, eventId, {
        title: trimmed,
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

  if (loading) {
    return (
      <div className="ev-page">
        <p role="status" className="ev-subtitle">
          Loading the event…
        </p>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="ev-page">
        <p role="alert">{error || "Event not found."}</p>
        <div className="ev-actions">
          {eventId && (
            <Button size="sm" variant="secondary" onClick={loadWorkspace}>
              Retry
            </Button>
          )}
          <Link className="ev-btn" to={`/${account.club_id}/events`}>
            ← Back to events
          </Link>
        </div>
      </div>
    );
  }

  const listColumns: TableColumn<TaskRow>[] = [
    { key: "title", header: "Task", cell: (t) => <strong>{t.title}</strong> },
    {
      key: "status",
      header: "Status",
      cell: (t) => <StatusBadge kind="task" status={t.status} />,
    },
    {
      key: "assignees",
      header: "Assignees",
      cell: (t) =>
        t.assignee_ids.length === 0
          ? "Unassigned"
          : members
            ? t.assignee_ids.map(memberName).join(", ")
            : `${t.assignee_ids.length} assigned`,
    },
    ...(canManage && !isClosed
      ? [
          {
            key: "update",
            header: "Update status",
            align: "end" as const,
            cell: (t: TaskRow) => (
              <Select
                label="Status"
                options={STATUS_OPTIONS}
                value={t.status}
                disabled={busyTaskId === t.id}
                onChange={(e) => changeStatus(t, e.target.value as TaskStatus)}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="ev-page">
      <div>
        <Link className="ev-back-link" to={`/${account.club_id}/events`}>
          ← Back to events
        </Link>
      </div>

      <header className="ev-header">
        <div className="ev-header__row">
          <h1 className="ev-title">{event.title}</h1>
          <div className="ev-actions">
            {account.role === "admin" && event.status === "suggested" && (
              <>
                <Button size="sm" loading={lifecycleBusy} onClick={() => runLifecycleAction("approve")}>
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={lifecycleBusy}
                  onClick={() => setConfirmAction("reject")}
                >
                  Reject
                </Button>
              </>
            )}
            {canManage && event.status === "approved" && (
              <>
                <Button size="sm" loading={lifecycleBusy} onClick={() => runLifecycleAction("start")}>
                  Start event
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={lifecycleBusy}
                  onClick={() => setConfirmAction("cancel")}
                >
                  Cancel event
                </Button>
              </>
            )}
            {canManage && event.status === "in_progress" && (
              <>
                <Button size="sm" loading={lifecycleBusy} onClick={() => runLifecycleAction("finish")}>
                  Finish event
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={lifecycleBusy}
                  onClick={() => setConfirmAction("cancel")}
                >
                  Cancel event
                </Button>
              </>
            )}
            {canManage && !isClosed && (
              <Button onClick={() => setAdding(true)}>+ Create task</Button>
            )}
          </div>
        </div>
        {event.description && <p className="ev-subtitle">{event.description}</p>}
      </header>

      <section className="ev-summary-banner" aria-label="Event summary">
        <div className="ev-summary-banner__id">
          <span className="ev-summary-banner__eyebrow">Event workspace</span>
          <h2 className="ev-summary-banner__title">
            <DepartmentCell event={event} />
          </h2>
          <span className="ev-summary-banner__sub">
            {formatDate(event.start_time)} – {formatDate(event.end_time)}
            {event.requested_budget !== undefined &&
              ` · Budget: ${Number(event.requested_budget).toFixed(2)}`}
          </span>
        </div>

        {canManage && (
          <div className="ev-summary-banner__progress">
            <div className="ev-progress-meta">
              <span>
                {doneCount} of {tasks.length} tasks complete
              </span>
              <span className="ev-progress-pct">{completionPct}%</span>
            </div>
            <div className="ev-progress-track">
              <div className="ev-progress-fill" style={{ width: `${completionPct}%` }} />
            </div>
          </div>
        )}

        <div>
          <StatusBadge kind="event" status={event.status} />
        </div>
      </section>

      {!canManage && (
        <div className="ev-notice">
          <span>
            Only an Admin or the organizing Department Leader can manage the tasks of this event.
          </span>
        </div>
      )}

      {canManage && isClosed && (
        <div className="ev-notice">
          <span>
            Tasks cannot be added or modified because this event is{" "}
            {EVENT_STATUS_META[event.status].label.toLowerCase()}.
          </span>
        </div>
      )}

      {canManage && !isClosed && members === null && (
        <p className="ev-subtitle">
          Assigning members will be available when the club members list is ready.
        </p>
      )}

      {canManage && tasksError && <p role="alert">{tasksError}</p>}

      {canManage && !tasksError && (
        <>
          <nav className="ev-tabs" aria-label="Task views">
            <button
              type="button"
              className={`ev-tab ${viewMode === "board" ? "is-active" : ""}`}
              onClick={() => setViewMode("board")}
            >
              Board
            </button>
            <button
              type="button"
              className={`ev-tab ${viewMode === "list" ? "is-active" : ""}`}
              onClick={() => setViewMode("list")}
            >
              List <span className="ev-tab__count">{tasks.length}</span>
            </button>
          </nav>

          <div className="ev-toolbar">
            <label className="ev-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                className="ev-search__input"
                placeholder="Search tasks"
                aria-label="Search tasks"
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
              />
            </label>

            {members && members.length > 0 && (
              <div className="ev-filters">
                <select
                  className="ev-filter-select"
                  aria-label="Filter by assignee"
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                >
                  <option value="">All assignees</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {viewMode === "board" ? (
            <div className="ev-kanban">
              {TASK_STATUSES.map((status) => {
                const column = filteredTasks.filter((t) => t.status === status);
                return (
                  <section
                    key={status}
                    className="ev-kanban__col"
                    aria-label={TASK_STATUS_META[status].label}
                  >
                    <div className="ev-kanban__col-head">
                      <span className="ev-kanban__col-title">
                        <StatusBadge kind="task" status={status} />
                        <span className="ev-kanban__count">{column.length}</span>
                      </span>
                    </div>

                    {column.length === 0 && <p className="ev-subtitle">No tasks here.</p>}

                    <ul className="ev-kanban__list">
                      {column.map((task) => {
                        const assignedIds = task.assignee_ids;
                        const available = (members ?? [])
                          .filter((m) => !assignedIds.includes(m.id))
                          .map((m) => ({ value: m.id, label: m.full_name }));

                        return (
                          <li key={task.id} className="ev-task-card">
                            <h3 className="ev-task-card__title">{task.title}</h3>
                            {task.description && (
                              <p className="ev-task-card__desc">{task.description}</p>
                            )}

                            <div className="ev-task-card__assignees">
                              {assignedIds.length === 0 ? (
                                <span className="ev-subtitle">Unassigned</span>
                              ) : (
                                assignedIds.map((id) => {
                                  const name = memberName(id);
                                  return (
                                    <span
                                      key={id}
                                      className="ev-avatar"
                                      title={name}
                                    >
                                      {members ? initialsOf(name) : "•"}
                                    </span>
                                  );
                                })
                              )}
                            </div>

                            {!isClosed && (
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

                    {!isClosed && status === "not_started" && (
                      <button
                        type="button"
                        className="ev-kanban__add-btn"
                        onClick={() => setAdding(true)}
                      >
                        + Add task
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="ev-table-card">
              <Table
                caption="Event tasks"
                hideCaption
                columns={listColumns}
                rows={filteredTasks}
                getRowKey={(t) => t.id}
                emptyMessage="No tasks match your filters."
              />
            </div>
          )}
        </>
      )}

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

      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={confirmAction === "reject" ? "Reject this event?" : "Cancel this event?"}
        description={
          confirmAction === "reject"
            ? `${event.title} will be marked as rejected.`
            : `${event.title} will be marked as cancelled.`
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmAction(null)}>
              Keep event
            </Button>
            <Button
              variant="danger"
              loading={lifecycleBusy}
              onClick={() => confirmAction && runLifecycleAction(confirmAction)}
            >
              {confirmAction === "reject" ? "Reject event" : "Cancel event"}
            </Button>
          </>
        }
      >
        This action cannot be undone.
      </Modal>
    </div>
  );
}
