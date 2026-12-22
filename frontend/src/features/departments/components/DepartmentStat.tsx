import type { ReactNode } from "react";

export interface DepartmentStatProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
}

/** Small stat tile used on the department detail page. */
export function DepartmentStat({ label, value, icon }: DepartmentStatProps) {
  return (
    <div className="flex items-center gap-4 rounded-ui-lg border border-ui-border bg-ui-surface p-5 shadow-ui-sm sm:p-6">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-ui-md bg-ui-surface-2 text-ui-primary" aria-hidden="true">
        {icon}
      </span>
      <div>
        <p className="text-2xl font-bold tracking-tight text-ui-text">{value}</p>
        <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.1em] text-ui-text-muted">{label}</p>
      </div>
    </div>
  );
}

export default DepartmentStat;
