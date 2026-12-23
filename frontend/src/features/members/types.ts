/** UI shapes for the members screen, mapped from the backend responses. */

/** Effective role of a member, as returned by the backend. */
export type MemberRole = "admin" | "department_leader" | "member";

/** One row of the members directory, in display-ready form. */
export interface Member {
  id: string;
  fullName: string;
  email: string | null;
  /** Department name, or null when the member has no department. */
  department: string | null;
  /** Display label derived from the member's position/role (see api.ts). */
  role: string;
  /** Preformatted joining date (for example "Aug 24, 2025"). */
  joinedAt: string;
}

/** Ids of the directory tabs above the table. */
export type MemberTabId = "all" | "invitations";

/** One tab in the tab bar. `count` is omitted when no count is available. */
export interface MemberTab {
  id: MemberTabId;
  label: string;
  count?: number;
}
