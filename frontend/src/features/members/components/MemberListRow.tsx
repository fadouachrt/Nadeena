import type { Member } from "../types";
import { MemberActionsMenu } from "./MemberActionsMenu";

export interface MemberListRowProps {
  member: Member;
  showActions: boolean;
  onDeleteMember: (member: Member) => void;
}

function initials(fullName: string): string {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Mobile list row: the table's fields stacked into one line per member
 * (avatar, name/email, department • role • joined, actions).
 */
export function MemberListRow({ member, showActions, onDeleteMember }: MemberListRowProps) {
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ui-tone-accent-bg text-sm font-semibold text-ui-tone-accent-fg"
        aria-hidden="true"
      >
        {initials(member.fullName)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ui-text">{member.fullName}</p>
        {member.email && (
          <p className="truncate text-xs text-ui-text-muted">{member.email}</p>
        )}
        <p className="mt-0.5 truncate text-xs text-ui-text-muted">
          {[member.department ?? "No department", member.role, member.joinedAt].join(" · ")}
        </p>
      </div>

      {showActions && <MemberActionsMenu member={member} onDelete={onDeleteMember} />}
    </li>
  );
}

export default MemberListRow;
