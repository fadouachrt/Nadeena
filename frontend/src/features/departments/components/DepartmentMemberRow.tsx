import { Button } from "../../../shared/ui";
import type { DepartmentMember } from "../types";

export interface DepartmentMemberRowProps {
  member: DepartmentMember;
  onView: (memberId: string) => void;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** One member row on the department detail page. */
export function DepartmentMemberRow({ member, onView }: DepartmentMemberRowProps) {
  return (
    <li className="flex items-center gap-4 rounded-ui-md border border-ui-border bg-ui-surface p-4 transition hover:border-ui-primary">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ui-surface-2 text-xs font-semibold text-ui-text" aria-hidden="true">
        {initials(member.fullName)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ui-text">{member.fullName}</p>
        <p className="mt-0.5 truncate text-xs text-ui-text-muted">{member.position}</p>
      </div>

      <Button variant="ghost" size="sm" onClick={() => onView(member.id)} className="text-ui-primary">
        View
      </Button>
    </li>
  );
}

export default DepartmentMemberRow;
