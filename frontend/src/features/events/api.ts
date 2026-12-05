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

/**
 * TEMPORARY: there is no real login yet (P1-02 / P1-03 / P4-03).
 * Replace this with the real Supabase access token when login exists.
 */
export function getAccessToken(): string {
  return "";
}

export async function listEvents(clubId: string, from: Date, to: Date): Promise<EventRow[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const res = await fetch(`${API_URL}/clubs/${clubId}/events?${params}`, {
    headers: { Authorization: `Bearer ${getAccessToken()}` },
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = (body as { detail?: unknown } | null)?.detail;
    throw new Error(typeof detail === "string" ? detail : "Could not load events.");
  }
  return body as EventRow[];
}