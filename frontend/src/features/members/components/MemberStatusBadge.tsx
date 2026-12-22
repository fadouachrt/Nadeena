import type { MemberStatus } from "../types";

export interface MemberStatusBadgeProps {
  status: MemberStatus;
}

/** Tone class from the shared badge stylesheet (see shared/ui badge.css). */
const STATUS_META: Record<MemberStatus, { label: string; toneClass: string }> = {
  active: { label: "Active", toneClass: "ui-badge--success" },
};

/**
 * Local status pill for a member (the shared StatusBadge only knows event and
 * task statuses). It reuses the shared `ui-badge` classes and tone tokens.
 */
export function MemberStatusBadge({ status }: MemberStatusBadgeProps) {
  const meta = STATUS_META[status];

  return <span className={["ui-badge", meta.toneClass].join(" ")}>{meta.label}</span>;
}

export default MemberStatusBadge;
