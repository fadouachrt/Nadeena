import type { ReactNode } from "react";
import { EVENT_STATUS_META, TASK_STATUS_META } from "./statuses";
import type { EventStatus, StatusMeta, TaskStatus } from "./statuses";

type StatusBadgeBaseProps = {
  /** Replaces the default English label (use it for translated text). */
  label?: ReactNode;
  className?: string;
};

export type StatusBadgeProps = StatusBadgeBaseProps &
  (
    | { /** An event_status value. */ kind: "event"; status: EventStatus }
    | { /** A task_status value. */ kind: "task"; status: TaskStatus }
  );

/** Fallback for a value the UI does not know yet (for example a new enum value). */
function fallbackMeta(status: string): StatusMeta {
  return { label: status.replace(/_/g, " "), tone: "neutral" };
}

/**
 * Coloured pill showing the status of an event or a task. The text label
 * always carries the meaning; the colour only reinforces it.
 *
 * Example:
 *   <StatusBadge kind="event" status="approved" />
 *   <StatusBadge kind="task" status="in_progress" />
 */
export function StatusBadge(props: StatusBadgeProps) {
  const { label, className } = props;
  const table: Record<string, StatusMeta> = props.kind === "event" ? EVENT_STATUS_META : TASK_STATUS_META;
  const meta = table[props.status] ?? fallbackMeta(props.status);

  return (
    <span className={["ui-badge", `ui-badge--${meta.tone}`, className ?? ""].filter(Boolean).join(" ")}>
      {label ?? meta.label}
    </span>
  );
}

export default StatusBadge;
