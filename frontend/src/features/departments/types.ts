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

/* The event and member APIs are not wired yet; these types are kept for the
 * detail components that will use them once those features are connected. */

/** Event shown on a department detail screen. */
export interface DepartmentEvent {
  id: string;
  title: string;
  date: string;
  location: string;
  status: EventStatus;
}

/** Member shown on a department detail screen. */
export interface DepartmentMember {
  id: string;
  fullName: string;
  position: string;
  email: string;
}
