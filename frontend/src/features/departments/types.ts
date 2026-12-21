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
