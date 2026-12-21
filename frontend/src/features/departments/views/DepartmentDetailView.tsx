import { Button } from "../../../shared/ui";
import { DepartmentEventRow } from "../components/DepartmentEventRow";
import { DepartmentMemberRow } from "../components/DepartmentMemberRow";
import { DepartmentStat } from "../components/DepartmentStat";
import type { DepartmentDetail } from "../types";

export interface DepartmentDetailViewProps {
  departmentId: string | undefined;
  department: DepartmentDetail | null;
  onBackToDepartments: () => void;
  onAddEvent: () => void;
  onViewAllEvents: () => void;
  onViewEvent: (eventId: string) => void;
  onViewMembers: () => void;
  onViewMember: (memberId: string) => void;
}

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <path d="M16 21v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1" />
      <circle cx="9" cy="7" r="3.2" />
      <path d="M22 21v-1a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a3.2 3.2 0 0 1 0 6.2" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </svg>
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Department detail screen (UI only).
 *
 * Shows dummy department information, events, and members. All actions are
 * passed to the controller.
 */
export function DepartmentDetailView({
  departmentId,
  department,
  onBackToDepartments,
  onAddEvent,
  onViewAllEvents,
  onViewEvent,
  onViewMembers,
  onViewMember,
}: DepartmentDetailViewProps) {
  if (!department) {
    return (
      // AppLayout already adds the page gutters; this component owns only
      // internal spacing.
      <div className="mx-auto w-full max-w-3xl">
        <section className="rounded-ui-lg border border-ui-border bg-ui-surface p-8 text-center shadow-ui-sm sm:p-12">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ui-surface-2 text-ui-primary" aria-hidden="true">
            <UsersIcon />
          </span>
          <h1 className="mt-6 text-3xl font-bold tracking-tight text-ui-text">Department not found</h1>
          <p className="mx-auto mt-3 max-w-md text-base leading-7 text-ui-text-muted">
            No dummy department matches <span className="font-semibold text-ui-text">{departmentId ?? "this id"}</span>.
          </p>
          <div className="mt-8 flex justify-center">
            <Button size="lg" onClick={onBackToDepartments}>
              <span className="inline-flex items-center gap-2">
                <ArrowLeftIcon />
                Back to departments
              </span>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    // AppLayout already adds the page gutters; this component owns only
    // internal spacing.
    <div className="mx-auto w-full max-w-7xl space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm">
        <div className="h-1.5 w-full" style={{ backgroundColor: department.color }} aria-hidden="true" />
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-ui-tone-info-bg opacity-60" aria-hidden="true" />

        <div className="relative space-y-6 p-6 sm:p-10">
          <Button variant="ghost" size="sm" onClick={onBackToDepartments} className="-ml-2 text-ui-primary">
            <span className="inline-flex items-center gap-2">
              <ArrowLeftIcon />
              All departments
            </span>
          </Button>

          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl space-y-4">
              <span className="inline-flex items-center gap-2 rounded-ui-sm border border-ui-border bg-ui-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ui-primary shadow-ui-sm">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: department.color }} aria-hidden="true" />
                Department overview
              </span>

              <h1 className="text-4xl font-bold tracking-tight text-ui-text sm:text-5xl">{department.name}</h1>
              <p className="text-base leading-7 text-ui-text-muted">{department.description}</p>

              <div className="flex flex-wrap gap-2">
                {department.focusAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded-ui-sm bg-ui-tone-accent-bg px-3 py-1.5 text-xs font-semibold text-ui-tone-accent-fg"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" onClick={onAddEvent} className="shadow-ui-sm">
                <span className="inline-flex items-center gap-2">
                  <PlusIcon />
                  Add event
                </span>
              </Button>
              <Button size="lg" variant="secondary" onClick={onViewMembers}>
                <span className="inline-flex items-center gap-2">
                  <UsersIcon />
                  View members
                </span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <DepartmentStat label="Members" value={department.membersCount} icon={<UsersIcon />} />
        <DepartmentStat label="Events" value={department.events.length} icon={<CalendarIcon />} />
        <DepartmentStat label="Focus areas" value={department.focusAreas.length} icon={<PlusIcon />} />
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        {/* Events */}
        <section className="rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-7 lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ui-text">Events</h2>
              <p className="mt-1 text-sm text-ui-text-muted">What this department is working on next.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={onViewAllEvents}>
              See all events
            </Button>
          </div>

          {department.events.length > 0 ? (
            <ul className="mt-6 space-y-3">
              {department.events.map((event) => (
                <DepartmentEventRow key={event.id} event={event} onView={onViewEvent} />
              ))}
            </ul>
          ) : (
            <div className="mt-6 rounded-ui-md border border-ui-border bg-ui-surface-2 px-5 py-8 text-center">
              <p className="text-sm text-ui-text-muted">No events yet for this department.</p>
            </div>
          )}
        </section>

        {/* Side panel */}
        <aside className="space-y-6">
          <section className="rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-7">
            <h2 className="text-2xl font-bold tracking-tight text-ui-text">About</h2>
            <dl className="mt-6 space-y-5">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-ui-text-muted">Leader</dt>
                <dd className="mt-2 flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ui-surface-2 text-xs font-semibold text-ui-text" aria-hidden="true">
                    {initials(department.leaderName)}
                  </span>
                  <span className="text-sm font-semibold text-ui-text">{department.leaderName}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-ui-text-muted">Meeting schedule</dt>
                <dd className="mt-2 text-sm font-semibold text-ui-text">{department.meetingSchedule}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-ui-text-muted">Contact</dt>
                <dd className="mt-2 text-sm font-semibold text-ui-text">{department.email}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-ui-lg border border-ui-border bg-ui-surface p-6 shadow-ui-sm sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-bold tracking-tight text-ui-text">Members</h2>
              <Button variant="ghost" size="sm" onClick={onViewMembers} className="text-ui-primary">
                View all
              </Button>
            </div>
            <ul className="mt-6 space-y-3">
              {department.members.map((member) => (
                <DepartmentMemberRow key={member.id} member={member} onView={onViewMember} />
              ))}
            </ul>
            <p className="mt-4 text-xs text-ui-text-muted">
              Showing {department.members.length} of {department.membersCount} members.
            </p>
          </section>
        </aside>
      </div>

      <div className="rounded-ui-lg border border-ui-border bg-ui-tone-info-bg px-5 py-4 text-sm leading-6 text-ui-tone-info-fg">
        This detail page uses dummy data. Event and member actions are UI-only and currently log to the console.
      </div>
    </div>
  );
}

export default DepartmentDetailView;
