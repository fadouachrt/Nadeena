import { Button, StatusBadge } from "../../../shared/ui";
import type { DepartmentEvent } from "../types";

export interface DepartmentEventRowProps {
  event: DepartmentEvent;
  onView: (eventId: string) => void;
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </svg>
  );
}

/** One event row on the department detail page. */
export function DepartmentEventRow({ event, onView }: DepartmentEventRowProps) {
  return (
    <li className="flex flex-col gap-4 rounded-ui-md border border-ui-border bg-ui-surface p-4 transition hover:border-ui-primary sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-ui-md bg-ui-surface-2 text-ui-primary" aria-hidden="true">
          <CalendarIcon />
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-ui-text">{event.title}</p>
          <p className="mt-1 text-sm text-ui-text-muted">
            {event.date} · {event.location}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        <StatusBadge kind="event" status={event.status} />
        <Button variant="ghost" size="sm" onClick={() => onView(event.id)} className="text-ui-primary">
          View
        </Button>
      </div>
    </li>
  );
}

export default DepartmentEventRow;
