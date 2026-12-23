import type { MemberStat } from "../types";

export interface MemberStatCardProps {
  stat: MemberStat;
}

function MembersIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 19c.8-2.6 3.2-4 6-4s5.2 1.4 6 4" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16.5 15.2c2 .3 3.6 1.6 4.3 3.8" />
    </svg>
  );
}

/** One summary tile above the directory (label, value, detail line, icon). */
export function MemberStatCard({ stat }: MemberStatCardProps) {
  return (
    <div className="rounded-ui-lg border border-ui-border bg-ui-surface p-5 shadow-ui-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ui-text-muted">{stat.label}</p>
        <span className="shrink-0 text-ui-primary">
          <MembersIcon />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-ui-text">{stat.value}</p>
      <p className="mt-2 text-sm text-ui-text-muted">{stat.detail}</p>
    </div>
  );
}

export default MemberStatCard;
