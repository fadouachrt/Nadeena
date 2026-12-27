import type { EventStatus } from "../../shared/ui";

/** UI shape for a department, mapped from the backend response. */
export interface Department {
  id: string;
  name: string;
  description: string;
  /** Accent color from departments.calendar_color. */
  color: string;
  createdAt: string;
}

/** Values edited in the create / edit department form. */
export interface DepartmentFormValues {
  name: string;
  description: string;
  calendar_color: string;
}

/* The event API is not wired yet; this type is kept for the detail
 * component that will use it once events are connected. Members preview
 * rows reuse the members feature's Member type instead. */

/** Event shown on a department detail screen. */
export interface DepartmentEvent {
  id: string;
  title: string;
  date: string;
  location: string;
  status: EventStatus;
}
