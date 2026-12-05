import type { EventRow } from "./api";

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Department name with its calendar color. The name always carries the meaning. */
export function DepartmentCell({ event }: { event: EventRow }) {
  return (
    <>
      <span
        aria-hidden="true"
        style={{
          display: "inline-block",
          width: "0.75rem",
          height: "0.75rem",
          borderRadius: "50%",
          marginInlineEnd: "0.5rem",
          background: event.department_color ?? "#9ca3af",
        }}
      />
      {event.department_name ?? "No department"}
    </>
  );
}
