import { Button, Input } from "../../../shared/ui";
import { DepartmentCard } from "../components/DepartmentCard";
import type { Department } from "../types";

export interface DepartmentsViewProps {
  departments: Department[];
  query: string;
  loading: boolean;
  error: string;
  onQueryChange: (value: string) => void;
  onRetry: () => void;
  onCreateDepartment: () => void;
  onViewDepartment: (departmentId: string) => void;
  onEditDepartment: (department: Department) => void;
  onDeleteDepartment: (department: Department) => void;
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-28 rounded-ui-md border border-ui-border bg-ui-surface px-4 py-3 shadow-ui-sm">
      <p className="text-2xl font-bold tracking-tight text-ui-text">{value}</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-ui-text-muted">
        {label}
      </p>
    </div>
  );
}

/** Departments screen connected to the backend CRUD API. */
export function DepartmentsView({
  departments,
  query,
  loading,
  error,
  onQueryChange,
  onRetry,
  onCreateDepartment,
  onViewDepartment,
  onEditDepartment,
  onDeleteDepartment,
}: DepartmentsViewProps) {
  return (
    // AppLayout already adds the page gutters (.app-content). This component
    // only owns internal spacing so the page never gets double padding.
    <div className="mx-auto w-full max-w-7xl space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-ui-lg border border-ui-border bg-ui-surface shadow-ui-sm">
        <div
          className="absolute inset-0 bg-linear-to-br from-ui-tone-accent-bg via-ui-surface to-ui-surface"
          aria-hidden="true"
        />
        <div
          className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-ui-tone-info-bg opacity-60"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-ui-tone-success-bg opacity-50"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-8 p-6 sm:p-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-ui-sm border border-ui-border bg-ui-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ui-primary shadow-ui-sm">
              <span
                className="h-1.5 w-1.5 rounded-full bg-ui-primary"
                aria-hidden="true"
              />
              Club workspace
            </span>

            <h1 className="text-4xl font-bold tracking-tight text-ui-text sm:text-5xl">
              Departments
            </h1>
            <p className="max-w-2xl text-base leading-7 text-ui-text-muted">
              Give every team a home. Organize leaders, members, and
              responsibilities in one clear place.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <StatPill label="Departments" value={departments.length} />
            </div>
          </div>

          <Button
            size="lg"
            onClick={onCreateDepartment}
            className="w-full shrink-0 shadow-ui-sm md:w-auto"
          >
            <span className="inline-flex items-center gap-2">
              <PlusIcon />
              Create department
            </span>
          </Button>
        </div>
      </section>

      {/* Toolbar */}
      <section className="flex flex-col gap-5 rounded-ui-lg border border-ui-border bg-ui-surface p-5 shadow-ui-sm sm:p-6 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-xl">
          <Input
            label="Search departments"
            placeholder="Search by department or leader name"
            maxLength={150}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 text-sm text-ui-text-muted">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-ui-md bg-ui-surface-2 text-ui-primary"
            aria-hidden="true"
          >
            <GridIcon />
          </span>
          <p aria-live="polite">
            Showing{" "}
            <span className="font-semibold text-ui-text">
              {departments.length}
            </span>{" "}
            {departments.length === 1 ? "department" : "departments"}
          </p>
        </div>
      </section>

      {error ? (
        <section className="rounded-ui-lg border border-ui-border bg-ui-surface px-6 py-12 text-center shadow-ui-sm">
          <h2 className="text-xl font-bold text-ui-text">Could not load departments</h2>
          <p role="alert" className="mx-auto mt-2 max-w-md text-sm text-ui-text-muted">
            {error}
          </p>
          <div className="mt-6 flex justify-center">
            <Button onClick={onRetry}>Try again</Button>
          </div>
        </section>
      ) : loading ? (
        <p role="status" className="py-12 text-center text-sm text-ui-text-muted">
          Loading departments…
        </p>
      ) : departments.length > 0 ? (
        /* Grid */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
          {departments.map((department) => (
            <DepartmentCard
              key={department.id}
              department={department}
              onView={onViewDepartment}
              onEdit={onEditDepartment}
              onDelete={onDeleteDepartment}
            />
          ))}
        </div>
      ) : (
        <section className="rounded-ui-lg border border-ui-border bg-ui-surface px-6 py-16 text-center shadow-ui-sm sm:px-10 sm:py-20">
          <span
            className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ui-surface-2 text-ui-primary"
            aria-hidden="true"
          >
            <GridIcon />
          </span>
          <h2 className="mt-6 text-2xl font-bold tracking-tight text-ui-text">
            No departments found
          </h2>
          <p className="mx-auto mt-3 max-w-md text-base leading-7 text-ui-text-muted">
            Try a different search, or create a new department to get your
            structure started.
          </p>
          <div className="mt-8 flex justify-center">
            <Button size="lg" onClick={onCreateDepartment}>
              Create department
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

export default DepartmentsView;
