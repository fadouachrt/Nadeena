import type { Member } from "../types";

export interface MemberActionsButtonProps {
  member: Member;
  onActions: (member: Member) => void;
}

function EllipsisIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

/**
 * Compact "…" button opening a member's actions. Plain button (not the shared
 * Button) so the icon-only square keeps its own padding and hover colours.
 */
export function MemberActionsButton({ member, onActions }: MemberActionsButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onActions(member)}
      aria-label={`Actions for ${member.fullName}`}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-ui-md text-ui-text-muted transition hover:bg-ui-surface-2 hover:text-ui-text"
    >
      <EllipsisIcon />
    </button>
  );
}

export default MemberActionsButton;
