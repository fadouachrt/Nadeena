import type { EventStatus } from "../../shared/ui/statuses";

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

export function listEvents(clubId: string, from: Date, to: Date): Promise<EventRow[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  return request<EventRow[]>(`/clubs/${clubId}/events?${params}`);
}

/** P2-03: a Leader suggests an event (status becomes "suggested"). */
export function suggestEvent(clubId: string, event: NewEvent): Promise<EventRow> {
  return request<EventRow>(`/clubs/${clubId}/events`, {
    method: "POST",
    body: JSON.stringify(event),
  });
}

/** P2-04: an Admin approves or rejects a suggested event. */
export function reviewEvent(
  clubId: string,
  eventId: string,
  action: "approve" | "reject",
): Promise<EventRow> {
  return request<EventRow>(`/clubs/${clubId}/events/${eventId}/${action}`, { method: "POST" });
}