import { Button } from "../../../shared/ui";
import type { Department } from "../types";

export interface DepartmentCardProps {
  department: Department;
  onView: (departmentId: string) => void;
  onEdit: (department: Department) => void;
  onDelete: (department: Department) => void;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

/**
 * A single department card. Presentational only: hover effects are visual,
 * the click calls the controller-provided handler.
 */
export function DepartmentCard({ department, onView, onEdit, onDelete }: DepartmentCardProps) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm transition duration-200 hover:-translate-y-1 hover:border-ui-primary hover:shadow-ui-lg">
      {/* Data-driven accent (department color, not a theme token) */}
      <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: department.color }} aria-hidden="true" />

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <span
            className="grid h-12 w-12 place-items-center rounded-ui-md bg-ui-surface-2 text-base font-bold text-ui-primary ring-1 ring-ui-border transition group-hover:bg-ui-tone-accent-bg group-hover:text-ui-tone-accent-fg"
            aria-hidden="true"
          >
            {initials(department.name)}
          </span>
          <span className="rounded-ui-sm border border-ui-border bg-ui-surface-2 px-2.5 py-1 text-xs font-semibold text-ui-text-muted">
            Team
          </span>
        </div>

        <div className="mt-6 space-y-3">
          <h2 className="text-2xl font-bold tracking-tight text-ui-text">{department.name}</h2>
          <p className="line-clamp-3 text-sm leading-7 text-ui-text-muted">
            {department.description || "No description yet."}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-ui-md bg-ui-surface-2 p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ui-text-muted">Color</p>
            <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-ui-text">
              <span
                className="h-3 w-3 rounded-full ring-1 ring-ui-border"
                style={{ backgroundColor: department.color }}
                aria-hidden="true"
              />
              {department.color}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ui-text-muted">Created</p>
            <p className="mt-1.5 text-sm font-semibold text-ui-text">{formatDate(department.createdAt)}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-ui-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(department)}
              aria-label={`Edit ${department.name} department`}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(department)}
              aria-label={`Delete ${department.name} department`}
              className="text-ui-danger"
            >
              Delete
            </Button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => onView(department.id)}
            aria-label={`View ${department.name} department`}
            className="w-full border-ui-border text-ui-primary transition group-hover:border-ui-primary group-hover:bg-ui-surface-2 sm:w-auto"
          >
            <span className="inline-flex items-center justify-center gap-2">
              View department
              <ArrowIcon />
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}

export default DepartmentCard;
