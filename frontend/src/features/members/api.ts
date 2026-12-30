import { loadStoredAuth } from "../../app/session";
import type { ClubPosition, Role } from "../../app/session";
import type { Invitation, Member, MemberRole } from "./types";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

/** Member as returned by the backend directory endpoints. */
export interface MemberRow {
  id: string;
  club_id: string;
  department_id: string | null;
  department_name: string | null;
  account_id: string | null;
  full_name: string;
  email: string | null;
  role: MemberRole;
  position: string | null;
  joined_at: string;
}

/** Envelope returned by GET /clubs/{club_id}/members. */
export interface MemberListRow {
  items: MemberRow[];
  total: number;
  limit: number;
  offset: number;
}

/** One page of members in UI shape, with the matching total. */
export interface MemberPage {
  items: Member[];
  total: number;
  limit: number;
  offset: number;
}

/** Filters and slicing for the members list request. */
export interface MemberListParams {
  search?: string;
  departmentId?: string;
  role?: MemberRole;
  limit?: number;
  offset?: number;
}

/** Error returned by the members API, with the HTTP status kept for UI handling. */
export class MemberApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MemberApiError";
    this.status = status;
  }
}

const POSITION_LABELS: Record<string, string> = {
  president: "President / Admin",
  vice_president: "Vice President",
  general_secretary: "General Secretary",
  department_leader: "Department Leader",
  co_manager: "Co-manager",
};

const ROLE_LABELS: Record<MemberRole, string> = {
  admin: "Admin",
  department_leader: "Department Leader",
  member: "Member",
};

const joinedAtFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/** Format an ISO date (YYYY-MM-DD) as e.g. "Aug 24, 2025", without timezone drift. */
function formatJoinedAt(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? isoDate : joinedAtFormatter.format(date);
}

/** Display label for a member: position when known, otherwise effective role. */
function toRoleLabel(row: MemberRow): string {
  if (row.position) {
    return POSITION_LABELS[row.position] ?? row.position;
  }
  return ROLE_LABELS[row.role];
}

/** Map a backend row to the UI member shape. */
export function toMember(row: MemberRow): Member {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    department: row.department_name,
    role: toRoleLabel(row),
    joinedAt: formatJoinedAt(row.joined_at),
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
    throw new MemberApiError(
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
    throw new MemberApiError(
      0,
      "Cannot reach the server. Check your connection.",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new MemberApiError(response.status, readError(body));
  }
  return body as T;
}

/** File format of a members export. */
export type MemberExportFormat = "csv" | "pdf";

/** A downloaded export file and its suggested filename. */
export interface MemberExport {
  blob: Blob;
  filename: string;
}

function listSearchParams(params: MemberListParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  const search = params.search?.trim();
  if (search) {
    searchParams.set("search", search);
  }
  if (params.departmentId) {
    searchParams.set("department_id", params.departmentId);
  }
  if (params.role) {
    searchParams.set("role", params.role);
  }
  if (params.limit !== undefined) {
    searchParams.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    searchParams.set("offset", String(params.offset));
  }
  return searchParams;
}

async function requestFile(path: string): Promise<MemberExport> {
  const token = getAccessToken();
  if (!token) {
    throw new MemberApiError(401, "Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new MemberApiError(0, "Cannot reach the server. Check your connection.");
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new MemberApiError(response.status, readError(body));
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const filename = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? null;
  return { blob: await response.blob(), filename: filename ?? "" };
}

/** List one page of members in a club, optionally filtered and sliced server-side. */
export async function listMembers(
  clubId: string,
  params: MemberListParams = {},
): Promise<MemberPage> {
  const searchParams = listSearchParams(params);
  const suffix = searchParams.size > 0 ? `?${searchParams.toString()}` : "";
  const page = await request<MemberListRow>(
    `/clubs/${encodeURIComponent(clubId)}/members${suffix}`,
  );
  return {
    items: page.items.map(toMember),
    total: page.total,
    limit: page.limit,
    offset: page.offset,
  };
}

/** Export the members matching the filters as a CSV or PDF download. */
export async function exportMembers(
  clubId: string,
  params: MemberListParams & { format: MemberExportFormat },
): Promise<MemberExport> {
  const searchParams = listSearchParams(params);
  searchParams.set("format", params.format);
  const result = await requestFile(
    `/clubs/${encodeURIComponent(clubId)}/members/export?${searchParams.toString()}`,
  );
  const fallback = `members-${new Date().toISOString().slice(0, 10)}.${params.format}`;
  return { blob: result.blob, filename: result.filename || fallback };
}

/** Delete a member from a club (Admin only; 409 when the member has an account or task assignments). */
export async function deleteMember(clubId: string, memberId: string): Promise<void> {
  await request<void>(
    `/clubs/${encodeURIComponent(clubId)}/members/${encodeURIComponent(memberId)}`,
    { method: "DELETE" },
  );
}

/** Load one member in a club (404 when missing or outside the caller's scope). */
export async function getMember(clubId: string, memberId: string): Promise<Member> {
  const row = await request<MemberRow>(
    `/clubs/${encodeURIComponent(clubId)}/members/${encodeURIComponent(memberId)}`,
  );
  return toMember(row);
}

/** Body sent to POST /clubs/{club_id}/invites. */
export interface CreateInvitePayload {
  target_role: Role;
  target_position: ClubPosition;
  department_id: string | null;
  expires_in_hours: number;
}

/** Result of POST /clubs/{club_id}/invites, including the one-time link. */
export interface CreateInviteResponse {
  invite_id: string;
  club_id: string;
  invite_url: string;
  invite_code: string;
  target_role: Role;
  target_position: ClubPosition;
  department_id: string | null;
  expires_at: string;
}

/** Create a single-use invite link for a club (Admin only; 403 otherwise). */
export async function createInvite(
  clubId: string,
  payload: CreateInvitePayload,
): Promise<CreateInviteResponse> {
  return request<CreateInviteResponse>(
    `/clubs/${encodeURIComponent(clubId)}/invites`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

/** Pending invite as returned by GET /clubs/{club_id}/invites. */
export interface InvitationRow {
  invite_id: string;
  invite_code: string;
  target_role: Role;
  target_position: ClubPosition;
  department_id: string | null;
  department_name: string | null;
  created_by_account_id: string | null;
  created_by_name: string | null;
  created_at: string;
  expires_at: string;
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Format an ISO date-time for the invitations tab, tolerating bad input. */
function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormatter.format(date);
}

/** Map a backend pending invite row to its UI shape. */
function toInvitation(row: InvitationRow): Invitation {
  return {
    id: row.invite_id,
    code: row.invite_code,
    role: POSITION_LABELS[row.target_position] ?? row.target_position,
    department: row.department_name,
    createdBy: row.created_by_name,
    createdAt: formatDateTime(row.created_at),
    expiresAt: formatDateTime(row.expires_at),
  };
}

/** List the club's pending invites, newest first (Admin only; 403 otherwise). */
export async function listPendingInvites(clubId: string): Promise<Invitation[]> {
  const rows = await request<InvitationRow[]>(
    `/clubs/${encodeURIComponent(clubId)}/invites`,
  );
  return rows.map(toInvitation);
}

/** Revoke a pending invite so its link stops working (Admin only; 409 when no longer pending). */
export async function revokeInvite(clubId: string, inviteId: string): Promise<void> {
  await request<void>(
    `/clubs/${encodeURIComponent(clubId)}/invites/${encodeURIComponent(inviteId)}`,
    { method: "DELETE" },
  );
}
