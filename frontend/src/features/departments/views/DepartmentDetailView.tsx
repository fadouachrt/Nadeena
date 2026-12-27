import { Button } from "../../../shared/ui";
import { DepartmentMembersCard } from "../components/DepartmentMembersCard";
import { DepartmentStat } from "../components/DepartmentStat";
import type { Department } from "../types";
import type { Member } from "../../members/types";

export interface DepartmentDetailViewProps {
  departmentId: string | undefined;
  department: Department | null;
  loading: boolean;
  notFound: boolean;
  error: string;
  /** Admins see edit/delete actions; Leaders see a read-only page. */
  canManage: boolean;
  previewMembers: readonly Member[];
  previewTotal: number;
  previewLoading: boolean;
  previewError: string;
  onRetryPreview: () => void;
  onViewAllMembers: () => void;
  onBackToDepartments: () => void;
  onRetry: () => void;
  onEditDepartment: () => void;
  onDeleteDepartment: () => void;
}

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="8.5" cy="9" r="1" fill="currentColor" />
      <circle cx="15.5" cy="9" r="1" fill="currentColor" />
      <circle cx="10" cy="15.5" r="1" fill="currentColor" />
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

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** Department detail screen backed by the backend API. */
export function DepartmentDetailView({
  departmentId,
  department,
  loading,
  notFound,
  error,
  canManage,
  previewMembers,
  previewTotal,
  previewLoading,
  previewError,
  onRetryPreview,
  onViewAllMembers,
  onBackToDepartments,
  onRetry,
  onEditDepartment,
  onDeleteDepartment,
}: DepartmentDetailViewProps) {
  if (loading) {
    return (
      <p role="status" className="mx-auto w-full max-w-3xl py-12 text-center text-sm text-ui-text-muted">
        Loading department…
      </p>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <section className="rounded-ui-lg border border-ui-border bg-ui-surface p-8 text-center shadow-ui-sm sm:p-12">
          <h1 className="text-3xl font-bold tracking-tight text-ui-text">Could not load department</h1>
          <p role="alert" className="mx-auto mt-3 max-w-md text-base leading-7 text-ui-text-muted">
            {error}
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Button onClick={onRetry}>Try again</Button>
            <Button variant="secondary" onClick={onBackToDepartments}>
              {canManage ? "Back to departments" : "Back to dashboard"}
            </Button>
          </div>
        </section>
      </div>
    );
  }

  if (notFound || !department) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <section className="rounded-ui-lg border border-ui-border bg-ui-surface p-8 text-center shadow-ui-sm sm:p-12">
          <h1 className="mt-6 text-3xl font-bold tracking-tight text-ui-text">Department not found</h1>
          <p className="mx-auto mt-3 max-w-md text-base leading-7 text-ui-text-muted">
            No department matches <span className="font-semibold text-ui-text">{departmentId ?? "this id"}</span>.
          </p>
          <div className="mt-8 flex justify-center">
            <Button size="lg" onClick={onBackToDepartments}>
              <span className="inline-flex items-center gap-2">
                <ArrowLeftIcon />
                {canManage ? "Back to departments" : "Back to dashboard"}
              </span>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm">
        <div className="h-1.5 w-full" style={{ backgroundColor: department.color }} aria-hidden="true" />
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-ui-tone-info-bg opacity-60" aria-hidden="true" />

        <div className="relative space-y-6 p-6 sm:p-10">
          <Button variant="ghost" size="sm" onClick={onBackToDepartments} className="-ml-2 text-ui-primary">
            <span className="inline-flex items-center gap-2">
              <ArrowLeftIcon />
              {canManage ? "All departments" : "Back to dashboard"}
            </span>
          </Button>

          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl space-y-4">
              <span className="inline-flex items-center gap-2 rounded-ui-sm border border-ui-border bg-ui-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ui-primary shadow-ui-sm">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: department.color }} aria-hidden="true" />
                Department overview
              </span>

              <h1 className="text-4xl font-bold tracking-tight text-ui-text sm:text-5xl">{department.name}</h1>
              <p className="text-base leading-7 text-ui-text-muted">
                {department.description || "No description yet."}
              </p>
            </div>

            {canManage ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button size="lg" onClick={onEditDepartment} className="shadow-ui-sm">
                  Edit department
                </Button>
                <Button size="lg" variant="danger" onClick={onDeleteDepartment}>
                  Delete department
                </Button>
              </div>
            ) : (
              <span className="inline-flex items-center rounded-ui-sm border border-ui-border bg-ui-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ui-text-muted">
                Read-only view
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DepartmentStat
          label="Calendar color"
          value={<span className="inline-flex items-center gap-2">{department.color}<span className="h-4 w-4 rounded-full ring-1 ring-ui-border" style={{ backgroundColor: department.color }} aria-hidden="true" /></span>}
          icon={<PaletteIcon />}
        />
        <DepartmentStat label="Created" value={formatDate(department.createdAt)} icon={<CalendarIcon />} />
      </div>

      <DepartmentMembersCard
        departmentName={department.name}
        members={previewMembers}
        total={previewTotal}
        loading={previewLoading}
        error={previewError}
        onRetry={onRetryPreview}
        onViewAllMembers={onViewAllMembers}
      />

      <div className="rounded-ui-lg border border-ui-border bg-ui-tone-info-bg px-5 py-4 text-sm leading-6 text-ui-tone-info-fg">
        Department events will appear here once that API is connected.
      </div>
    </div>
  );
}

export default DepartmentDetailView;
