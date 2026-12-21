import type { EventStatus } from "../../shared/ui";

/** UI shape for a department card. This is dummy display data (no API). */
export interface Department {
  id: string;
  name: string;
  description: string;
  /** Accent color from data (departments.calendar_color in the real app). */
  color: string;
  leaderName: string;
  membersCount: number;
}

/** Dummy event shown on the department detail screen. */
export interface DepartmentEvent {
  id: string;
  title: string;
  /** Pre-formatted for the UI; the real app will format an ISO date. */
  date: string;
  location: string;
  status: EventStatus;
}

/** Dummy member shown on the department detail screen. */
export interface DepartmentMember {
  id: string;
  fullName: string;
  position: string;
  email: string;
}

/** Full dummy detail record for one department. */
export interface DepartmentDetail extends Department {
  email: string;
  meetingSchedule: string;
  focusAreas: string[];
  events: DepartmentEvent[];
  members: DepartmentMember[];
}
