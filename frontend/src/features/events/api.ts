import type { EventStatus, TaskStatus } from "../../shared/ui/statuses";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

/** One event as returned by GET /clubs/{club_id}/events. */
export interface EventRow {
  id: string;
  club_id: string;
  department_id: string | null;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  status: EventStatus;
  /** Missing unless the viewer is an Admin or the organizing Leader. */
  requested_budget?: number | string;
  department_name: string | null;
  department_color: string | null;
}

/** Body of POST /clubs/{club_id}/events (P2-03). */
export interface NewEvent {
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  requested_budget: number;
  department_id: string;
}

/**
 * TEMPORARY: there is no real login yet (P1-02 / P1-03).
 * Replace this with the real Supabase access token when login exists.
 */
export function getAccessToken(): string {
  return "";
}

/** FastAPI sends { detail: "text" } or { detail: [ { msg: "..." } ] }. */
function readError(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d: { msg?: string }) => d.msg ?? "Invalid value").join(". ");
  }
  return "Something went wrong. Try again.";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getAccessToken()}`,
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection.");
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new Error(readError(body));
  return body as T;
}

export type EventAction = "approve" | "reject" | "start" | "finish" | "cancel";

export interface ListEventsOptions {
  from?: Date;
  to?: Date;
  status?: EventStatus;
}

export function listEvents(clubId: string, options: ListEventsOptions = {}): Promise<EventRow[]> {
  const params = new URLSearchParams();
  if (options.from) params.set("from", options.from.toISOString());
  if (options.to) params.set("to", options.to.toISOString());
  if (options.status) params.set("status", options.status);
  const query = params.toString();
  return request<EventRow[]>(`/clubs/${clubId}/events${query ? `?${query}` : ""}`);
}

/** P2-03: a Leader suggests an event (status becomes "suggested"). */
export function suggestEvent(clubId: string, event: NewEvent): Promise<EventRow> {
  return request<EventRow>(`/clubs/${clubId}/events`, {
    method: "POST",
    body: JSON.stringify(event),
  });
}

/** P2-02 / P2-04: execute an event lifecycle transition. */
export function transitionEvent(
  clubId: string,
  eventId: string,
  action: EventAction,
): Promise<EventDetail> {
  return request<EventDetail>(`/clubs/${clubId}/events/${eventId}/${action}`, { method: "POST" });
}

/** P2-04: an Admin approves or rejects a suggested event. */
export function reviewEvent(
  clubId: string,
  eventId: string,
  action: "approve" | "reject",
): Promise<EventDetail> {
  return transitionEvent(clubId, eventId, action);
}

// ---------- P2-07: event workspace and task board ----------

/** One event as returned by GET /clubs/{club_id}/events/{event_id}. */
export type EventDetail = EventRow;

export interface TaskRow {
  id: string;
  club_id: string;
  event_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  created_at: string;
  /** Roster member ids assigned to the task. */
  assignee_ids: string[];
}

export interface Member {
  id: string;
  full_name: string;
}

export function getEvent(clubId: string, eventId: string): Promise<EventDetail> {
  return request<EventDetail>(`/clubs/${clubId}/events/${eventId}`);
}

export function listTasks(clubId: string, eventId: string): Promise<TaskRow[]> {
  return request<TaskRow[]>(`/clubs/${clubId}/events/${eventId}/tasks`);
}

export async function createTask(
  clubId: string,
  eventId: string,
  task: { title: string; description: string | null },
): Promise<TaskRow> {
  const created = await request<TaskRow>(
    `/clubs/${clubId}/events/${eventId}/tasks`,
    { method: "POST", body: JSON.stringify(task) },
  );
  return { ...created, assignee_ids: created.assignee_ids ?? [] };
}

export function assignMember(
  clubId: string,
  eventId: string,
  taskId: string,
  memberId: string,
): Promise<unknown> {
  return request<unknown>(`/clubs/${clubId}/events/${eventId}/tasks/${taskId}/assignees`, {
    method: "POST",
    body: JSON.stringify({ member_id: memberId }),
  });
}

export function setTaskStatus(
  clubId: string,
  eventId: string,
  taskId: string,
  status: TaskStatus,
): Promise<Omit<TaskRow, "assignee_ids">> {
  return request<Omit<TaskRow, "assignee_ids">>(
    `/clubs/${clubId}/events/${eventId}/tasks/${taskId}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) },
  );
}

/**
 * ASSUMPTION: Person 1's members list (P1-06) will be served at
 * GET /clubs/{club_id}/members and return [{ id, full_name, ... }].
 * Until it exists, the board still works but cannot assign members.
 */
export function listMembers(clubId: string): Promise<Member[]> {
  return request<Member[]>(`/clubs/${clubId}/members`);
}