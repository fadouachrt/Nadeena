/**
 * Status and role values of the database, copied from the migrations
 * (supabase/migrations/001_create_types.sql). If an enum changes there,
 * change it here too. The labels and colours follow the approved design.
 */

/** Colour family of a badge (see the --ui-tone-* tokens). */
export type BadgeTone = "neutral" | "info" | "accent" | "success" | "warning" | "danger";

export interface StatusMeta {
  /** Default English label. Pages can override it with the `label` prop (translations). */
  label: string;
  tone: BadgeTone;
}

/** event_status enum */
export const EVENT_STATUSES = [
  "suggested",
  "approved",
  "rejected",
  "in_progress",
  "finished",
  "cancelled",
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_STATUS_META: Record<EventStatus, StatusMeta> = {
  suggested: { label: "Suggested", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  in_progress: { label: "In progress", tone: "accent" },
  finished: { label: "Finished", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/**
 * task_status enum. The design names the columns "To Do / In Progress / Completed"
 * (and shows a fourth, "Under Review", which does not exist in the database).
 */
export const TASK_STATUSES = ["not_started", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_META: Record<TaskStatus, StatusMeta> = {
  not_started: { label: "To Do", tone: "neutral" },
  in_progress: { label: "In Progress", tone: "accent" },
  done: { label: "Completed", tone: "success" },
};

/** Roles shown in the member list: account_role values plus "member" (no account). */
export const ROLE_BADGES = ["admin", "department_leader", "member"] as const;
export type RoleBadge = (typeof ROLE_BADGES)[number];

export const ROLE_BADGE_META: Record<RoleBadge, StatusMeta> = {
  admin: { label: "Admin", tone: "accent" },
  department_leader: { label: "Department leader", tone: "accent" },
  member: { label: "Member", tone: "neutral" },
};
