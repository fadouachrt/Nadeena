import { loadStoredAuth } from "../../app/session";
import type { Department } from "./types";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

/** Department as returned by the backend CRUD endpoints. */
export interface DepartmentRow {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  calendar_color: string;
  created_at: string;
}

/** Body of POST /clubs/{club_id}/departments. */
export interface DepartmentPayload {
  name: string;
  description: string | null;
  calendar_color: string;
}

/** Error returned by the department API, with the HTTP status kept for UI handling. */
export class DepartmentApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "DepartmentApiError";
    this.status = status;
  }
}

/** Map a backend row to the UI department shape. */
export function toDepartment(row: DepartmentRow): Department {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    color: row.calendar_color,
    createdAt: row.created_at,
  };
}

function getAccessToken(): string {
  return loadStoredAuth()?.session.access_token ?? "";
}

/** FastAPI sends { detail: "text" } or { detail: [ { msg: "..." } ] }. */
function readError(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item: unknown) => {
        const message = (item as { msg?: unknown } | null)?.msg;
        return typeof message === "string" ? message : "Invalid value";
      })
      .join(". ");
  }
  return "Something went wrong. Try again.";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    throw new DepartmentApiError(
      401,
      "Your session has expired. Please sign in again.",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  } catch {
    throw new DepartmentApiError(
      0,
      "Cannot reach the server. Check your connection.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new DepartmentApiError(response.status, readError(body));
  }
  return body as T;
}

/** List departments in a club, optionally filtered by department or leader name. */
export async function listDepartments(
  clubId: string,
  search?: string,
): Promise<Department[]> {
  const params = new URLSearchParams();
  const trimmed = search?.trim();
  if (trimmed) {
    params.set("search", trimmed);
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  const rows = await request<DepartmentRow[]>(
    `/clubs/${encodeURIComponent(clubId)}/departments${suffix}`,
  );
  return rows.map(toDepartment);
}

/** Load one department in a club. */
export async function getDepartment(
  clubId: string,
  departmentId: string,
): Promise<Department> {
  const row = await request<DepartmentRow>(
    `/clubs/${encodeURIComponent(clubId)}/departments/${encodeURIComponent(departmentId)}`,
  );
  return toDepartment(row);
}

/** Create a department in a club. */
export async function createDepartment(
  clubId: string,
  payload: DepartmentPayload,
): Promise<Department> {
  const row = await request<DepartmentRow>(
    `/clubs/${encodeURIComponent(clubId)}/departments`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return toDepartment(row);
}

/** Update a department in a club. */
export async function updateDepartment(
  clubId: string,
  departmentId: string,
  payload: DepartmentPayload,
): Promise<Department> {
  const row = await request<DepartmentRow>(
    `/clubs/${encodeURIComponent(clubId)}/departments/${encodeURIComponent(departmentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return toDepartment(row);
}

/** Delete a department in a club (blocked with 409 when still referenced). */
export async function deleteDepartment(
  clubId: string,
  departmentId: string,
): Promise<void> {
  await request<void>(
    `/clubs/${encodeURIComponent(clubId)}/departments/${encodeURIComponent(departmentId)}`,
    { method: "DELETE" },
  );
}
