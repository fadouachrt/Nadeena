/**
 * Status values of the database, copied from the migrations
 * (supabase/migrations/001_create_types.sql). If an enum changes there,
 * change it here too.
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
  approved: { label: "Approved", tone: "info" },
  rejected: { label: "Rejected", tone: "danger" },
  in_progress: { label: "In progress", tone: "accent" },
  finished: { label: "Finished", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** task_status enum */
export const TASK_STATUSES = ["not_started", "in_progress", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_META: Record<TaskStatus, StatusMeta> = {
  not_started: { label: "Not started", tone: "neutral" },
  in_progress: { label: "In progress", tone: "accent" },
  done: { label: "Done", tone: "success" },
};
