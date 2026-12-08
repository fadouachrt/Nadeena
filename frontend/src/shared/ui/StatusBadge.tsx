import type { ReactNode } from "react";
import { EVENT_STATUS_META, ROLE_BADGE_META, TASK_STATUS_META } from "./statuses";
import type { EventStatus, RoleBadge, StatusMeta, TaskStatus } from "./statuses";

type StatusBadgeBaseProps = {
  /** Replaces the default English label (use it for translated text). */
  label?: ReactNode;
  className?: string;
};

export type StatusBadgeProps = StatusBadgeBaseProps &
  (
    | { /** An event_status value. */ kind: "event"; status: EventStatus }
    | { /** A task_status value. */ kind: "task"; status: TaskStatus }
    | { /** A role: account_role value or "member". */ kind: "role"; status: RoleBadge }
  );

/** Fallback for a value the UI does not know yet (for example a new enum value). */
function fallbackMeta(status: string): StatusMeta {
  return { label: status.replace(/_/g, " "), tone: "neutral" };
}

/**
 * Small coloured badge showing the status of an event or a task, or a role. The text
 * label always carries the meaning; the colour only reinforces it.
 *
 * Example:
 *   <StatusBadge kind="event" status="approved" />
 *   <StatusBadge kind="task" status="in_progress" />
 *   <StatusBadge kind="role" status="department_leader" />
 */
export function StatusBadge(props: StatusBadgeProps) {
  const { label, className } = props;
  const tables: Record<StatusBadgeProps["kind"], Record<string, StatusMeta>> = {
    event: EVENT_STATUS_META,
    task: TASK_STATUS_META,
    role: ROLE_BADGE_META,
  };
  const meta = tables[props.kind][props.status] ?? fallbackMeta(props.status);

  return (
    <span className={["ui-badge", `ui-badge--${meta.tone}`, className ?? ""].filter(Boolean).join(" ")}>
      {label ?? meta.label}
    </span>
  );
}

export default StatusBadge;
